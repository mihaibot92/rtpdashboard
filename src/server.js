import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Rate limiting
const rateLimitMap = new Map();
const RATE_LIMIT = 100; // max requests per window
const RATE_WINDOW_MS = 60_000; // 1 minute window

function rateLimit(req, res, next) {
  const ip = req.ip || req.connection.remoteAddress || 'unknown';
  const now = Date.now();
  const record = rateLimitMap.get(ip) || { count: 0, windowStart: now };
  
  if (now - record.windowStart > RATE_WINDOW_MS) {
    record.count = 1;
    record.windowStart = now;
  } else {
    record.count++;
  }
  
  rateLimitMap.set(ip, record);
  
  if (record.count > RATE_LIMIT) {
    return res.status(429).json({ error: 'Too many requests. Please try again later.' });
  }
  next();
}

// Simple API cache
const cache = {
  overview: { data: null, timestamp: 0 },
  topValues: { data: null, timestamp: 0 }
};
const CACHE_TTL = 15000; // 15 seconds

function parseMeta(source) {
  try {
    return source?.meta_json ? JSON.parse(source.meta_json) : {};
  } catch {
    return {};
  }
}

function freshnessFromIso(iso) {
  if (!iso) return null;
  const ageMs = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(ageMs) || ageMs < 0) return null;
  return {
    observedAt: iso,
    ageMs,
    ageSeconds: Math.round(ageMs / 1000),
    isFresh: ageMs <= 90_000,
    isStale: ageMs > 90_000
  };
}

function trendDirection(delta) {
  const value = Number(delta);
  if (!Number.isFinite(value) || Math.abs(value) < 0.01) return 'flat';
  return value > 0 ? 'rising' : 'falling';
}

function decorateOperatorRows(rows) {
  return rows.map((row) => {
    const value = Number(row.value);
    const delta = Number(row.trend_delta);
    return {
      ...row,
      row_key: row.runtime_key || [row.source_key, row.casino_slug, row.game_slug, row.bucket_key || 'default'].join('::'),
      operator_label: `${row.casino_name} · ${row.game_name}`,
      state: {
        rtpBand: Number.isFinite(value) ? (value >= 500 ? 'high' : value >= 250 ? 'watch' : 'normal') : 'unknown',
        trend: trendDirection(delta),
        delta: Number.isFinite(delta) ? delta : 0
      }
    };
  });
}

function buildAnalyticalComparisons(rows) {
  const groups = new Map();

  for (const row of rows || []) {
    if (!row?.canonical_game_key) continue;
    if (!groups.has(row.canonical_game_key)) {
      groups.set(row.canonical_game_key, {
        canonical_game_key: row.canonical_game_key,
        canonical_game_name: row.canonical_game_name || row.game_name,
        canonical_provider: row.canonical_provider || null,
        sample_game_name: row.canonical_game_name || row.game_name,
        source_key: row.source_key,
        rows: []
      });
    }

    groups.get(row.canonical_game_key).rows.push({
      row_key: row.row_key,
      casino_name: row.casino_name,
      casino_slug: row.casino_slug,
      game_name: row.game_name,
      bucket_key: row.bucket_key,
      bucket_name: row.bucket_name,
      value: row.value,
      trend_delta: row.trend_delta,
      observed_at: row.observed_at,
      state: row.state
    });
  }

  return [...groups.values()]
    .map((group) => {
      const uniqueCasinos = new Set(group.rows.map((row) => row.casino_slug).filter(Boolean));
      const values = group.rows.map((row) => Number(row.value)).filter(Number.isFinite);
      if (uniqueCasinos.size < 2 || values.length < 2) return null;
      return {
        ...group,
        casinos: uniqueCasinos.size,
        spread: Number((Math.max(...values) - Math.min(...values)).toFixed(2)),
        rows: group.rows.sort((a, b) => Number(b.value) - Number(a.value))
      };
    })
    .filter(Boolean)
    .sort((a, b) => Number(b.spread) - Number(a.spread))
    .slice(0, 12);
}

