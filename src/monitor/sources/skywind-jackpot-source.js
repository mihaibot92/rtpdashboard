import { nowIso } from '../../lib/utils.js';

function slugify(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'unknown';
}

class SkywindJackpotSource {
  constructor({ sourceKey, label, casinoSlug, casinoName, endpoint, meta = {} }) {
    this.sourceKey = sourceKey;
    this.label = label;
    this.kind = 'http-json';
    this.casinoSlug = casinoSlug;
    this.casinoName = casinoName;
    this.endpoint = endpoint;
    this.meta = meta;
    this.lastSuccessAt = null;
    this.lastError = null;
  }

  async collect() {
    const observedAt = nowIso();
    const items = [];

    try {
      const response = await fetch(this.endpoint, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          'Accept': 'application/json'
        }
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = await response.json();
      const jackpots = data?.jackpots || [];

      for (const jackpot of jackpots) {
        const { jackpotName, levels = [], id } = jackpot;

        for (const level of levels) {
          const { levelName, percentage, latestWin = {} } = level;
          if (percentage == null) continue;

          const gameSlug = slugify(`${jackpotName}-${levelName}`);
          const gameName = `${jackpotName} / ${levelName}`;

          items.push({
            sourceKey: this.sourceKey,
            casinoSlug: this.casinoSlug,
            casinoName: this.casinoName,
            gameSlug,
            gameName,
            bucketKey: 'jackpot',
            bucketName: 'Jackpot',
            value: Number(percentage.toFixed(2)),
            observedAt
          });
        }
      }

      this.lastSuccessAt = observedAt;
      this.lastError = null;
    } catch (err) {
      this.lastError = err.message;
      console.error(`[${this.sourceKey}] Collect error:`, err.message);
    }

    return items;
  }

  getStatus() {
    return {
      sourceKey: this.sourceKey,
      label: this.label,
      kind: this.kind,
      lastSuccessAt: this.lastSuccessAt,
      lastError: this.lastError
    };
  }
}

export { SkywindJackpotSource };
