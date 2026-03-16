# RTP Monitor Performance Audit

Audit time: 2026-03-15 20:18–20:22 UTC

## Executive summary

The RAM/CPU problem is real, and it is not a single bug.

The biggest issues are:

1. **Two `node src/index.js` processes are running at the same time**, so the monitor is doing duplicate work.
2. **Time-window SQL filters are broken** because `observed_at` is stored as ISO (`2026-03-15T...Z`) but compared against SQLite `datetime('now', ...)` values (`2026-03-15 ...`). This makes “last hour” / “last 15 minutes” queries scan and return far more data than intended.
3. **The app stores every incoming stream update as a new snapshot**. Today alone it accumulated **~411k snapshot rows** for only **~4.9k active runtime keys**.
4. **API endpoints do expensive in-memory post-processing on large result sets**, especially `/api/overview` and `getTopValues()`.
5. **Retention/cleanup is incomplete**: the main DB is already **~398 MB**, WAL is **~152 MB**, and backups already total **~793 MB**.

This is enough to explain the observed CPU/RAM pressure without needing a mysterious low-level leak.

---

## 1) Current process / resource usage

### Live process snapshot

At audit time:

- `node src/index.js` PID **10307**
  - **~76.9% CPU**
  - **~268 MB RSS**
  - **~258 MB PSS**
- `node src/index.js` PID **10371**
  - **~2.3% CPU**
  - **~73.7 MB RSS**
  - **~63 MB PSS**
- Parent wrappers:
  - `npm start` PID **10291** -> PID **10307**
  - `npm start` PID **10354** -> PID **10371**

### Immediate conclusion

There are **two separate monitor instances** alive at the same time.

That means:
- duplicate source connections,
- duplicate DB writes,
- duplicate timers/watchdogs,
- duplicate in-memory state,
- and extra WAL / I/O churn.

### Impact

**Critical**. Even if code were otherwise clean, running the monitor twice roughly doubles steady-state ingestion and query pressure.

---

## 2) Database size / retention / data volume

### Current storage footprint

- `data/rtp-monitor.db`: **398 MB**
- `data/rtp-monitor.db-wal`: **152 MB**
- `data/backups/`: **793 MB** total
  - latest backup observed: `rtp-monitor-20260315-173550.db` **~713 MB**

### Current row counts

- `snapshots`: **410,105+ rows** (still increasing during audit)
- `alerts`: **2,963**
- `sources`: **10**
- distinct `runtime_key`: **4,929**
- distinct `dedup_key`: **90,413**

This is the important ratio:
- **~411k rows / ~4.9k active runtime keys** = a lot of repeated history for a relatively small live working set.

### Distribution by source

Top contributors:
- `princess-live-rtp`: **~78k** rows
- `luck-live-rtp`: **~63k**
- `winboss-live-rtp`: **~60k**
- `royalslots-live-rtp`: **~47k**
- `win2-live-rtp`: **~42k**
- `spin-live-rtp`: **~41k**
- `betmen-live-rtp`: **~37k**

### Issue found

The system is keeping **high-frequency raw history** in the main hot table, and the cleanup strategy is too weak for the ingestion rate.

Even with nominal 24h retention, a full day at current write volume is already hundreds of MB.

### Priority / recommendation

**Critical**

- Reduce writes at ingestion time:
  - only persist when value changes meaningfully,
  - or coalesce updates into 15s/30s/60s buckets,
  - or store only latest state in `snapshots_current` and move history to a rolled-up table.
- Add scheduled checkpoint/vacuum strategy for WAL growth.
- Add backup rotation/compression. Right now backups are quietly becoming their own storage problem.

### Estimated impact

- **Disk/WAL reduction:** very high (60–95% depending on retention policy)
- **CPU reduction:** high (less insert/query churn)
- **RAM reduction:** medium-high (smaller result sets, less cache pressure)

---

## 3) Critical SQL bug: broken time-window filters

### What is happening

`observed_at` is stored as ISO strings like:
- `2026-03-15T20:18:07.100Z`

But many queries compare it to SQLite values like:
- `datetime('now', '-1 hour')` -> `2026-03-15 19:18:07`

These formats are **not lexicographically compatible**.

Because `'T'` sorts after `' '`, comparisons like:

```sql
WHERE observed_at > datetime('now', '-1 hour')
```

are effectively wrong for same-day ISO timestamps.

### Evidence

