# Wave 2 source status

## spin.ro /live-rtp
- **stack/family:** Next.js frontend, Skywind dashboard Socket.IO live RTP family
- **method:** `siteId` not exposed in initial HTML, but present in bundled frontend code (`/_next/static/chunks/pages/_app-*.js`). Confirmed working with existing `SocketLiveRtpSource` against `https://dashboard.ro.skywind360.com/` using `siteId=fe3e9709-0993-4d7b-aba5-cd32444a2861` and `authorize` -> `live-rtp`.
- **merge now / later:** **merge now**
- **blocker if blocked:** none

## royalslots.ro /live-rtp
- **stack/family:** Next.js frontend, Skywind dashboard Socket.IO live RTP family
- **method:** `siteId` exposed in page data. Confirmed working with existing `SocketLiveRtpSource` against `https://dashboard.ro.skywind360.com/` using `siteId=e139b2c0-2fd1-423e-bfcb-a6a82716c4fe` and `authorize` -> `live-rtp`.
- **merge now / later:** **merge now**
- **blocker if blocked:** none

## online.betmen.ro /live-rtp
- **stack/family:** Next.js frontend, Skywind dashboard Socket.IO live RTP family
- **method:** `siteId` exposed in page data. Confirmed working with existing `SocketLiveRtpSource` against `https://dashboard.ro.skywind360.com/` using `siteId=889f6989-4118-403a-bd13-9b367c287f49` and `authorize` -> `live-rtp`.
- **merge now / later:** **merge now**
- **blocker if blocked:** none

## winboss.ro /live-rtp
- **stack/family:** Next.js frontend, Skywind dashboard Socket.IO live RTP family
- **method:** `siteId` exposed in page data. Confirmed working with existing `SocketLiveRtpSource` against `https://dashboard.ro.skywind360.com/` using `siteId=ee54e289-534c-4d34-8f0b-91a0c1f99569` and `authorize` -> `live-rtp`.
- **merge now / later:** **merge now**
- **blocker if blocked:** none

## Implementation completed
- Added these live sources to `src/monitor/live-source-config.js`:
  - `spin-live-rtp`
  - `royalslots-live-rtp`
  - `betmen-live-rtp`
  - `winboss-live-rtp`
- Updated `.env.example` and `README.md` with the new source keys and smoke-test examples.
- Reused the existing Socket.IO adapter unchanged; no custom adapter was needed.

## Runtime normalization check
- Cross-casino overlap exists for multiple canonical games, which is expected.
- Runtime identities remain separate because the monitor keys rows by `sourceKey + casinoSlug + gameSlug + bucketKey`.
- Practical verification sample:
  - `spin-live-rtp::spin::00000004-0000-5000-9000-000000000040::hourly-hot`
  - `royalslots-live-rtp::royalslots::00000004-0000-5000-9000-000000000040::hourly-hot`
  - `winboss-live-rtp::winboss::00000004-0000-5000-9000-000000000040::hourly-hot`
  These share canonical identity (`Burning Hot`) but stay separate at runtime.
