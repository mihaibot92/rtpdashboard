# Normalization UI Notes

## What changed
- Updated `src/server.js` so `/api/overview` now returns:
  - `operatorCurrentRows`: explicit operator rows keyed by `source + casino + game`
  - `row_key`, `operator_label`, and per-row `state` (`rtpBand`, `trend`, `delta`)
  - `analyticalComparisons`: grouped cross-casino comparisons marked as analytical-only
- Kept the live/current data model separate from analytical grouping so the same game on different casinos remains visible as separate rows in current/top views.
- Updated `src/web/index.html` to make the operator identity casino-first:
  - top cards and ranking now read as `casino + game`
  - table now has a dedicated `State` column for `rising / flat / falling` and `high / watch / normal`
  - top chart title/copy now explicitly says separate casino rows remain separate
- Added a new **Cross-Casino Comparison** section labeled **Analytical only** so grouped normalized comparisons are isolated from the operator queue.
- Tightened summary copy so it no longer implies collapsed per-game counts in live views.

## Operator UX result
- Current/top views are row-based, not normalized-group based.
- Same title on multiple casinos remains visible as multiple rows.
- Comparative grouping exists only in a clearly analytical section.
- Operators can scan high RTP plus direction (`rising`, `flat`, `falling`) per casino+game quickly.

## Validation notes
- `node --check src/server.js` passed.
- Extracted dashboard script from `src/web/index.html` and `node --check` passed.
- Full app runtime check was blocked locally because `better-sqlite3` was compiled for a different Node module version than the available runtime (`NODE_MODULE_VERSION 127` vs `115`).
