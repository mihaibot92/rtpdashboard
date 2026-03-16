# RTP Monitor MVP

Local-first RTP/jackpot percentage monitor for morning review. It ships with:
- SQLite snapshot/history storage
- collector engine with retry/backoff, jitter, dedup, source health, and circuit breaker
- alert rules for `>=500%`, `>=1000%`, and `3 consecutive increases >=10%`
- Telegram notification hook
- simple local web dashboard + JSON API
- mock mode for 3 pilot casinos by default
- real Skywind-backed collector path for Cashpot
- real Socket.IO live RTP collector paths for Princess and Luck
- real Atlant REST live RTP collector paths for SlotV, Frank Casino, and MrBit

## What is live vs mock

### Working now
- **3 mock pilot sources**: Alpha, Bravo, Charlie
- **10 verified live sources**:
  - `cashpot-live-jackpots`
    - pulls from `https://cashpot.ro/api/dynamic/jackpots.json`
    - stores live Skywind jackpot `percentage` values as monitored readings
  - `princess-live-rtp`
    - connects to `https://dashboard.ro.skywind360.com/` via Socket.IO/websocket
    - emits `authorize` with Princess siteId
    - stores `live-rtp` rows from hourly/daily hot/cold buckets as monitored readings
  - `luck-live-rtp`
    - connects to the same Socket.IO backend
    - emits `authorize` with Luck siteId
    - stores `live-rtp` rows from hourly/daily hot/cold buckets as monitored readings
  - `spin-live-rtp`
    - connects to the same Socket.IO backend
    - emits `authorize` with Spin siteId
    - stores `live-rtp` rows from hourly/daily hot/cold buckets as monitored readings
  - `royalslots-live-rtp`
    - connects to the same Socket.IO backend
    - emits `authorize` with RoyalSlots siteId
    - stores `live-rtp` rows from hourly/daily hot/cold buckets as monitored readings
  - `betmen-live-rtp`
    - connects to the same Socket.IO backend
    - emits `authorize` with Betmen siteId
    - stores `live-rtp` rows from hourly/daily hot/cold buckets as monitored readings
  - `winboss-live-rtp`
    - connects to the same Socket.IO backend
    - emits `authorize` with Winboss siteId
    - stores `live-rtp` rows from hourly/daily hot/cold buckets as monitored readings
  - `slotv-live-rtp`
    - polls Atlant REST on `https://slotv.ro/srv/atlant/api/v1/project/game_sort/live_rtp`
    - stores `hotItems` + `coldItems` rows as monitored readings
  - `frankcasino-live-rtp`
    - polls Atlant REST on `https://frankcasino.ro/srv/atlant/api/v1/project/game_sort/live_rtp`
    - stores `hotItems` + `coldItems` rows as monitored readings
  - `mrbit-live-rtp`
    - polls Atlant REST on `https://mrbit.ro/srv/atlant/api/v1/project/game_sort/live_rtp`
  - `win2-live-rtp`
    - listens to Win2 Socket.IO on `https://dashboard.win2.ro/`
    - authorizes with siteId `03dbdc63-2fbc-43a6-8684-0e5752803754`
    - stores `live-rtp` rows from hourly/daily hot/cold buckets as monitored readings
    - stores `hotItems` + `coldItems` rows as monitored readings
- **Optional live probe**: `live-skywind-probe` still exists as a lightweight connectivity check

### Scoped honestly
- Cashpot remains the clean public JSON path.
- Princess and Luck are now wired through the same Socket.IO feed their public `/live-rtp` pages use.
- The monitor still preserves mock fallback and does not require code changes to mix sources.

## Run

```bash
cd /root/.openclaw/workspace/rtp-monitor
cp .env.example .env   # optional, app works without it
npm install
npm run seed           # optional: adds demo history
npm start
```

Open:
- Dashboard: `http://localhost:3030`
- Health: `http://localhost:3030/api/health`
- Overview JSON: `http://localhost:3030/api/overview`
- Trend JSON: `http://localhost:3030/api/trends?hours=24`

## Live collector modes

### Mock only (default)
```env
ENABLE_MOCK=true
ENABLE_LIVE=false
```

### Cashpot live + mock fallback
```env
ENABLE_MOCK=true
ENABLE_LIVE=true
LIVE_SOURCE_KEYS=cashpot-live-jackpots
```

### Cashpot live only
```env
ENABLE_MOCK=false
ENABLE_LIVE=true
LIVE_SOURCE_KEYS=cashpot-live-jackpots
```

### Princess + Luck live RTP
```env
ENABLE_MOCK=false
ENABLE_LIVE=true
LIVE_SOURCE_KEYS=princess-live-rtp,luck-live-rtp
```

### Wave 2 Skywind live RTP set
```env
ENABLE_MOCK=false
ENABLE_LIVE=true
LIVE_SOURCE_KEYS=spin-live-rtp,royalslots-live-rtp,betmen-live-rtp,winboss-live-rtp
```