Both of these returned the same count during audit:

- rows in last 1 hour: **411,377**
- rows in last 15 minutes: **411,377**

That is not a real distribution. It means the time filter is broken.

### Affected methods

In `src/storage/database.js`:
- `getOverview()`
- `getTrends()`
- `getTopValues()`
- and any query using `datetime('now', ...)` against `observed_at`

### Why this hurts CPU/RAM

The app believes it is querying “recent” data, but is actually scanning and returning **most/all of today’s table**.

That causes:
- large scans,
- temp B-trees,
- huge JSON payloads,
- heavy JS post-processing.

### Priority / recommendation

**Critical**

Fix timestamp handling immediately. Options:

1. **Best:** store `observed_at` as Unix epoch integer (`observed_at_ms INTEGER`) and query numerically.
2. Or store SQLite-compatible UTC text: `YYYY-MM-DD HH:MM:SS`.
3. If keeping ISO text, wrap comparisons with SQLite parsing consistently, e.g. `datetime(observed_at)` / `julianday(observed_at)` — but this can still hurt index usage unless you persist a normalized indexed column.

### Estimated impact

- **CPU reduction:** very high on API routes
- **RAM reduction:** high
- **Latency reduction:** very high

---

## 4) Query analysis: are DB queries optimized?

## 4.1 `getOverview()`

### Query plan findings

For the “latest per runtime_key” query:

```sql
SELECT s1.* FROM snapshots s1
INNER JOIN (
  SELECT runtime_key, MAX(observed_at) AS max_observed_at
  FROM snapshots
  WHERE observed_at > datetime('now', '-1 hour')
  GROUP BY runtime_key
) s2 ON s1.runtime_key=s2.runtime_key AND s1.observed_at=s2.max_observed_at
ORDER BY s1.value DESC
```

Plan:
- scans `snapshots` via `idx_snapshots_lookup`
- temp B-tree for `ORDER BY`

Then a second query does:

```sql
SELECT runtime_key, GROUP_CONCAT(value ORDER BY observed_at DESC)
FROM snapshots
WHERE observed_at > datetime('now', '-1 hour')
GROUP BY runtime_key
```

Plan shows:
- scan using `idx_snapshots_lookup`
- temp B-tree for ordered `GROUP_CONCAT`

### Code inefficiency

After the SQL runs, JS does another full pass:
- builds `trendMap`
- mutates every row
- server decoration builds more derived objects
- `buildAnalyticalComparisons()` groups and sorts again in memory

### Real-world effect

`/api/overview` during audit:
- response size: **8,378,439 bytes** (~8.4 MB)
- wall time: **8.03s**

That is far too expensive for a dashboard endpoint.

### Recommendation

**Critical**

- Fix timestamp bug first.
- Split `/api/overview` into lighter endpoints or paginated sections.
- Compute trend in SQL using window functions or a dedicated latest/history table.
- Return only the rows needed by UI; do not ship the full working set every refresh.
- Cache overview results for a few seconds.

### Estimated impact

Very high.

---

## 4.2 `getTopValues()`

### Current pattern

`getTopValues()`:
- fetches all latest rows for window,
- fetches all history rows for window,
- builds history maps in JS,
- sorts everything in JS,
- slices at the end.

Query plan for history fetch:

```sql
SELECT game_name, source_key, bucket_key, value, observed_at
FROM snapshots
WHERE observed_at > datetime('now', '-1 hour')
ORDER BY game_name, source_key, bucket_key, observed_at DESC
```

Plan:
- **full scan of `snapshots`**
- temp B-tree for `ORDER BY`

### Endpoint measurement

`/api/top-values?limit=100&hours=1`
- wall time: **4.08s**
- response size: **24,442 bytes**

Tiny response, expensive computation. Classic waste trail.

### Recommendation

**Important**

- Rewrite to use SQL window functions / latest-row selection in SQL.
- Add an index matching query pattern if this endpoint stays hot.
- Better: maintain a `current_snapshots` table and query that directly.

### Estimated impact

High.

---

## 4.3 Table / aggregate queries with no time bounds

Methods like these aggregate across the whole `snapshots` table:
- `getColdGames()`
- `getHotGames()`
- `getBestCasinoPerGame()`
- `getRtpDistribution()`
- `getCasinoStats()`

These may be acceptable on a small DB, but not on a table growing by hundreds of thousands of rows/day.

### Recommendation

**Important**

