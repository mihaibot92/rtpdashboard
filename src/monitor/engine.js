import { buildSources } from './sources.js';
import { evaluateAlerts } from './alerts.js';
import { makeSnapshotKey, randomBetween } from '../lib/utils.js';
import { normalizeSnapshotItem } from './normalization.js';

export class MonitorEngine {
  constructor(ctx) {
    this.ctx = ctx;
    this.sources = buildSources(ctx.config);
    this.timer = null;
    this.running = false;
    this.streamingSources = [];
    this.pollingSources = [];
    this.cleanupTimer = null;
  }

  // Auto cleanup old data (retention policy)
  async cleanupOldData() {
    const retentionHours = this.ctx.config.retentionHours || 24;
    const cutoff = new Date(Date.now() - retentionHours * 60 * 60 * 1000).toISOString();
    
    try {
      const deleted = this.ctx.db.db.prepare('DELETE FROM snapshots WHERE observed_at < ?').run(cutoff);
      if (deleted.changes > 0) {
        console.log(`[Cleanup] Deleted ${deleted.changes} old snapshots (retention: ${retentionHours}h)`);
      }
    } catch (err) {
      console.error('[Cleanup] Error:', err.message);
    }
  }

  startCleanupScheduler() {
    // Run cleanup every hour
    this.cleanupTimer = setInterval(() => {
      this.cleanupOldData();
    }, 60 * 60 * 1000);
    
    // Also run once at start
    this.cleanupOldData();
  }

  async bootstrap() {
    for (const source of this.sources) {
      this.ctx.db.upsertSource(source);
    }

    this.streamingSources = this.sources.filter((source) => typeof source.startStreaming === 'function');
    this.pollingSources = this.sources.filter((source) => typeof source.collect === 'function' && typeof source.startStreaming !== 'function');

    // Start sources that have a start() method (like browser sources)
    for (const source of this.pollingSources) {
      if (typeof source.start === 'function') {
        source.start((items) => {
          this.processItems(source, items, { mode: 'poll', started: true }).catch(err => console.error(`[${source.sourceKey}] Process error:`, err.message));
        }).catch(err => console.error(`[${source.sourceKey}] Start error:`, err.message));
      }
    }

    await this.runCycle();
  }

  start() {
    this.running = true;

    // Start auto cleanup scheduler
    this.startCleanupScheduler();

    for (const source of this.streamingSources) {
      this.startStreamingSource(source);
    }

    if (this.pollingSources.length) {
      this.scheduleNext();
    }
  }

  stop() {
    this.running = false;
    if (this.timer) clearTimeout(this.timer);
    if (this.cleanupTimer) clearInterval(this.cleanupTimer);

    for (const source of this.streamingSources) {
      try {
        source.stop?.();
      } catch (error) {
        console.error(`Failed to stop source ${source.sourceKey}:`, error.message);
      }
    }
  }

  scheduleNext() {
    if (!this.running || !this.pollingSources.length) return;
    const { pollIntervalMs, jitterMinMs, jitterMaxMs } = this.ctx.config;
    const delay = (jitterMinMs > 0 || jitterMaxMs > 0)
      ? randomBetween(jitterMinMs, Math.max(jitterMinMs, jitterMaxMs))
      : pollIntervalMs;
    this.timer = setTimeout(async () => {
      await this.runCycle();
      this.scheduleNext();
    }, delay);
  }

  async runCycle() {
    for (const source of this.pollingSources) {
      await this.collectSource(source);
    }
  }

  async processItems(source, items, meta = {}) {
    let insertedCount = 0;

    for (const item of items) {
      const normalizedItem = normalizeSnapshotItem(item);
      const prev = this.ctx.db.latestSnapshot(normalizedItem.runtimeKey);
      const trendDelta = prev ? Number((normalizedItem.value - prev.value).toFixed(2)) : null;
      const snapshot = {
        ...normalizedItem,
        trendDelta,
        dedupKey: makeSnapshotKey(normalizedItem)
      };
      const result = this.ctx.db.insertSnapshot(snapshot);
      if (result.changes > 0) {
        insertedCount += 1;
        await evaluateAlerts(this.ctx, snapshot);
      }
    }

    this.ctx.db.markSourceSuccess(source.sourceKey, { lastCount: items.length, insertedCount, ...meta });
    return insertedCount;
  }

  async collectSource(source) {
    const state = this.ctx.db.getSource(source.sourceKey);
    if (state?.circuit_open_until && new Date(state.circuit_open_until).getTime() > Date.now()) {
      return;
    }

    let failures = state?.consecutive_failures || 0;
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      try {
        const items = await source.collect();
        await this.processItems(source, items, { lastRunAttempt: attempt, mode: 'poll' });
        return;
      } catch (error) {
        failures += 1;
        const backoffMs = Math.min(30000, attempt * 2000);
        const circuitOpenUntil = failures >= 5 ? new Date(Date.now() + 10 * 60 * 1000).toISOString() : null;
        this.ctx.db.markSourceFailure(source.sourceKey, error.message, failures, circuitOpenUntil, { lastRunAttempt: attempt, backoffMs, mode: 'poll' });
        if (attempt === 3) return;
        await new Promise((resolve) => setTimeout(resolve, backoffMs));
      }
    }
  }

  startStreamingSource(source) {
    source.startStreaming({
      onData: async (items, meta = {}) => {
        try {
          await this.processItems(source, items, { mode: 'stream', ...meta });
        } catch (error) {
          console.error(`Failed processing stream data for ${source.sourceKey}:`, error.message);
        }
      },
      onStatus: (status) => {
        const state = this.ctx.db.getSource(source.sourceKey);
        const failures = status.ok ? 0 : (state?.consecutive_failures || 0) + 1;
        const circuitOpenUntil = null;
        if (status.ok) {
          this.ctx.db.markSourceSuccess(source.sourceKey, { mode: 'stream', ...(status.meta || {}) });
          return;
        }
        this.ctx.db.markSourceFailure(source.sourceKey, status.error || 'Stream error', failures, circuitOpenUntil, { mode: 'stream', ...(status.meta || {}) });
      }
    });
  }
}
