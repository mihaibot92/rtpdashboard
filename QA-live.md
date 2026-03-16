# RTP Monitor — Live Collector QA Pass

Date: 2026-03-13 06:46 UTC
Purpose: focused regression pass for the moment a real/live collector lands.

## Current baseline I validated

What exists right now:
- Mock collectors are active when `ENABLE_MOCK=true`
- Optional live path exists as `live-skywind-probe` when `ENABLE_LIVE=true`
- Health endpoint exists: `/api/health`
- Data endpoints exist: `/api/overview`, `/api/trends?hours=24`
- SQLite storage exists in `data/rtp-monitor.db`
- Alerts table is populated from collector snapshots

What I actually ran successfully:
- `npm run check`
- `npm run seed`
- app boot with `PORT=3055 ENABLE_MOCK=true ENABLE_LIVE=false node src/index.js`
- `curl http://127.0.0.1:3055/api/health` → returned `{"ok":true,...,"sources":3}`
- `curl http://127.0.0.1:3056/api/overview` → returned JSON with `currentRows`, `sources`, `alerts`

Important current reality:
- The "live" source in repo today is still only a connectivity probe (`src/monitor/sources/skywind-live-probe.js`), not a real RTP feed.
- So this checklist is designed for **future live collector integration** while still covering regressions against the current MVP behavior.

---

## QA goal for the live integration

When real live collector code lands, verify 4 things fast:
1. **Mock/fallback mode still works**
2. **Health/API endpoints still respond**
3. **Alerts still trigger and persist**
4. **Storage/schema/history stay intact**

If one of these breaks, the live integration carried too much load and kicked the tunnel wall.

---

## Pre-flight

From project root:

```bash
cd /root/.openclaw/workspace/rtp-monitor
npm install
cp -n .env.example .env
```

Optional clean-ish backup before testing against existing DB:

```bash
cp data/rtp-monitor.db data/rtp-monitor.db.bak.$(date +%s)
```

Useful DB inspection helper:

```bash
python3 - <<'PY'
import sqlite3
conn = sqlite3.connect('data/rtp-monitor.db')
for table in ['sources','snapshots','alerts']:
    n = conn.execute(f'select count(*) from {table}').fetchone()[0]
    print(table, n)
PY
```

---

## Pass 1 — Mock-only regression must stay green

Run app with live disabled.

```bash
PORT=3030 ENABLE_MOCK=true ENABLE_LIVE=false node src/index.js
```

In another shell:

```bash
curl -sf http://127.0.0.1:3030/api/health | jq
curl -sf http://127.0.0.1:3030/api/overview | jq '{currentRows: (.currentRows|length), sources: (.sources|length), alerts: (.alerts|length)}'
curl -sf 'http://127.0.0.1:3030/api/trends?hours=24' | jq '{items: (.items|length)}'
```

Expected:
- `/api/health` returns `ok: true`
- `sources` in health should be `3` in current build
- `/api/overview` responds with non-empty JSON
- `currentRows` should be > 0 after bootstrap
- source list should contain mock sources:
  - `mock-casino-alpha`
  - `mock-casino-bravo`
  - `mock-casino-charlie`

Checklist:
- [ ] App starts without crash in mock-only mode
- [ ] `/api/health` returns 200 JSON
- [ ] `/api/overview` returns 200 JSON
- [ ] `/api/trends` returns 200 JSON
- [ ] Mock source count is correct
- [ ] Snapshot data is still written in mock-only mode
- [ ] Alert history is still visible in overview

---

## Pass 2 — Live-only path works without breaking server/API

Run app with mock disabled and live enabled.

```bash
PORT=3031 ENABLE_MOCK=false ENABLE_LIVE=true node src/index.js
```

Verify:

```bash
curl -sf http://127.0.0.1:3031/api/health | jq
curl -sf http://127.0.0.1:3031/api/overview | jq '{currentRows: (.currentRows|length), sources: (.sources|length), alerts: (.alerts|length)}'
```

Expected after real collector lands:
- health returns 200
- `sources` should reflect the live collector count
- `overview.currentRows` should contain live-fed rows after first successful collection
- source records should show live source entries with `last_status='ok'` or a useful failure state

Checklist:
- [ ] App starts with live-only flags
- [ ] Health stays green even if first live fetch is slow
- [ ] Overview returns JSON, not timeout/500
- [ ] At least one live source row is registered in `sources`
- [ ] Live collector failure is recorded cleanly if endpoint/auth is bad
- [ ] Live collector does not crash process on upstream error

If live feed requires secrets/auth, also verify:
- [ ] Missing env vars fail clearly, not silently
- [ ] Invalid creds produce readable `last_error`
- [ ] Secrets are not echoed in logs/API payloads

---

## Pass 3 — Mixed mode / fallback regression

This is the important one.

Run both paths:

```bash
PORT=3032 ENABLE_MOCK=true ENABLE_LIVE=true node src/index.js
```

Verify:

```bash
curl -sf http://127.0.0.1:3032/api/health | jq
curl -sf http://127.0.0.1:3032/api/overview > /tmp/rtp-overview-mixed.json
python3 - <<'PY'
import json
obj = json.load(open('/tmp/rtp-overview-mixed.json'))
print('currentRows', len(obj['currentRows']))
print('sources', len(obj['sources']))
print('source_keys', [s['source_key'] for s in obj['sources']])
PY
```