function decorateOverview(overview, engine) {
  const sourceRows = overview.sources || [];
  const bySource = new Map();

  for (const row of overview.currentRows || []) {
    const prev = bySource.get(row.source_key);
    if (!prev || String(row.observed_at) > String(prev.observed_at)) {
      bySource.set(row.source_key, row);
    }
  }

  const sources = sourceRows.map((source) => {
    const meta = parseMeta(source);
    const latestRow = bySource.get(source.source_key) || null;
    const freshestAt = meta.lastMessageAt || latestRow?.observed_at || source.last_ok_at || null;
    const freshness = freshnessFromIso(freshestAt);
    return {
      ...source,
      runtime: {
        active: engine.sources.some((item) => item.sourceKey === source.source_key),
        streaming: meta.mode === 'stream' || Boolean(meta.streamConnected) || typeof meta.lastMessageAt === 'string'
      },
      latest_observed_at: latestRow?.observed_at || null,
      freshness,
      stream: {
        connected: Boolean(meta.streamConnected),
        lastConnectAt: meta.lastConnectAt || null,
        lastMessageAt: meta.lastMessageAt || null,
        reconnectAttempts: meta.reconnectAttempts ?? 0,
        stale: Boolean(meta.stale)
      },
      meta
    };
  });

  const operatorCurrentRows = decorateOperatorRows(overview.currentRows || []);
  const live = {
    generatedAt: new Date().toISOString(),
    sourcesTotal: sources.length,
    streamsConnected: sources.filter((source) => source.stream?.connected).length,
    staleSources: sources.filter((source) => source.freshness?.isStale).length
  };

  return {
    ...overview,
    currentRows: operatorCurrentRows,
    operatorCurrentRows,
    analyticalComparisons: buildAnalyticalComparisons(operatorCurrentRows),
    sources,
    generatedAt: live.generatedAt,
    activeSourceKeys: engine.sources.map((source) => source.sourceKey),
    live
  };
}

export function startServer(ctx, engine) {
  const app = express();
  
  // Middleware
  app.use(express.json());
  
  // CORS headers
  app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    if (req.method === 'OPTIONS') {
      return res.sendStatus(200);
    }
    next();
  });
  
  // Rate limiting
  app.use('/api/', rateLimit);
  
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, startedAt: ctx.startedAt, sources: engine.sources.length });
  });

  app.get('/api/overview', (_req, res) => {
    // Use cache if fresh (15s)
    if (cache.overview.data && Date.now() - cache.overview.timestamp < CACHE_TTL) {
      return res.json(cache.overview.data);
    }
    const overview = ctx.db.getOverview();
    const result = decorateOverview(overview, engine);
    cache.overview = { data: result, timestamp: Date.now() };
    res.json(result);
  });

  app.get('/api/trends', (req, res) => {
    const hours = Math.min(Math.max(Number(req.query.hours) || 24, 1), 168);
    res.json({ items: ctx.db.getTrends(hours) });
  });

  // Games under 100% RTP
  app.get('/api/games/cold', (req, res) => {
    const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 500);
    res.json({ cold: ctx.db.getColdGames(limit) });
  });

  // Games over 100% RTP
  app.get('/api/games/hot', (req, res) => {
    const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 500);
    res.json({ hot: ctx.db.getHotGames(limit) });
  });

  // Best casino per game
  app.get('/api/games/best-casino', (req, res) => {
    const limit = Number(req.query.limit || 50);
    res.json({ bestCasino: ctx.db.getBestCasinoPerGame(limit) });
  });

  // RTP distribution
  app.get('/api/stats/distribution', (req, res) => {
    res.json({ distribution: ctx.db.getRtpDistribution() });
  });

  // Casino rankings by average RTP
  app.get('/api/stats/casinos', (req, res) => {
    res.json({ casinos: ctx.db.getCasinoStats() });
  });

  // NEW: Top values with proper deduplication and history
  app.get('/api/top-values', (req, res) => {
    const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 500);
    const hours = Math.min(Math.max(Number(req.query.hours) || 1, 1), 168);
    
    // Use cache if fresh
    if (cache.topValues.data && Date.now() - cache.topValues.timestamp < CACHE_TTL) {
      return res.json(cache.topValues.data);
    }
    
    const topValues = ctx.db.getTopValues(limit, hours);
    cache.topValues = { data: topValues, timestamp: Date.now() };
    res.json(topValues);
  });

  // NEW: Game trend across all casinos
  app.get('/api/game-trend', (req, res) => {
    const gameName = req.query.game || req.query.name;
    const minutes = Math.min(Math.max(Number(req.query.minutes) || 30, 1), 1440);
    
    if (!gameName) {
      return res.status(400).json({ error: 'Missing game or name parameter' });
    }
    
    const trend = ctx.db.getGameTrend(gameName, minutes);
    res.json(trend);
  });

  app.use('/', express.static(path.join(__dirname, 'web')));

  return app.listen(ctx.config.port, () => {
    console.log(`RTP monitor listening on http://localhost:${ctx.config.port}`);
  });
}
