import DatabaseDriver from 'better-sqlite3';

export class Database {
  constructor(file) {
    this.db = new DatabaseDriver(file);
    this.init();
  }

  init() {
    this.db.pragma('journal_mode = WAL');
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS sources (
        source_key TEXT PRIMARY KEY,
        label TEXT NOT NULL,
        kind TEXT NOT NULL,
        enabled INTEGER NOT NULL DEFAULT 1,
        last_status TEXT,
        last_ok_at TEXT,
        last_error_at TEXT,
        last_error TEXT,
        consecutive_failures INTEGER NOT NULL DEFAULT 0,
        circuit_open_until TEXT,
        meta_json TEXT,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS snapshots (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        source_key TEXT NOT NULL,
        casino_slug TEXT NOT NULL,
        casino_name TEXT NOT NULL,
        game_slug TEXT NOT NULL,
        game_name TEXT NOT NULL,
        bucket_key TEXT NOT NULL DEFAULT 'default',
        bucket_name TEXT NOT NULL DEFAULT 'Default',
        runtime_key TEXT,
        canonical_game_key TEXT,
        canonical_game_name TEXT,
        canonical_provider TEXT,
        value REAL NOT NULL,
        observed_at TEXT NOT NULL,
        trend_delta REAL,
        dedup_key TEXT NOT NULL,
        raw_json TEXT,
        UNIQUE(dedup_key, observed_at)
      );

      CREATE TABLE IF NOT EXISTS alerts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        source_key TEXT NOT NULL,
        casino_slug TEXT NOT NULL,
        game_slug TEXT NOT NULL,
        runtime_key TEXT,
        canonical_game_key TEXT,
        type TEXT NOT NULL,
        threshold_value REAL,
        payload_json TEXT NOT NULL,
        sent_to_telegram INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `);

    this.ensureColumn('snapshots', 'bucket_key', `TEXT NOT NULL DEFAULT 'default'`);
    this.ensureColumn('snapshots', 'bucket_name', `TEXT NOT NULL DEFAULT 'Default'`);
    this.ensureColumn('snapshots', 'runtime_key', 'TEXT');
    this.ensureColumn('snapshots', 'canonical_game_key', 'TEXT');
    this.ensureColumn('snapshots', 'canonical_game_name', 'TEXT');
    this.ensureColumn('snapshots', 'canonical_provider', 'TEXT');
    this.ensureColumn('alerts', 'runtime_key', 'TEXT');
    this.ensureColumn('alerts', 'canonical_game_key', 'TEXT');

    this.db.exec(`
      CREATE INDEX IF NOT EXISTS idx_snapshots_lookup ON snapshots(runtime_key, observed_at DESC);
      CREATE INDEX IF NOT EXISTS idx_snapshots_canonical ON snapshots(canonical_game_key, observed_at DESC);
      CREATE INDEX IF NOT EXISTS idx_alerts_lookup ON alerts(runtime_key, type, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_alerts_canonical ON alerts(canonical_game_key, created_at DESC);
    `);

    this.backfillDerivedKeys();
  }

  ensureColumn(table, column, definition) {
    const columns = this.db.prepare(`PRAGMA table_info(${table})`).all();
    if (!columns.some((entry) => entry.name === column)) {
      this.db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
    }
  }

  backfillDerivedKeys() {
    this.db.exec(`
      UPDATE snapshots
      SET bucket_key = COALESCE(NULLIF(bucket_key, ''), 'default'),
          bucket_name = COALESCE(NULLIF(bucket_name, ''), 'Default'),
          runtime_key = COALESCE(NULLIF(runtime_key, ''), source_key || '::' || casino_slug || '::' || game_slug || '::' || COALESCE(NULLIF(bucket_key, ''), 'default'))
      WHERE runtime_key IS NULL OR runtime_key = '' OR bucket_key IS NULL OR bucket_key = '' OR bucket_name IS NULL OR bucket_name = '';
    `);

    this.db.exec(`
      UPDATE alerts
      SET runtime_key = COALESCE(NULLIF(runtime_key, ''), source_key || '::' || casino_slug || '::' || game_slug || '::default')
      WHERE runtime_key IS NULL OR runtime_key = '';
    `);
  }

  upsertSource(source) {
    this.db.prepare(`
      INSERT INTO sources (source_key, label, kind, enabled, last_status, meta_json, updated_at)
      VALUES (@sourceKey, @label, @kind, 1, COALESCE(@lastStatus, 'new'), @metaJson, CURRENT_TIMESTAMP)
      ON CONFLICT(source_key) DO UPDATE SET
        label = excluded.label,
        kind = excluded.kind,
        meta_json = excluded.meta_json,
        updated_at = CURRENT_TIMESTAMP
    `).run({
      sourceKey: source.sourceKey,
      label: source.label,
      kind: source.kind,
      metaJson: JSON.stringify(source.meta || {}),
      lastStatus: source.lastStatus || 'new'
    });
  }

  markSourceSuccess(sourceKey, meta = {}) {
    this.db.prepare(`UPDATE sources SET last_status='ok', last_ok_at=CURRENT_TIMESTAMP, consecutive_failures=0, last_error=NULL, circuit_open_until=NULL, meta_json=?, updated_at=CURRENT_TIMESTAMP WHERE source_key=?`).run(JSON.stringify(meta), sourceKey);
  }

  markSourceFailure(sourceKey, errorMessage, consecutiveFailures, circuitOpenUntil, meta = {}) {
    this.db.prepare(`UPDATE sources SET last_status='error', last_error_at=CURRENT_TIMESTAMP, last_error=?, consecutive_failures=?, circuit_open_until=?, meta_json=?, updated_at=CURRENT_TIMESTAMP WHERE source_key=?`).run(errorMessage, consecutiveFailures, circuitOpenUntil, JSON.stringify(meta), sourceKey);
  }

  getSource(sourceKey) {
    return this.db.prepare(`SELECT * FROM sources WHERE source_key=?`).get(sourceKey);
  }

  insertSnapshot(snapshot) {
    return this.db.prepare(`
      INSERT OR IGNORE INTO snapshots (
        source_key, casino_slug, casino_name, game_slug, game_name,
        bucket_key, bucket_name, runtime_key,
        canonical_game_key, canonical_game_name, canonical_provider,
        value, observed_at, trend_delta, dedup_key, raw_json
      )
      VALUES (
        @sourceKey, @casinoSlug, @casinoName, @gameSlug, @gameName,
        @bucketKey, @bucketName, @runtimeKey,
        @canonicalGameKey, @canonicalGameName, @canonicalProvider,
        @value, @observedAt, @trendDelta, @dedupKey, @rawJson
      )
    `).run({ ...snapshot, rawJson: JSON.stringify(snapshot.raw || null) });
  }

  latestSnapshot(runtimeKey) {
    return this.db.prepare(`SELECT * FROM snapshots WHERE runtime_key=? ORDER BY observed_at DESC LIMIT 1`).get(runtimeKey);
  }

  recentSnapshots(runtimeKey, limit = 3) {
    return this.db.prepare(`SELECT * FROM snapshots WHERE runtime_key=? ORDER BY observed_at DESC LIMIT ?`).all(runtimeKey, limit);
  }

  createAlert(alert) {
    return this.db.prepare(`
      INSERT INTO alerts (source_key, casino_slug, game_slug, runtime_key, canonical_game_key, type, threshold_value, payload_json, sent_to_telegram)
      VALUES (@sourceKey, @casinoSlug, @gameSlug, @runtimeKey, @canonicalGameKey, @type, @thresholdValue, @payloadJson, @sentToTelegram)
    `).run({
      ...alert,
      payloadJson: JSON.stringify(alert.payload),
      sentToTelegram: alert.sentToTelegram ? 1 : 0
    });
  }

  recentAlertExists(runtimeKey, type, sinceIso) {
    return this.db.prepare(`SELECT 1 FROM alerts WHERE runtime_key=? AND type=? AND created_at >= ? LIMIT 1`).get(runtimeKey, type, sinceIso);
  }

  getOverview() {
    // Get latest value per game per source (no duplicates)
    const currentRows = this.db.prepare(`
      SELECT s1.* FROM snapshots s1
      INNER JOIN (
        SELECT runtime_key, MAX(observed_at) AS max_observed_at
        FROM snapshots
        WHERE observed_at > datetime('now', '-1 hour')
        GROUP BY runtime_key
      ) s2 ON s1.runtime_key=s2.runtime_key AND s1.observed_at=s2.max_observed_at
      ORDER BY s1.value DESC
    `).all();
    
    // Get trend data - last 5 values per game
    const trends = this.db.prepare(`
      SELECT runtime_key, GROUP_CONCAT(value ORDER BY observed_at DESC) as values_list
      FROM snapshots
      WHERE observed_at > datetime('now', '-1 hour')
      GROUP BY runtime_key
    `).all();
    
    // Calculate trend for each row
    const trendMap = {};
    for (const t of trends) {
      const vals = (t.values_list || '').split(',').map(Number).filter(n => !isNaN(n));
      if (vals.length >= 2) {
        trendMap[t.runtime_key] = vals[0] - vals[1]; // current - previous
      } else {
        trendMap[t.runtime_key] = 0;
      }
    }
    
    // Attach trend to rows
    for (const row of currentRows) {
      row.trend_delta = trendMap[row.runtime_key] || 0;
    }
    
    const sources = this.db.prepare(`SELECT * FROM sources ORDER BY source_key`).all();
    const alerts = this.db.prepare(`SELECT * FROM alerts ORDER BY created_at DESC LIMIT 50`).all();
    return { currentRows, sources, alerts };
  }

  getTrends(hours = 24) {
    return this.db.prepare(`
      SELECT source_key, casino_slug, casino_name, game_slug, game_name,
             bucket_key, bucket_name, runtime_key,
             canonical_game_key, canonical_game_name, canonical_provider,
             observed_at, value, trend_delta
      FROM snapshots
      WHERE observed_at >= datetime('now', ?)
      ORDER BY observed_at ASC
    `).all(`-${hours} hours`);
  }

  getColdGames(limit = 50) {
    return this.db.prepare(`
      SELECT game_name, AVG(value) as avg_rtp, COUNT(*) as samples, GROUP_CONCAT(DISTINCT source_key) as sources
      FROM snapshots 
      WHERE value < 100 
      GROUP BY game_name 
      ORDER BY avg_rtp ASC 
      LIMIT ?
    `).all(limit);
  }

  getHotGames(limit = 50) {
    return this.db.prepare(`
      SELECT game_name, AVG(value) as avg_rtp, COUNT(*) as samples, GROUP_CONCAT(DISTINCT source_key) as sources
      FROM snapshots 
      WHERE value >= 100 
      GROUP BY game_name 
      ORDER BY avg_rtp DESC 
      LIMIT ?
    `).all(limit);
  }

  getBestCasinoPerGame(limit = 50) {
    return this.db.prepare(`
      SELECT s1.game_name, s1.source_key as best_casino, s1.value as best_rtp
      FROM snapshots s1
      INNER JOIN (
        SELECT game_name, MAX(value) as max_rtp
        FROM snapshots
        GROUP BY game_name
      ) s2 ON s1.game_name = s2.game_name AND s1.value = s2.max_rtp
      ORDER BY s1.value DESC
      LIMIT ?
    `).all(limit);
  }

  getRtpDistribution() {
    return this.db.prepare(`
      SELECT 
        CASE 
          WHEN value < 50 THEN 'under50'
          WHEN value < 80 THEN '50to80'
          WHEN value < 95 THEN '80to95'
          WHEN value < 100 THEN '95to100'
          WHEN value < 110 THEN '100to110'
          WHEN value < 150 THEN '110to150'
          ELSE 'over150'
        END as range,
        COUNT(*) as count
      FROM snapshots 
      GROUP BY range
      ORDER BY range
    `).all();
  }

  getCasinoStats() {
    return this.db.prepare(`
      SELECT source_key, AVG(value) as avg_rtp, COUNT(*) as samples,
             MIN(value) as min_rtp, MAX(value) as max_rtp
      FROM snapshots
      GROUP BY source_key
      ORDER BY avg_rtp DESC
    `).all();
  }

  // New: Top values with proper deduplication and history
  getTopValues(limit = 50, hours = 1) {
    // Calculate cutoff timestamp (ISO format for string comparison)
    const cutoffDate = new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();
    
    // Get latest value per game (deduplicated by game_name + casino + bucket)
    const latest = this.db.prepare(`
      SELECT s1.* FROM snapshots s1
      INNER JOIN (
        SELECT game_name, source_key, bucket_key, MAX(observed_at) AS max_observed_at
        FROM snapshots
        WHERE observed_at > ?
        GROUP BY game_name, source_key, bucket_key
      ) s2 ON s1.game_name=s2.game_name AND s1.source_key=s2.source_key AND s1.bucket_key=s2.bucket_key AND s1.observed_at=s2.max_observed_at
    `).all(cutoffDate);
    
    // Get history (last 5 values) for trend calculation - per game + source + bucket
    const historyRaw = this.db.prepare(`
      SELECT game_name, source_key, bucket_key, value, observed_at
      FROM snapshots
      WHERE observed_at > ?
      ORDER BY game_name, source_key, bucket_key, observed_at DESC
    `).all(cutoffDate);
    
    // Build history map - include bucket_key
    const historyMap = {};
    for (const row of historyRaw) {
      const key = `${row.game_name}|${row.source_key}|${row.bucket_key}`;
      if (!historyMap[key]) historyMap[key] = [];
      if (historyMap[key].length < 5) historyMap[key].push(row.value);
    }
    
    // Process and return
    const result = latest.map(row => {
      const key = `${row.game_name}|${row.source_key}|${row.bucket_key}`;
      const history = historyMap[key] || [];
      const trendDelta = history.length >= 2 ? history[0] - history[1] : 0;
      
      return {
        game_name: row.game_name,
        casino_name: row.casino_name,
        source_key: row.source_key,
        value: row.value,
        observed_at: row.observed_at,
        bucket_key: row.bucket_key,
        trend_delta: trendDelta,
        trend_history: history
      };
    });
    
    // Sort by value descending
    result.sort((a, b) => b.value - a.value);
    
    return {
      generatedAt: new Date().toISOString(),
      timeWindow: `${hours}h`,
      games: result.slice(0, limit),
      total: result.length
    };
  }

  // Get trend for a specific game across all casinos
  getGameTrend(gameName, minutes = 30) {
    const cutoffDate = new Date(Date.now() - minutes * 60 * 1000).toISOString();
    
    const rows = this.db.prepare(`
      SELECT source_key, casino_name, game_name, bucket_key, value, observed_at
      FROM snapshots
      WHERE game_name LIKE ? AND observed_at > ?
      ORDER BY observed_at ASC
    `).all(`%${gameName}%`, cutoffDate);
    
    // Group by casino
    const byCasino = {};
    for (const row of rows) {
      const key = row.source_key;
      if (!byCasino[key]) {
        byCasino[key] = {
          casino_name: row.casino_name,
          source_key: row.source_key,
          bucket_key: row.bucket_key,
          values: []
        };
      }
      byCasino[key].values.push({
        value: row.value,
        at: row.observed_at
      });
    }
    
    // Calculate trend for each casino
    const result = Object.values(byCasino).map(c => {
      const vals = c.values.map(v => v.value);
      const current = vals[vals.length - 1];
      const previous = vals[vals.length - 2] || current;
      const trend = current - previous;
      
      return {
        casino: c.casino_name,
        source: c.source_key,
        current_rtp: current,
        previous_rtp: previous,
        trend: trend,
        trend_percent: previous ? ((trend / previous) * 100).toFixed(2) : 0,
        history: vals.slice(-10), // last 10 values
        updates: c.values.length
      };
    });
    
    // Sort by current RTP descending
    result.sort((a, b) => b.current_rtp - a.current_rtp);
    
    return {
      game: gameName,
      timeWindow: `${minutes}min`,
      casinos: result
    };
  }

  // Auto-cleanup: keep only last 2 hours of data
  autoCleanup() {
    try {
      const before = this.db.prepare('SELECT COUNT(*) as cnt FROM snapshots').get().cnt;
      
      // Delete data older than 2 hours
      this.db.prepare(`
        DELETE FROM snapshots 
        WHERE observed_at < datetime('now', '-2 hours')
      `).run();
      
      // Also deduplicate - keep only latest 5 per game/source/bucket
      this.db.prepare(`
        DELETE FROM snapshots WHERE rowid NOT IN (
          SELECT MAX(rowid) FROM snapshots 
          GROUP BY game_name, source_key, bucket_key
        )
      `).run();
      
      const after = this.db.prepare('SELECT COUNT(*) as cnt FROM snapshots').get().cnt;
      const deleted = before - after;
      
      if (deleted > 0) {
        console.log(`[DB Cleanup] Deleted ${deleted} rows, kept ${after}`);
      }
      return { deleted, remaining: after };
    } catch (e) {
      console.error('[DB Cleanup] Error:', e.message);
      return { error: e.message };
    }
  }
}
