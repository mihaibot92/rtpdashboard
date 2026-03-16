# UI Notes

## Dashboard redesign summary

Redesigned `src/web/index.html` into a higher-contrast metallic / premium fintech operator dashboard with a much stronger information hierarchy.

## What changed

### 1. Clearer scan path in the first 5 seconds
- Moved the **single most important metric** into a large "Immediate attention" hero card.
- Kept supporting KPIs nearby for:
  - `1000%+` critical outliers
  - `500%+` priority rows
  - live source coverage / stream health
- Reduced the feeling of a flat wall of cards by making the top spike visually dominant.

### 2. Stronger premium metallic styling
- Reworked the palette toward **dark steel / graphite / gold** instead of generic blue-dark glass.
- Added subtle metallic highlights, restrained glow, and cleaner panel separation.
- Increased contrast for values while keeping secondary labels quieter.

### 3. Better triage hierarchy
- "Top values now" stays in the hero area as a **fast scan list**.
- "Best per game" became its own main section to reduce duplicate noise and improve decision-making.
- "Recent alerts" moved to a separate right rail so alerts are visible without competing with the main RTP board.
- Source health remains visible but is visually secondary to live signal data.

### 4. Important data emphasized, noisy data de-emphasized
- Critical/high rows get stronger treatment with warm/error tones.
- Supporting copy, labels, and utility metadata were toned down.
- The full comparison table remains intact, but it now reads as a **deep-dive layer** after headline triage.

### 5. Backend contract preserved
- Kept the same `/api/overview` fetch flow.
- Preserved the existing filtering/sorting controls and the same general data logic for:
  - fresh row detection
  - hot category detection
  - best-per-game summarization
  - source-health rendering
  - alerts rendering
  - comparison table rendering
- Existing IDs required by the page logic were preserved or updated consistently in JS.

## Result
The dashboard now behaves more like an operator terminal:
1. see the highest-value signal immediately,
2. understand urgency and source health at a glance,
3. drill into filtered comparison rows only when needed.