- Add time windows or materialized summary tables.
- If historical analytics is needed, pre-aggregate.

### Estimated impact

Medium-high.

---

## 5) Polling / ingestion cadence

### Current config defaults

From `src/lib/config.js`:
- `POLL_INTERVAL_MS`: **60000**
- `JITTER_MIN_MS`: **60000**
- `JITTER_MAX_MS`: **120000**
- `RETENTION_HOURS`: **24**

### Source behavior observed

Active sources include both:
- **streaming** Socket.IO sources (~48 items per message for many sources)
- **polling** Atlant sources (~24 items per run)

### Findings

Polling interval itself is not absurd.

The main issue is that **streaming sources persist every payload as history**, and there is no write throttling/coalescing. If a stream updates frequently, the DB gets hammered continuously.

### Recommendation

**Important**

For stream sources:
- debounce writes per runtime key (e.g. one write every 15–60 seconds unless value meaningfully changed),
- or separate raw stream handling from persisted history,
- or only write when the value changed from the previous persisted value.

For polling sources:
- current 60–120s is acceptable.

### Estimated impact

High.

---

## 6) Memory leak review

## What I checked

- multiple timers / listeners in source code
- socket lifecycle
- browser source lifecycle
- per-request behavior
- process memory shape

## What I found

### No obvious classical leak in the code

I did **not** find a smoking gun like:
- unbounded arrays/maps kept forever,
- listeners attached repeatedly without cleanup inside the same process,
- timers recreated in loops without clearing,
- permanent caches that only grow.

### But there are two practical leak-like patterns

#### A. Duplicate process instances

Running two app processes at once acts like a leak at the system level.

#### B. Oversized query result sets / JSON generation

This is likely the main RAM driver inside the hot process.

The heavy PID has:
- **~268 MB RSS**
- **~253 MB anonymous/private dirty memory**

That pattern fits application heap/object churn from:
- large query results,
- big JSON serialization,
- grouping/sorting arrays in JS,
- repeated dashboard requests.

### Browser source note

`BrowserLiveRtpSource` can be expensive because it keeps a Puppeteer browser/page open and uses `setInterval(async () => ...)` without overlap protection. If those sources are enabled later, they can create CPU/RAM spikes and overlapping runs.

Currently they do not appear to be the main problem in this live setup.

### Recommendation

**Important**

- First fix duplicated processes and query volume.
- Then re-check heap usage under normal load.
- If memory still climbs over hours, run with heap snapshots / `--inspect` or `clinic`/`pprof`.

### Estimated impact

Medium-high.

---

## 7) Duplicate listeners / timers

## In-code review

### `MonitorEngine`
- one cleanup interval (`cleanupTimer`)
- one polling timeout (`timer`)
- both cleared in `stop()`

### `SocketLiveRtpSource`
- `startStreaming()` calls `this.stop()` before creating a new socket
- watchdog timeout is reset and cleared
- listeners are attached once per socket instance
- `stop()` clears watchdog and closes socket

This is mostly correct.

### `BrowserLiveRtpSource`
- uses `setInterval(async () => { await collect(); ... })`
- **no re-entry guard**

If `collect()` takes longer than `pollIntervalMs`, multiple collections can overlap. That can create stacked work and memory spikes.

### Bigger duplicate-listener issue found

The real duplicate-timer/listener problem is **two full app instances**, each with:
- its own engine timers,
- its own source sockets,
- its own cleanup interval,
- its own HTTP server behavior.

### Recommendation

**Critical** for process duplication, **important** for browser source overlap guard.

- Enforce a single running instance.
- Add a lockfile/port/leader-election guard if needed.
- For browser source, add `if (this.collecting) return;` style overlap prevention.

### Estimated impact

High.

---

## 8) Unnecessary computations

### In server/API layer

`decorateOverview()` and `buildAnalyticalComparisons()` do a lot of extra work every request:
- build maps from full row lists,
- decorate every row with derived state,
- group by canonical key,
- sort nested rows,
- sort group results,
- slice only at the end.

This is fine for tens/hundreds of rows. It is bad for thousands-plus rows every 10 seconds.

### In frontend

`src/web/index.html` refreshes every:
- **10 seconds** (`setInterval(loadData, 10000)`)

And `loadData()` fetches:
- `/api/top-values?limit=100&hours=1`
- `/api/overview`

So the browser keeps requesting the heavy 8 MB overview repeatedly.