Expected:
- both mock and live sources are present
- bad live behavior must not suppress mock ingestion
- health endpoint still answers quickly
- overview still renders even if one source errors

Checklist:
- [ ] Mixed mode boots successfully
- [ ] Mock rows still appear when live is enabled
- [ ] Live rows appear when available
- [ ] One failing live source does not block other sources
- [ ] Source statuses reflect partial failure honestly
- [ ] API stays responsive during live collector retries/backoff

---

## Pass 4 — Alerts regression

Current alert rules in code:
- threshold `>= 500`
- threshold `>= 1000`
- `3 consecutive increases >= 10%`

Quick inspection:

```bash
python3 - <<'PY'
import sqlite3
conn = sqlite3.connect('data/rtp-monitor.db')
print('recent alerts:')
for row in conn.execute("select source_key, game_slug, type, threshold_value, created_at from alerts order by id desc limit 15"):
    print(row)
PY
```

API view:

```bash
curl -sf http://127.0.0.1:3030/api/overview | jq '.alerts[:10] | map({source_key, game_slug, type, threshold_value, created_at})'
```

Checklist:
- [ ] Alerts still insert into `alerts` table
- [ ] Existing threshold rules still fire for qualifying data
- [ ] Momentum rule still fires when sequence qualifies
- [ ] Live collector payload shape does not break alert evaluation
- [ ] Alert payload JSON still serializes cleanly
- [ ] Duplicate alert spam is still cooled down as expected

Regression watchout:
- if the new live collector changes field names or numeric types, alert evaluation is the first place likely to snap.

---

## Pass 5 — Storage/schema regression

Verify DB still contains the expected tables:

```bash
python3 - <<'PY'
import sqlite3
conn = sqlite3.connect('data/rtp-monitor.db')
print(conn.execute("select name from sqlite_master where type='table' order by name").fetchall())
PY
```

Spot-check row growth before/after a run:

```bash
python3 - <<'PY'
import sqlite3
conn = sqlite3.connect('data/rtp-monitor.db')
for t in ['sources','snapshots','alerts']:
    print(t, conn.execute(f'select count(*) from {t}').fetchone()[0])
PY
```

Inspect source health state:

```bash
python3 - <<'PY'
import sqlite3
conn = sqlite3.connect('data/rtp-monitor.db')
for row in conn.execute("select source_key, kind, last_status, consecutive_failures, circuit_open_until, substr(last_error,1,120) from sources order by source_key"):
    print(row)
PY
```

Checklist:
- [ ] `sources`, `snapshots`, and `alerts` tables still exist
- [ ] App can write snapshots from both mock and live collectors
- [ ] No schema mismatch caused by new payload/raw JSON
- [ ] `sources.last_status` updates correctly
- [ ] Failures increment `consecutive_failures`
- [ ] Circuit breaker fields still update when repeated failures happen
- [ ] Existing historical data remains readable via API

---

## Failure injection ideas for the live collector

Use at least one of these when live code lands:
- Wrong auth token / missing env var
- Unreachable host / DNS failure
- Upstream returns non-JSON or malformed payload
- Upstream returns empty list
- Upstream returns partial rows with missing `value`, `gameSlug`, or `observedAt`

What should happen:
- process stays up
- `/api/health` still returns 200
- source row shows error metadata
- mock sources keep flowing if enabled
- DB remains usable

---

## Fast smoke command set

### Mock-only smoke
```bash
PORT=3040 ENABLE_MOCK=true ENABLE_LIVE=false node src/index.js &
sleep 2
curl -sf http://127.0.0.1:3040/api/health | jq
curl -sf http://127.0.0.1:3040/api/overview | jq '{currentRows: (.currentRows|length), sources: (.sources|length), alerts: (.alerts|length)}'
pkill -f 'node src/index.js'
```

### Live-only smoke
```bash
PORT=3041 ENABLE_MOCK=false ENABLE_LIVE=true node src/index.js &
sleep 5
curl -sf http://127.0.0.1:3041/api/health | jq
curl -sf http://127.0.0.1:3041/api/overview | jq '{currentRows: (.currentRows|length), sources: (.sources|length), alerts: (.alerts|length)}'
pkill -f 'node src/index.js'
```

### Mixed-mode smoke
```bash
PORT=3042 ENABLE_MOCK=true ENABLE_LIVE=true node src/index.js &
sleep 5
curl -sf http://127.0.0.1:3042/api/health | jq
curl -sf http://127.0.0.1:3042/api/overview | jq '.sources | map({source_key, last_status, consecutive_failures})'
pkill -f 'node src/index.js'
```

If `jq` is missing, use plain curl.

---

## Suggested QA verdict rules

### PASS
- Mock-only still works
- Health + overview + trends all return 200
- Alerts continue to persist
- Snapshots continue to persist
- Live source errors are isolated and observable

### FAIL
- Enabling live breaks mock mode
- Any endpoint returns 500/timeout under normal startup
- New collector prevents snapshot insertion
- Alert evaluation crashes or stops writing alerts
- Schema/data corruption or unreadable history appears

---

## Notes for the implementer

Current code path builds sources from flags in `src/monitor/sources.js`.
That makes the main regression axis very simple:
- `ENABLE_MOCK=true/false`
- `ENABLE_LIVE=true/false`

So the first QA pass after live code lands should always test all three combinations:
1. mock only
2. live only
3. mock + live together

If combination 3 breaks, the colony found the real crack. 🐜
