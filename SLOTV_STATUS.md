# SlotV live RTP status

## Implementation status
Merged now.

## Summary
SlotV does **not** use the Skywind Socket.IO flow used by Luck/Princess/Spin/etc. The public `https://slotv.ro/en/games/live_rtp` page is backed by Atlant REST endpoints on the same origin, and the live RTP list is accessible anonymously.

A real adapter was added to the engine as an Atlant polling source.

## Auth / bootstrap flow
Observed frontend flow from the public SlotV bundles:

1. Page loads `https://slotv.ro/en/games/live_rtp`.
2. Frontend builds Atlant query params via the equivalent of:
   - `jurisdiction` from Redux user state
   - `country_code` from Redux/meta detected country
   - `project_id` from runtime config (`slotv` / `sc` project)
   - `device_type` = `web_desktop` or `web_mobile`
   - optional `cache_key` from `external_id` inside JWT cookie `bauther_access_token`
3. Frontend calls Atlant REST:
   - `GET /srv/atlant/api/v1/project/game_sort/live_rtp?...`
4. Response payload contains two arrays:
   - `hotItems`
   - `coldItems`

### Important auth finding
For SlotV live RTP, **guest access works without any session bootstrap or auth header**.

The frontend supports an optional `cache_key` derived from `bauther_access_token`, but direct anonymous requests to the live RTP endpoint succeed without it.

## Endpoint shape
Canonical working request:

```text
GET https://slotv.ro/srv/atlant/api/v1/project/game_sort/live_rtp?jurisdiction=RO&country_code=RO&project_id=sc&device_type=web_desktop&per=12
```

Observed response shape:

```json
{
  "success": true,
  "payload": {
    "hotItems": [
      {
        "id": 37204,
        "title": "Big Bass Splash",
        "url": "RO_PPP_BigBassSplash",
        "provider": { "name": "pragmatic_play", "title": "Pragmatic Play" },
        "usersCount": 67,
        "liveRtp": { "type": "hot", "value": "215.43" },
        "rtp": "215.43"
      }
    ],
    "coldItems": [
      {
        "id": 21202,
        "title": "Gates of Olympus",
        "url": "RO_PPP_GatesOfOlympus",
        "provider": { "name": "pragmatic_play", "title": "Pragmatic Play" },
        "usersCount": 71,
        "liveRtp": { "type": "cold", "value": "31.12" },
        "rtp": "31.12"
      }
    ]
  },
  "id": null
}
```

## Required cookies / headers / tokens
### Required
- No auth token required for guest access.
- No cookie required for the live RTP GET to work.

### Optional / observed in frontend
- Cookie: `bauther_access_token`
- Derived optional query param: `cache_key=<jwt.external_id>`

### Helpful but not required
- `Accept: application/json`
- `X-Requested-With: XMLHttpRequest`

## Engine implementation
Added a new polling source:
- `src/monitor/sources/atlant-live-rtp-source.js`

Registered new live source config:
- source key: `slotv-live-rtp`
- endpoint: `https://slotv.ro/srv/atlant/api/v1/project/game_sort/live_rtp`
- query:
  - `jurisdiction=RO`
  - `country_code=RO`
  - `project_id=sc`
  - `device_type=web_desktop`
  - `per=12`

Normalization preserves runtime separation by source/casino because the existing runtime key includes `sourceKey` and `casinoSlug`.

## Notes / blockers
No blocker for basic guest integration.

Potential future refinement:
- emulate `device_type=web_mobile` when needed
- optionally derive and pass `cache_key` if SlotV later restricts anonymous access or varies content by guest token
- if pagination/`per` changes matter, tune query size
