import { io } from 'socket.io-client';
import { nowIso } from '../../lib/utils.js';

function slugify(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'unknown';
}

const CATEGORY_MAP = {
  'hourly.hot': 'Hourly Hot',
  'hourly.cold': 'Hourly Cold',
  'daily.hot': 'Daily Hot',
  'daily.cold': 'Daily Cold'
};

function normalizeItems({ sourceKey, casinoSlug, casinoName, socketUrl, payload }) {
  const observedAt = nowIso();
  const items = [];

  for (const [windowKey, bucket] of Object.entries(payload || {})) {
    for (const [tempKey, games] of Object.entries(bucket || {})) {
      // Normalize bucket keys to simple format
      const bucketKey = tempKey.includes('hot') ? 'hourly-hot' : 
                       tempKey.includes('cold') ? 'hourly-cold' :
                       tempKey.includes('daily') ? tempKey.replace('daily', 'daily-') : tempKey;
      const bucketName = bucketKey.replace('-', ' ').replace(/\b\w/g, l => l.toUpperCase());
      for (const game of Array.isArray(games) ? games : []) {
        const value = Number(game?.rtp);
        if (!Number.isFinite(value)) continue;
        const friendlyName = game?.friendlyName || game?.gameName || game?.gameId || 'unknown-game';
        items.push({
          sourceKey,
          casinoSlug,
          casinoName,
          gameSlug: slugify(game?.gameId || friendlyName),
          gameName: friendlyName,
          bucketKey,
          bucketName,
          value: Number(value.toFixed(2)),
          observedAt,
        });
      }
    }
  }

  return items;
}

export class SocketLiveRtpSource {
  constructor({ sourceKey, label, casinoSlug, casinoName, socketUrl, siteId, meta = {} }) {
    this.sourceKey = sourceKey;
    this.label = label;
    this.kind = 'socket-io-live-rtp';
    this.casinoSlug = casinoSlug;
    this.casinoName = casinoName;
    this.socketUrl = socketUrl;
    this.siteId = siteId;
    this.meta = meta;
    this.socket = null;
    this.watchdog = null;
    this.lastMessageAt = null;
    this.lastConnectAt = null;
    this.hasDeliveredPayload = false;
    this.stopped = false;
    this.reconnectAttempts = 0;
    this.handlers = null;
  }

  buildSocket() {
    return io(this.socketUrl, {
      transports: ['websocket'],
      reconnection: true,
      reconnectionDelay: 2000,
      reconnectionDelayMax: 15000,
      timeout: 15000
    });
  }

  getStreamMeta(extra = {}) {
    return {
      socketUrl: this.socketUrl,
      siteId: this.siteId,
      streamConnected: !!this.socket?.connected,
      lastConnectAt: this.lastConnectAt,
      lastMessageAt: this.lastMessageAt,
      reconnectAttempts: this.reconnectAttempts,
      ...extra
    };
  }

  resetWatchdog(onStatus) {
    if (this.watchdog) clearTimeout(this.watchdog);
    this.watchdog = setTimeout(() => {
      onStatus({
        ok: false,
        error: `Stream stale: no live-rtp payload from ${this.socketUrl} in 90s`,
        meta: this.getStreamMeta({ stale: true })
      });
    }, 90000);
  }

  startStreaming({ onData, onStatus }) {
    this.stop();
    this.stopped = false;
    this.hasDeliveredPayload = false;
    this.reconnectAttempts = 0;
    this.socket = this.buildSocket();

    const socket = this.socket;
    this.handlers = {
      connect: () => {
        this.lastConnectAt = nowIso();
        this.reconnectAttempts = 0;
        socket.emit('authorize', { siteId: this.siteId });
        onStatus({ ok: true, meta: this.getStreamMeta({ event: 'connect', authorized: true }) });
        this.resetWatchdog(onStatus);
      },
      reconnect_attempt: (attempt) => {
        this.reconnectAttempts = attempt;
        onStatus({ ok: false, error: `Stream reconnect attempt ${attempt}`, meta: this.getStreamMeta({ event: 'reconnect_attempt' }) });
      },
      connect_error: (error) => {
        onStatus({ ok: false, error: `Socket connect_error: ${error.message}`, meta: this.getStreamMeta({ event: 'connect_error' }) });
      },
      disconnect: (reason) => {
        onStatus({ ok: false, error: `Socket disconnected: ${reason}`, meta: this.getStreamMeta({ event: 'disconnect' }) });
      },
      error: (error) => {
        onStatus({ ok: false, error: `Socket error: ${typeof error === 'string' ? error : JSON.stringify(error)}`, meta: this.getStreamMeta({ event: 'error' }) });
      },
      liveRtp: async (message) => {
        this.lastMessageAt = nowIso();
        this.hasDeliveredPayload = true;
        this.resetWatchdog(onStatus);
        const items = normalizeItems({
          sourceKey: this.sourceKey,
          casinoSlug: this.casinoSlug,
          casinoName: this.casinoName,
          socketUrl: this.socketUrl,
          payload: message?.data || null
        });

        if (!items.length) {
          onStatus({ ok: false, error: `No live RTP rows received from ${this.socketUrl}`, meta: this.getStreamMeta({ event: 'live-rtp-empty' }) });
          return;
        }

        await onData(items, this.getStreamMeta({ event: 'live-rtp' }));
      }
    };

    socket.on('connect', this.handlers.connect);
    socket.io.on('reconnect_attempt', this.handlers.reconnect_attempt);
    socket.on('connect_error', this.handlers.connect_error);
    socket.on('disconnect', this.handlers.disconnect);
    socket.on('error', this.handlers.error);
    socket.on('live-rtp', this.handlers.liveRtp);
  }

  stop() {
    this.stopped = true;
    if (this.watchdog) {
      clearTimeout(this.watchdog);
      this.watchdog = null;
    }
    if (this.socket) {
      this.socket.removeAllListeners();
      this.socket.close();
      this.socket = null;
    }
    this.handlers = null;
  }

  async collect() {
    const payload = await new Promise((resolve, reject) => {
      const socket = io(this.socketUrl, {
        transports: ['websocket'],
        reconnection: false,
        timeout: 15000
      });

      const cleanup = () => {
        socket.off('connect');
        socket.off('connect_error');
        socket.off('error');
        socket.off('live-rtp');
      };

      const finish = (fn) => (value) => {
        cleanup();
        socket.close();
        fn(value);
      };

      const timeout = setTimeout(finish(reject), 20000, new Error(`Timed out waiting for live-rtp from ${this.socketUrl}`));
      const resolveOnce = finish((value) => {
        clearTimeout(timeout);
        resolve(value);
      });
      const rejectOnce = finish((error) => {
        clearTimeout(timeout);
        reject(error instanceof Error ? error : new Error(String(error)));
      });

      socket.on('connect', () => {
        socket.emit('authorize', { siteId: this.siteId });
      });
      socket.on('connect_error', (error) => rejectOnce(new Error(`Socket connect_error: ${error.message}`)));
      socket.on('error', (error) => rejectOnce(new Error(`Socket error: ${typeof error === 'string' ? error : JSON.stringify(error)}`)));
      socket.on('live-rtp', (message) => resolveOnce(message?.data || null));
    });

    const items = normalizeItems({
      sourceKey: this.sourceKey,
      casinoSlug: this.casinoSlug,
      casinoName: this.casinoName,
      socketUrl: this.socketUrl,
      payload
    });

    if (!items.length) {
      throw new Error(`No live RTP rows received from ${this.socketUrl}`);
    }

    return items;
  }
}