This is a major self-inflicted CPU loop.

### Recommendation

**Critical**

- Stop fetching full overview every 10s.
- Split source status from heavy overview data.
- Poll lightweight status every 10–30s, heavy analytics every 1–5 min, or on demand.
- Paginate and limit rows server-side before expensive decoration.

### Estimated impact

Very high.

---

## 9) Data kept in memory vs DB

### Current pattern

The application itself does not appear to keep a giant long-lived in-memory cache.
Most historical data lives in SQLite.

However, it repeatedly **loads large slices of DB data into memory** for processing:
- `getOverview()` loads the current working set + trend aggregates
- `getTopValues()` loads full latest and history windows into JS arrays
- server builds large decorated objects before serializing to JSON

### Conclusion

The problem is not “too much persistent cache in RAM.”
The problem is:
- **too much raw history in DB**, plus
- **too much of it being pulled into memory per request**.

### Recommendation

**Important**

- Keep DB as source of truth, but create a small `current_snapshots` table for live reads.
- Move history analytics to rollups.
- Do not read broad history windows into JS unless absolutely necessary.

### Estimated impact

High.

---

## 10) Specific findings list

## Critical

### 1. Two monitor processes running simultaneously
- **Issue:** duplicate app instances (`10307`, `10371`)
- **Impact:** duplicate ingestion, duplicate sockets/timers, extra CPU/RAM/DB writes
- **Recommendation:** enforce single instance immediately

### 2. Broken time-window SQL filtering
- **Issue:** ISO `observed_at` compared to SQLite `datetime('now', ...)`
- **Impact:** “last hour” queries effectively scan today’s whole dataset
- **Recommendation:** normalize timestamps to epoch or SQLite UTC text and reindex

### 3. Heavy dashboard polling of expensive overview endpoint
- **Issue:** frontend calls `/api/overview` every 10s; endpoint took ~8s and returned ~8.4 MB
- **Impact:** sustained CPU, heap churn, JSON serialization cost
- **Recommendation:** split/cut/cached endpoints, poll lighter status only

### 4. Over-ingestion of stream data into hot history table
- **Issue:** every stream update becomes a persisted snapshot
- **Impact:** 410k+ rows in main hot table in a partial day
- **Recommendation:** coalesce, dedupe by interval, persist only meaningful changes

## Important

### 5. `getTopValues()` does full scans and JS-side sorting/history assembly
- **Impact:** ~4s response for a 24 KB payload
- **Recommendation:** move latest/history logic into SQL or current-state table

### 6. Whole-table analytics queries without bounded windows / rollups
- **Impact:** will degrade steadily as DB grows
- **Recommendation:** pre-aggregate and/or add time bounds

### 7. WAL/backups growing aggressively
- **Impact:** disk usage and I/O pressure
- **Recommendation:** checkpoint strategy + backup rotation/compression

### 8. Browser source interval overlap risk
- **Impact:** future CPU/RAM spikes if browser sources are enabled
- **Recommendation:** add re-entry guard to `BrowserLiveRtpSource.start()` loop

## Nice-to-have

### 9. API response shaping and caching
- **Recommendation:** memoize overview/top-values for a few seconds; return smaller payloads

### 10. Formal profiling after fixes
- **Recommendation:** heap snapshots / CPU profiles once the obvious issues are removed

---

## Recommended action plan

## Phase 1 — immediate (today)

1. **Run only one monitor instance**.
2. **Fix timestamp storage/comparison bug**.
3. **Disable or reduce 10s polling of `/api/overview`**.
4. **Add ingestion coalescing for stream updates**.

Expected result:
- biggest CPU drop,
- smaller RAM spikes,
- much less DB churn.

## Phase 2 — next

5. Add `current_snapshots` table for latest state.
6. Move trend/top-value logic closer to SQL.
7. Add summary/rollup tables for analytics.
8. Reduce backup bloat and checkpoint WAL.

## Phase 3 — validation

9. Re-measure CPU/RSS after fixes.
10. If memory still grows over hours, do heap profiling.

---

## Bottom line

This is **not primarily a mysterious memory leak**.

It is a classic compound systems problem:
- two running instances,
- broken time-window filtering,
- too many writes,
- too much historical data in the hot table,
- expensive API queries and in-memory transforms,
- and a frontend that keeps asking for the expensive stuff every 10 seconds.

Fix those first. The colony trail is the problem, not the ant. 🐜
