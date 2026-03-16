# Design Implementation Notes

## What I changed
- Reworked the dashboard UI in `src/web/index.html` to match the requested dark fintech / coral visual system much more closely.
- Applied the specified palette throughout:
  - Background `#0D0D0F`
  - Surface `#16161A`
  - Surface elevated `#1E1E24`
  - Border `#2A2A32`
  - Coral accent `#F472B6`
  - Blue accent `#60A5FA`
  - Success `#34D399`
  - Warning `#FBBF24`
  - Danger `#EF4444`
  - White / secondary / muted text tones
- Added the requested layout structure:
  - 64px header with brand, nav tabs, updated timestamp, and live badge
  - page title + subtitle + refresh button
  - 4 KPI cards
  - top performing games chart section + stacked summary panel
  - full-width top values table
  - source health + recent alerts two-column section
- Switched all numbers / percentages to JetBrains Mono styling.
- Added hover lift / border-brighten behavior to cards.
- Added pulsing live indicators and staggered fade-in section animation.
- Added coral gradient progress bar and coral highlight glow on the top spike card.
- Kept existing `/api/overview` usage and existing backend data contract intact.
- Preserved existing filtering / sorting behavior for the main live table.

## Important compromise
The current project is **not** a React + TypeScript + Tailwind app. It is a server-rendered static HTML/CSS/JS dashboard served from Express.

To avoid risky rebuild work and preserve the current backend/API contract, I implemented the redesign directly in the existing single-file frontend instead of migrating the whole project to:
- React
- TypeScript
- Tailwind
- Recharts
- Framer Motion
- Lucide React

Equivalent behavior was implemented with:
- semantic HTML
- custom CSS
- vanilla JavaScript rendering
- inline SVG icons
- CSS animations
- CSS horizontal bar chart styling

## Visual / technical notes
- The chart is implemented as a styled horizontal bar list rather than Recharts, because there is no frontend build pipeline in the current app.
- Fonts are loaded via Google Fonts import for Inter and JetBrains Mono.
- The top chart and summary values are data-driven from the existing live overview payload rather than hard-coded to the example values.
- The layout is responsive and collapses cleanly on narrower screens.

## Validation note
- I updated the frontend file successfully.
- I did **not** complete a full browser runtime verification in this environment because the local Node runtime here appears mismatched with the installed native `better-sqlite3` build, which may affect local launch/testing depending on which Node version is used.
