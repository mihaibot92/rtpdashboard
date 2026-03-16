# WIN2 Status

## verdict

**Integrable now.** Win2 does not need a new adapter family. It works with the existing `SocketLiveRtpSource`, but **not** against the Skywind shared dashboard used by Princess/Luck/Spin/etc. Win2 uses its own Socket.IO endpoint and site ID.

## confirmed runtime path

### public page
- `https://www.win2.ro/live-rtp`

### frontend bundle facts
From the downloaded production bundles:
- page chunk: `assets.win2.ro/.../app/(main)/live-rtp/page-4ea5a7fc834659a4.js`
- main app/state chunk: `assets.win2.ro/.../chunks/5035-fd2fbc20e31d67c8.js`

The bundle exposes these runtime config values:
- `WIN2_PUBLIC_WIN_WSS_ENDPOINT = "wss://dashboard.win2.ro/socket.io/?EIO=3&transport=websocket"`
- `WIN2_PUBLIC_SITE_ID = "03dbdc63-2fbc-43a6-8684-0e5752803754"`
- `WIN2_PUBLIC_SITE_API = "https://site-api.win2.ro"`
- `WIN2_PUBLIC_SITE_URL = "https://www.win2.ro"`

### transport / event flow
The live RTP flow in bundle `5035-*.js` is explicit:
1. open websocket to `dashboard.win2.ro`
2. on open, send Socket.IO event:
   - `authorize` with payload `{ siteId: "03dbdc63-2fbc-43a6-8684-0e5752803754" }`
3. wait for Socket.IO event:
   - `live-rtp`
4. payload shape matches the existing socket source normalizer:
   - `data.hourly.hot[]`
   - `data.hourly.cold[]`
   - `data.daily.hot[]`
   - `data.daily.cold[]`

In the same bundle, Win2’s own frontend listener does exactly this for RTP:
- parse socket message event `live-rtp`
- map `hourly.hot`, `hourly.cold`, `daily.hot`, `daily.cold`
- merge into Redux `common.liveRTP`

## direct verification

I ran the existing monitor source class directly against Win2:

- source class: `src/monitor/sources/socket-live-rtp-source.js`
- socket URL: `https://dashboard.win2.ro/`
- site ID: `03dbdc63-2fbc-43a6-8684-0e5752803754`

Result:
- `collect()` succeeded
- returned `38` RTP rows at test time
- sample rows included:
  - `Jolly Wish Clover` (`hourly.hot`, `201.66`)
  - `Big Bass Vegas Double Down Deluxe` (`hourly.hot`, `195.87`)
  - `Vampire Night Bell Link` (`hourly.hot`, `179.27`)

So this is not theoretical. The existing adapter works live.

## code landed

Added Win2 as a real live source in:
- `src/monitor/live-source-config.js`

New source key:
- `win2-live-rtp`

Config used:
- `kind: socket-live-rtp`
- `socketUrl: https://dashboard.win2.ro/`
- `siteId: 03dbdc63-2fbc-43a6-8684-0e5752803754`

Also updated:
- `README.md`

## how to run

```bash
ENABLE_MOCK=false ENABLE_LIVE=true LIVE_SOURCE_KEYS=win2-live-rtp npm run check
```

or with other live sources:

```bash
ENABLE_MOCK=false ENABLE_LIVE=true LIVE_SOURCE_KEYS=princess-live-rtp,luck-live-rtp,win2-live-rtp npm run check
```

## what matters

- Win2 is **Socket.IO-backed**, not Atlant REST.
- It is **not** on the same shared RTP socket host as Princess/Luck/Spin/etc.
- No extra token/bootstrap/cookie was required beyond the exposed `siteId` authorize step.
- `site-api.win2.ro` exists in config and is used elsewhere in the app, but it is **not required** for the RTP integration path.

## repo/runtime note

A full `npm run check` verification in this workspace currently stops earlier on an environment issue unrelated to Win2 itself:
- `better-sqlite3` in `node_modules` was built for a different Node ABI than the runtime used by `npm run check`
- error observed: compiled for `NODE_MODULE_VERSION 127`, runtime expects `115`

So:
- **source-level Win2 integration is real and verified via direct adapter execution**
- **end-to-end monitor run in this clone still needs the local dependency rebuild fixed**

## blocker status

No blocker for live RTP integration itself. Only local workspace dependency rebuild noise if you want full end-to-end `npm run check` execution.
