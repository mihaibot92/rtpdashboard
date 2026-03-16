# RTP Normalization Notes

## Core rule

**Runtime monitoring identity is never cross-casino.**

The same title showing up on Princess, Luck, Cashpot, or anywhere else must **not** share snapshot history, trend deltas, alert cooldowns, thresholds, or runtime state.

The monitor now treats each live row as a distinct runtime entity keyed by:

- `sourceKey`
- `casinoSlug`
- `gameSlug`
- `bucketKey`

That composite becomes `runtimeKey`.

## Runtime identity vs canonical identity

There are now two layers:

### 1. Runtime layer — operational truth
Used for:
- latest snapshot lookup
- trend delta calculation
- alert evaluation
- alert cooldown/history checks
- overview current row grouping
- any operator-facing row that should stay separate

Fields:
- `runtime_key`
- `bucket_key`
- `bucket_name`

Examples:
- `princess-live-rtp::princess::book-of-fortune::hourly-hot`
- `luck-live-rtp::luck::book-of-fortune::hourly-hot`

Those are **different entities** even if the underlying game is the same.

### 2. Canonical layer — analytics only
Used for:
- cross-casino comparison cards
- UI analytics where the same game should be compared across operators
- future reporting/aggregation that must not mutate runtime behavior

Fields:
- `canonical_game_key`
- `canonical_game_name`
- `canonical_provider`

This layer is descriptive only. It must **never** drive runtime snapshot merges or alert logic.

## Source normalization behavior

### Socket live RTP sources
For Socket.IO feeds, the category bucket is now explicit instead of being hidden inside `gameSlug`.

Mapped fields:
- `gameSlug` → stable game identity (typically game id/name slug)
- `bucketKey` → `hourly.hot`, `hourly.cold`, `daily.hot`, `daily.cold` (slugged internally)
- `bucketName` → human label like `Hourly Hot`

That means the same game can appear multiple times within the same casino across different buckets without collisions.

### Other collectors
Non-bucketed collectors currently use:
- `bucketKey = default`
- `bucketName = Default`

So they still participate in the same model without fake cross-row merges.

## Storage changes

SQLite `snapshots` now stores:
- bucket metadata
- runtime key
- canonical game identity

SQLite `alerts` now stores:
- `runtime_key`
- `canonical_game_key`

Existing DB files are migrated in-place by startup-safe `ALTER TABLE` checks and a small backfill for missing runtime/bucket fields.

## Query behavior

### Runtime queries
These now key off `runtime_key`:
- latest snapshot
- recent snapshots
- recent alert existence
- overview latest row selection

### Analytics queries
The API builds `analyticalComparisons` from `canonical_game_key`, but only for display/analysis.

## UI behavior

The UI can now:
- keep live rows distinct per casino + bucket
- still compare the same canonical game across casinos in the analytics section
- show bucket labels so rows are visibly separate even when names match

## Practical result

If `Book of Fortune` appears on 3 casinos:
- each casino row keeps its own history
- thresholds on one casino do not affect the others
- trend deltas do not bleed across casinos
- alerts do not dedupe across casinos
- analytics can still compare those 3 rows side by side

Exactly how it should be. No accidental casino hive-mind.