### Atlant REST live RTP set
```env
ENABLE_MOCK=false
ENABLE_LIVE=true
LIVE_SOURCE_KEYS=slotv-live-rtp,frankcasino-live-rtp,mrbit-live-rtp
```

### Mixed live sources + mock fallback
```env
ENABLE_MOCK=true
ENABLE_LIVE=true
LIVE_SOURCE_KEYS=cashpot-live-jackpots,princess-live-rtp,luck-live-rtp,spin-live-rtp,royalslots-live-rtp,betmen-live-rtp,winboss-live-rtp,slotv-live-rtp,frankcasino-live-rtp,mrbit-live-rtp
```

### Optional probe alongside real collector
```env
ENABLE_LIVE=true
ENABLE_LIVE_PROBE=true
```

## Environment

Key env vars:
- `PORT=3030`
- `DB_PATH=./data/rtp-monitor.db`
- `POLL_INTERVAL_MS=0`
- `JITTER_MIN_MS=60000`
- `JITTER_MAX_MS=120000`

Current recommended behavior: use jitter as the real polling interval so requests fire at a random delay between 1 and 2 minutes, without adding an extra fixed interval on top.
- `ENABLE_MOCK=true`
- `ENABLE_LIVE=false`
- `LIVE_SOURCE_KEYS=cashpot-live-jackpots`
- `ENABLE_LIVE_PROBE=false`
- `CASHPOT_LIVE_ENDPOINT=` (optional override)
- `ENABLE_TELEGRAM=false`
- `TELEGRAM_BOT_TOKEN=...`
- `TELEGRAM_CHAT_ID=...`

If you want Telegram alerts:
1. set `ENABLE_TELEGRAM=true`
2. add bot token + chat id
3. restart the app

## Test / smoke-check

Run one collection cycle and print current overview:

```bash
npm run check
```

For a live smoke test:

```bash
ENABLE_MOCK=false ENABLE_LIVE=true LIVE_SOURCE_KEYS=princess-live-rtp,luck-live-rtp npm run check
```

Wave 2 Socket.IO smoke test:

```bash
ENABLE_MOCK=false ENABLE_LIVE=true LIVE_SOURCE_KEYS=spin-live-rtp,royalslots-live-rtp,betmen-live-rtp,winboss-live-rtp npm run check
```

Atlant REST smoke test:

```bash
ENABLE_MOCK=false ENABLE_LIVE=true LIVE_SOURCE_KEYS=slotv-live-rtp,frankcasino-live-rtp,mrbit-live-rtp npm run check
```

That should insert live RTP readings and show the requested sources as `ok`.

## Project structure

```text
src/
  index.js                 app entry
  server.js                express API + static frontend
  lib/                     config/context/utils
  storage/database.js      sqlite schema + queries
  monitor/
    engine.js              scheduler + guardrails
    alerts.js              alert logic
    live-source-config.js  live source catalog
    sources.js             source registry
    sources/
      mock-source.js       demo RTP collectors
      skywind-jackpot-source.js real Cashpot Skywind JSON collector
      socket-live-rtp-source.js real Princess/Luck/Spin/etc Socket.IO collector
      atlant-live-rtp-source.js real SlotV/Frank/MrBit Atlant REST collector
      skywind-live-probe.js connectivity probe adapter
scripts/
  seed-demo.js
  run-once.js
```

## Guardrails included

- **Jitter:** next cycle waits `poll interval + 1-2 min` by default, configurable
- **Retry/backoff:** 3 attempts per source, incremental backoff
- **Circuit breaker:** opens source for 10 minutes after 5 consecutive failures
- **Dedup:** `(source, casino, game, bucket, value)` dedup key + observed timestamp uniqueness
- **Normalization:** runtime state is isolated per `source+casino+game+bucket`, while canonical game identity is exposed separately for analytics-only cross-casino comparisons
- **Source health:** success/failure state, last error, failure count, open-circuit status in SQLite/API

## Live data notes

There are now two real live collection patterns in the project:

- **Cashpot:** public JSON endpoint (`/api/dynamic/jackpots.json`)
- **Princess/Luck/Spin/RoyalSlots/Betmen/Winboss:** Socket.IO feed on `https://dashboard.ro.skywind360.com/`
  - connect over websocket transport
  - emit `authorize` with the site-specific `siteId`
  - wait for `live-rtp`
- **SlotV/Frank Casino/MrBit:** Atlant REST on `/srv/atlant/api/v1/project/game_sort/live_rtp`
  - poll anonymous `GET` with `jurisdiction=RO&country_code=RO&project_id=sc&device_type=web_desktop&per=12`
  - normalize `payload.hotItems` + `payload.coldItems`

The collector architecture now supports public JSON, Socket.IO, and Atlant REST collection paths without touching alert/storage logic. Heavy enough to matter, still boring enough to trust. 🐜
