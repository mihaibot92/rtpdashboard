import { nowIso } from '../../lib/utils.js';

function slugify(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'unknown';
}

const CATEGORY_MAP = {
  hotItems: 'hourly-hot',
  coldItems: 'hourly-cold'
};

class AtlantLiveRtpSource {
  constructor({ sourceKey, label, casinoSlug, casinoName, endpoint, query = {}, pollIntervalMs = 60000, meta = {} }) {
    this.sourceKey = sourceKey;
    this.label = label;
    this.kind = 'atlant-live-rtp';
    this.casinoSlug = casinoSlug;
    this.casinoName = casinoName;
    this.endpoint = endpoint;
    this.query = query;
    this.pollIntervalMs = pollIntervalMs;
    this.meta = meta;
    this.lastSuccessAt = null;
    this.lastError = null;
  }

  async collect() {
    const observedAt = nowIso();
    const items = [];

    const url = new URL(this.endpoint);
    Object.entries(this.query).forEach(([key, value]) => url.searchParams.set(key, value));

    try {
      const response = await fetch(url.toString(), {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          'Accept': 'application/json'
        }
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = await response.json();

      if (!data?.success) {
        throw new Error(data?.message || 'API returned success: false');
      }

      const { hotItems = [], coldItems = [] } = data.payload || data;

      for (const bucketKey of Object.keys(CATEGORY_MAP)) {
        const bucketName = bucketKey === 'hourly-hot' ? 'Hourly Hot' : bucketKey === 'hourly-cold' ? 'Hourly Cold' : bucketKey;
        const games = (data.payload || data)[bucketKey] || [];

        for (const game of games) {
          const { title, friendlyName, liveRtp, rtp: rtpDirect, providerName } = game;
          const gameName = title || friendlyName;
          const value = Number(liveRtp?.value ?? rtpDirect);
          if (!Number.isFinite(value)) continue;

          items.push({
            sourceKey: this.sourceKey,
            casinoSlug: this.casinoSlug,
            casinoName: this.casinoName,
            gameSlug: slugify(game?.url || game?.id || gameName),
            gameName: gameName,
            bucketKey,
            bucketName,
            value: Number(value.toFixed(2)),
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

export { AtlantLiveRtpSource };
