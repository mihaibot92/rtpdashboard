# Princess / Luck Live RTP Status

## Result
Closed enough to ship.

I found and verified the real live path used by both public pages:
- Socket.IO backend: `https://dashboard.ro.skywind360.com/`
- Event flow:
  1. connect with websocket transport
  2. emit `authorize` with site-specific `siteId`
  3. receive `live-rtp`

Verified site IDs:
- Princess: `4484b3a6-bb18-4272-94c9-96e3c64f8ec9`
- Luck: `6561b5a5-04f3-4616-884f-6880c21381dd`

## Implemented
- Added `socket-live-rtp-source.js`
- Added verified catalog entries:
  - `princess-live-rtp`
  - `luck-live-rtp`
- Kept existing Cashpot live JSON source intact
- Kept mock fallback intact
- Added `socket.io-client` dependency
- Updated README and `.env.example`

## Notes
- Stored readings are flattened from the socket payload buckets:
  - `hourly.hot`
  - `hourly.cold`
  - `daily.hot`
  - `daily.cold`
- Each stored row uses `gameId + category` in the slug so the same game can exist in multiple RTP buckets without collisions.

## Smoke test
Use:

```bash
ENABLE_MOCK=false ENABLE_LIVE=true LIVE_SOURCE_KEYS=princess-live-rtp,luck-live-rtp npm run check
```

Expected: both live sources report `ok` and insert live RTP rows.
