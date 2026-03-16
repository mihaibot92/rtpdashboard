# Wave 3 source status

## slotv.ro /en/games/live_rtp
- **stack/family:** Atlant REST live RTP family
- **method:** Public page and frontend bundles point to `GET /srv/atlant/api/v1/project/game_sort/live_rtp`. Direct anonymous GET works and returns live `hotItems`/`coldItems`.
- **merge now / later:** **already merged**
- **blocker if blocked:** none

## frankcasino.ro /ro/games/live_rtp
- **stack/family:** Atlant REST live RTP family
- **method:** Practical probe confirmed direct anonymous GET to `https://frankcasino.ro/srv/atlant/api/v1/project/game_sort/live_rtp?jurisdiction=RO&country_code=RO&project_id=sc&device_type=web_desktop&per=12` returns `success: true` with live `hotItems` and `coldItems`.
- **merge now / later:** **merge now**
- **blocker if blocked:** none

## mrbit.ro /en/games/live_rtp
- **stack/family:** Atlant REST live RTP family
- **method:** Practical probe confirmed direct anonymous GET to `https://mrbit.ro/srv/atlant/api/v1/project/game_sort/live_rtp?jurisdiction=RO&country_code=RO&project_id=sc&device_type=web_desktop&per=12` returns `success: true` with live `hotItems` and `coldItems`.
- **merge now / later:** **merge now**
- **blocker if blocked:** none

## win2.ro /live-rtp
- **stack/family:** Next.js/app-router style frontend, transport still unverified
- **method:** Previous pass did not expose a verified Skywind Socket.IO `siteId`, a confirmed Atlant live RTP path, or another proven public feed.
- **merge now / later:** **later**
- **blocker if blocked:** Needs browser-network inspection or deeper chunk tracing to identify the real backing API before any adapter is written.

## Implementation completed
- Added these live sources to `src/monitor/live-source-config.js`:
  - `frankcasino-live-rtp`
  - `mrbit-live-rtp`
- Reused the existing Atlant adapter already introduced for SlotV:
  - `src/monitor/sources/atlant-live-rtp-source.js`
- Updated `.env.example` and `README.md` with the new source keys and smoke-test examples.

## Runtime normalization check
- Runtime identities remain separate because the monitor keys rows by `sourceKey + casinoSlug + gameSlug + bucketKey`.
- Cross-casino overlap is allowed analytically, but current runtime/operator views stay per-casino and per-source.
