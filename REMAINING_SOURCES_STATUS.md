# Remaining sources status

Updated after the Frank Casino / MrBit continuation pass.

## Merged in this pass

### frankcasino.ro /ro/games/live_rtp
- **stack/family:** Atlant REST live RTP family
- **status:** **merged now**
- **implemented as:** `frankcasino-live-rtp`
- **endpoint:** `https://frankcasino.ro/srv/atlant/api/v1/project/game_sort/live_rtp`
- **verified request:** `?jurisdiction=RO&country_code=RO&project_id=sc&device_type=web_desktop&per=12`
- **verification result:** anonymous GET returned `success: true` with live `hotItems` and `coldItems`
- **notes:** public page route is `https://frankcasino.ro/ro/games/live_rtp` but direct collection should use the Atlant REST endpoint, not the page HTML

### mrbit.ro /en/games/live_rtp
- **stack/family:** Atlant REST live RTP family
- **status:** **merged now**
- **implemented as:** `mrbit-live-rtp`
- **endpoint:** `https://mrbit.ro/srv/atlant/api/v1/project/game_sort/live_rtp`
- **verified request:** `?jurisdiction=RO&country_code=RO&project_id=sc&device_type=web_desktop&per=12`
- **verification result:** anonymous GET returned `success: true` with live `hotItems` and `coldItems`
- **notes:** public page route is `https://mrbit.ro/en/games/live_rtp`; same Atlant response shape as SlotV/Frank from the practical probe

## Already merged earlier and re-confirmed as same family

### slotv.ro /en/games/live_rtp
- **stack/family:** Atlant REST live RTP family
- **status:** already merged earlier
- **implemented as:** `slotv-live-rtp`
- **endpoint:** `https://slotv.ro/srv/atlant/api/v1/project/game_sort/live_rtp`
- **notes:** same adapter family reused successfully for Frank Casino and MrBit

## Assessed but still blocked

### win2.ro /live-rtp
- **stack/family:** unverified from this pass
- **status:** **blocked / not merged**
- **findings:** previous pass did not recover a verified public transport contract. It does not match the already-wired Skywind Socket.IO flow, and the Atlant endpoint pattern used by SlotV/Frank/MrBit was previously reported as absent there.
- **what is needed next:** browser-network inspection or deeper chunk tracing to identify the actual backing API before writing any adapter

## Normalization / runtime identity check
- Preserved as requested.
- Runtime rows stay separated by `sourceKey + casinoSlug + gameSlug + bucketKey`.
- So the same game title or same provider game across SlotV / Frank Casino / MrBit remains separate in current operator/runtime views.

## Code/config merged in this pass
- `src/monitor/live-source-config.js`
  - added `frankcasino-live-rtp`
  - added `mrbit-live-rtp`
- `.env.example`
  - documented the new source keys
- `README.md`
  - updated source counts, live-source examples, Atlant smoke-test commands, and collector-family notes

## Honest limits
- I did **not** merge Win2 or invent any auth/bootstrap flow.
- Frank Casino and MrBit were merged only after practical direct endpoint verification showed anonymous Atlant access working now.
