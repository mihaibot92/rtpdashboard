# STREAM_WEB_NOTES

- Switched Princess/Luck integration from engine-driven one-shot socket polling to source-managed persistent Socket.IO streaming (`startStreaming` + reconnect/watchdog support), while keeping the old `collect()` path for smoke checks.
- Updated `MonitorEngine` to split polling vs streaming sources, reuse the same snapshot/alert pipeline for both, and persist stream meta (`lastMessageAt`, `lastConnectAt`, reconnect count, mode) into source health rows.
- Kept `/api/overview` stable but enriched it with per-source `freshness`, `stream`, `runtime`, and top-level `live` summary fields so existing consumers still work and the dashboard can show clearer live status.
- Dashboard still polls `/api/overview` every 15s (UI refresh only), but Princess/Luck backend collection no longer polls the Skywind socket feed.
- Preserved one-shot smoke testing by keeping `collect()` on the socket source and updating `scripts/run-once.js` to call it explicitly outside the live engine loop.
- Added visible freshness/connection state in Source Health + a Live Status card to make stale/disconnected streams obvious without changing the main comparison layout.
- One caveat: stream disconnect/reconnect events currently mark source status as `error` until a successful reconnect/data event arrives again. Functional, but worth tuning later if you want a softer `degraded` state.
