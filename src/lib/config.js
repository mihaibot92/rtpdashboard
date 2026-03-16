import path from 'path';

function toBool(value, fallback = false) {
  if (value == null || value === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(String(value).toLowerCase());
}

export function loadConfig() {
  const liveSourceKeys = (process.env.LIVE_SOURCE_KEYS || 'princess-live-rtp,luck-live-rtp')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);

  return {
    port: Number(process.env.PORT || 3030),
    dbPath: path.resolve(process.cwd(), process.env.DB_PATH || './data/rtp-monitor.db'),
    pollIntervalMs: Number(process.env.POLL_INTERVAL_MS || 60000),
    jitterMinMs: Number(process.env.JITTER_MIN_MS || 60000),
    jitterMaxMs: Number(process.env.JITTER_MAX_MS || 120000),
    enableTelegram: toBool(process.env.ENABLE_TELEGRAM, false),
    telegramBotToken: process.env.TELEGRAM_BOT_TOKEN || '',
    telegramChatId: process.env.TELEGRAM_CHAT_ID || '',
    enableMock: toBool(process.env.ENABLE_MOCK, false),
    enableLive: toBool(process.env.ENABLE_LIVE, true),
    enableLiveProbe: toBool(process.env.ENABLE_LIVE_PROBE, false),
    liveSourceKeys,
    retentionHours: Number(process.env.RETENTION_HOURS || 24),
    cashpotLiveEndpoint: process.env.CASHPOT_LIVE_ENDPOINT || ''
  };
}
