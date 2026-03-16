# RTP Monitor Dashboard - Information Architecture & Hierarchy

## Goal
Define a clearer high-signal operator hierarchy for metallic/premium fintech feel. Focus on operator clarity for RTP monitoring.

## Core Principles
1. **Signal over noise** - Show what matters most, first
2. **Operator-first workflow** - Design for rapid triage
3. **Progressive disclosure** - Details on demand
4. **Metallic/fintech aesthetic** - Cool tones, sharp edges, data density

## Dashboard Hierarchy (Top → Bottom)

### 1. COMMAND BAR (Fixed Top)
**Purpose:** Global status & primary controls
**Contents:**
- Title: "RTP MONITOR" (metallic, bold)
- Status: `[Connected/Total] streams`
- Last update: `[Timestamp]` + refresh toggle
- Critical alerts: `[Count]` badge
- Quick actions: Pause, Export, Settings

### 2. EXECUTIVE SUMMARY (Hero Section)
**Purpose:** 5-second operational health check
**Contents (4 KPI Cards):**
1. **EXTREME SPIKES** (1000%+) - Red, largest font
2. **HIGH SPIKES** (500%+) - Amber
3. **ACTIVE STREAMS** - Blue/Green
4. **FRESHNESS** - Time since last valid data
**Emphasis:** Large numbers, color-coded, mini-trend indicators

### 3. SIGNAL INTELLIGENCE (Primary Work Area - 70/30 Split)

#### LEFT COLUMN (70%): Signal Board
**Purpose:** Prioritized actionable items
**Contents:**
- **Priority Queue:** Top 10 signals sorted by:
  1. RTP value (highest first)
  2. Freshness (most recent)
  3. Source reliability
- **Signal Cards (per item):**
  - Casino + Game (bold)
  - RTP value (large, color-coded: red≥1000%, amber≥500%)
  - Delta (arrow indicator)
  - Source + Timestamp
  - Quick actions: Mute, Investigate, Bookmark
- **Filters:** All / 500%+ / 1000%+ / By source

#### RIGHT COLUMN (30%): Context Panel
**Purpose:** Details for selected signal
**Contents:**
- Expanded signal details
- 24h trend graph
- Source metadata (connection quality, reliability)
- Related signals (same casino/source)
- Notes field + Action buttons (Escalate, Mark reviewed)

### 4. SYSTEM HEALTH (Monitoring Layer)

#### SOURCE STATUS (40% width)
**Purpose:** Data pipeline integrity
**Contents (per source - Cashpot, Princess, Luck, Mocks):**
- Connection status (connected/disconnected)
- Freshness (seconds since last data)
- Success rate (24h)
- Data volume (rows/min)
- Error count
- Quick actions: Restart, View logs

#### ALERT FEED (30% width)
**Purpose:** Chronological alert history
**Contents:**
- Last 20 alerts (newest first)
- Color-coded by severity
- Compact: Casino + Game + Type + Time
- Expandable for details
- Filter by severity/source

#### PERFORMANCE METRICS (30% width)
**Purpose:** System monitoring
**Contents:**
- Processing: Rows/min, DB size, Memory, CPU
- Latency: Collection → Storage → Dashboard → Alert
- Uptime: System/components

### 5. DATA EXPLORATION (Collapsible Bottom)
**Purpose:** Deep dive & analysis
**Contents:**
- Comparison table (full dataset)
- Historical analysis (date range + charts)
- Export tools (CSV/JSON)
- Advanced filters (multi-select casinos/games/sources)
- Multiple sort options

## Visual Hierarchy & Emphasis

### PRIMARY (Immediate Attention)
- **1000%+ RTP values** - Red background, bold, largest text
- **Critical alerts** - Red border, prominent placement
- **Disconnected sources** - Red status indicator
- **Stale data** (>5min) - Amber warning

### SECONDARY (Important)
- **500%+ RTP values** - Amber background, bold
- **Warning alerts** - Amber indicator
- **Source degradation** - Amber warning
- **High delta changes** (>50%) - Highlighted

### TERTIARY (Informational)
- **Normal RTP** (<500%) - Standard display
- **Info alerts** - Blue/grey
- **Healthy sources** - Green status
- **Historical data** - Muted colors

### HIDDEN/DE-EMPHASIZED
- **Mock data** - Greyed out, toggle to show
- **Old data** (>1 hour) - Collapsed by default
- **Debug info** - Behind "Advanced" toggle
- **Raw JSON** - On demand only

## Operator Workflow

### Morning Review (5-min scan)
1. Check Executive Summary (extreme/high spikes)
2. Scan Signal Board (top 10 priority signals)
3. Verify Source Health (all streams connected)
4. Review Critical Alerts (overnight issues)

### Active Monitoring
1. Watch Priority Queue (new signals appear top)
2. Monitor Source Status (peripheral awareness)
3. Respond to Alerts (chronological context)

### Investigation Mode
1. Select Signal → Context Panel
2. Analyze History → Trend graph
3. Check Related Data → Same source/casino
4. Take Action → Escalate/Annotate/Create rule

## Data Flow Priority
1. **Live extreme spikes** (1000%+) - Immediate visibility
2. **Live high spikes** (500%+) - Prominent placement
3. **Source health** - Continuous monitoring
4. **Alert history** - Chronological context
5. **Historical analysis** - On-demand only

## Key UX Decisions
- **Fixed Command Bar** - Always visible status/controls
- **70/30 Split** - Signals vs Context (primary workflow)
- **Color-coded urgency** - Red≥1000%, Amber≥500%
- **Progressive loading** - Critical data first, details later
- **Collapsible sections** - Hide analysis until needed

## Making Important Things Obvious Fast
1. **Size hierarchy** - Larger = more important
2. **Color coding** - Red = critical, Amber = warning
3. **Position** - Top/center = primary attention
4. **Contrast** - High contrast for critical elements
5. **Animation** - Subtle pulses for updates
6. **Grouping** - Related items visually connected

This hierarchy surfaces critical RTP signals immediately while maintaining full system visibility for operators.