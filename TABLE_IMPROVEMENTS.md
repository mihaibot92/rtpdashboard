# RTP Monitor Dashboard - Table Improvements Analysis

## Executive Summary
The current "Top Values" table on the RTP Monitor dashboard (https://rtp.viatron.ro) suffers from critical data presentation issues that hinder operator effectiveness. This report provides specific, actionable recommendations to transform the table into a high-signal, operator-focused tool.

## 1. Current Problems Analysis

### 1.1 Duplicate Game Entries
**Problem**: Same game appears multiple times with different RTP values
**Root Cause**: Data aggregation logic shows all historical readings instead of deduplicating by latest value
**Impact**: 
- Operators waste time scanning duplicate entries
- Cannot quickly identify current RTP for any given game
- Table becomes artificially inflated with redundant data
- Misleading impression of "more activity" than actually exists

**Example of Current Issue**:
```
Book of Dead (Princess Casino) - 98.5% - 10:30 AM
Book of Dead (Princess Casino) - 97.8% - 10:25 AM  
Book of Dead (Princess Casino) - 99.1% - 10:20 AM
```

### 1.2 Missing Latest-Value Deduplication
**Problem**: No mechanism to show only the most recent reading per game
**Root Cause**: Table displays raw data stream without aggregation
**Impact**:
- Operators must manually identify which entry is current
- Trend analysis becomes impossible with mixed timestamps
- Decision-making delayed by data processing overhead

### 1.3 Meaningless Trend Indicators
**Problem**: "Trend" column shows simple up/down/flat without historical context
**Root Cause**: Binary comparison between current and previous reading only
**Impact**:
- No indication of trend strength or duration
- Cannot distinguish between normal fluctuation and significant shift
- Missing volatility indicators for risk assessment
- No visual representation of trend patterns

### 1.4 Poor Data Freshness Communication
**Problem**: Timestamps show when data was collected, not how current it is
**Root Cause**: Absolute timestamps require mental calculation of freshness
**Impact**:
- Operators must constantly calculate "how old is this data?"
- No visual cues for stale data
- Cannot quickly identify which sources are lagging

## 2. Data Structure Recommendations

### 2.1 API Response Structure (Proposed)
The backend API should return deduplicated, aggregated data ready for display:

```json
{
  "games": [
    {
      "id": "game-uuid-123",
      "name": "Book of Dead",
      "casino": "Princess Casino",
      "provider": "Skywind360",
      "current": {
        "rtp": 98.5,
        "timestamp": "2026-03-15T19:05:00Z",
        "spins": 1250,
        "confidence": 0.95
      },
      "history": {
        "last_1h": [
          {"rtp": 97.8, "timestamp": "2026-03-15T18:35:00Z"},
          {"rtp": 99.1, "timestamp": "2026-03-15T18:05:00Z"},
          {"rtp": 96.5, "timestamp": "2026-03-15T17:35:00Z"}
        ],
        "trend": {
          "direction": "up",
          "strength": 0.7,
          "volatility": 0.3,
          "duration_minutes": 90
        }
      },
      "metadata": {
        "volatility_category": "medium",
        "popularity_score": 0.85,
        "normal_rtp_range": [94.0, 98.0]
      }
    }
  ],
  "aggregates": {
    "total_games": 42,
    "games_with_spikes": 3,
    "avg_freshness_seconds": 45,
    "sources_healthy": 4
  }
}
```

### 2.2 Deduplication Logic
**Backend Processing Rules**:
1. Group by `game_id + casino_id` composite key
2. Select most recent reading within last 5 minutes
3. If no reading within 5 minutes, show with "stale" indicator
4. Maintain separate historical endpoint for trend analysis

**API Endpoints**:
- `GET /api/games/latest` - Deduplicated latest values only
- `GET /api/games/history?game_id=&hours=` - Full history for specific game
- `GET /api/games/trends?interval=` - Aggregated trend data

### 2.3 Caching Strategy
**Implementation**:
```javascript
// Redis cache structure
{
  "game:latest:{game_id}:{casino_id}": {
    "rtp": 98.5,
    "timestamp": 1742065500,
    "ttl": 300 // 5 minutes
  },
  "game:history:{game_id}:{casino_id}": [
    // Last 24 readings (2 hours at 5-min intervals)
  ]
}
```

## 3. Visual Improvements for the Table

### 3.1 Table Redesign - Operator-Focused Layout

**Current Columns**:
- Casino name
- Game name  
- RTP %
- Trend (up/down/flat)
- Updated timestamp

**Proposed Columns**:
1. **Priority** (🔴/🟡/🟢) - Urgency indicator
2. **Game** (Name + Provider icon) - Compact identification
3. **Casino** (Logo + Name) - Quick source recognition
4. **RTP** (Value + Sparkline) - Main metric with trend visualization
5. **Trend** (Direction + Strength) - Enhanced trend analysis
6. **Freshness** (Relative time + indicator) - Data recency
7. **Volatility** (Category + score) - Risk assessment
8. **Actions** (Quick controls) - Operator workflow

### 3.2 Visual Design Specifications

**Color Coding System**:
- **Red (Critical)**: RTP ≥ 1000% or stale > 10min
- **Orange (Warning)**: RTP ≥ 500% or stale 5-10min  
- **Green (Normal)**: RTP 90-110% and fresh < 5min
- **Blue (Low)**: RTP < 90%
- **Grey (Inactive)**: No data > 15min

**Typography Hierarchy**:
```css
.game-name {
  font-weight: 600;
  font-size: 14px;
  color: var(--text-primary);
}

.casino-name {
  font-weight: 400;
  font-size: 12px;
  color: var(--text-secondary);
}

.rtp-value {
  font-weight: 700;
  font-size: 16px;
  font-family: 'Roboto Mono', monospace;
}

.trend-indicator {
  font-size: 12px;
  font-weight: 500;
}
```

**Row States**:
- **Normal**: Standard background
- **Hover**: Light elevation + border highlight
- **Selected**: Blue accent background
- **Critical**: Red tinted background with pulse animation
- **Stale**: Reduced opacity (0.7) + clock icon

### 3.3 Interactive Features

**Row Interactions**:
- Click: Expand to show detailed history panel
- Right-click: Context menu with quick actions
- Drag: Reorder priority (operator override)
- Double-click: Open full game analysis view

**Column Controls**:
- Click header: Sort ascending/descending
- Drag header: Reorder columns
- Right-click header: Show/hide columns
- Resize: Drag column edges

**Bulk Actions**:
- Select multiple rows with checkboxes
- Apply filters to selection only
- Export selected rows to CSV
- Mute alerts for selected games

## 4. Trend Visualization Ideas

### 4.1 Sparkline Integration
**Inline Mini-Charts** in RTP column:
```html
<td class="rtp-cell">
  <div class="rtp-value">98.5%</div>
  <div class="sparkline">
    <svg width="60" height="20">
      <!-- 6-point trend line -->
      <path d="M0,15 L10,12 L20,8 L30,10 L40,5 L50,3 L60,8" 
            stroke="var(--trend-color)" 
            stroke-width="2" 
            fill="none"/>
    </svg>
  </div>
</td>
```

**Sparkline Types**:
- **Line**: Standard trend visualization
- **Area**: Emphasizes magnitude of changes
- **Bar**: Discrete time intervals
- **Composite**: Line + threshold bands

### 4.2 Enhanced Trend Indicators

**Direction + Strength Badge**:
```html
<div class="trend-badge trend-up-strong">
  <span class="trend-arrow">↗</span>
  <span class="trend-strength">Strong</span>
  <span class="trend-duration">(90m)</span>
</div>
```

**Trend Categories**:
- **Strong Up** (↗): >2% increase over 30min
- **Moderate Up** (↗): 0.5-2% increase over 30min
- **Stable** (→): ±0.5% change over 30min
- **Moderate Down** (↘): 0.5-2% decrease over 30min
- **Strong Down** (↘): >2% decrease over 30min
- **Volatile** (↕): Multiple direction changes

### 4.3 Historical Context Visualization

**Expandable Row Detail**:
```html
<tr class="game-row">
  <td colspan="8">
    <div class="row-details">
      <div class="history-chart">
        <!-- 24-hour trend chart -->
      </div>
      <div class="statistics">
        <div class="stat">
          <label>24h High:</label>
          <value>102.3%</value>
        </div>
        <div class="stat">
          <label>24h Low:</label>
          <value>94.7%</value>
        </div>
        <div class="stat">
          <label>Volatility:</label>
          <value>Medium</value>
        </div>
      </div>
    </div>
  </td>
</tr>
```

**Chart Types for History**:
- **Time Series**: RTP over last 24 hours
- **Distribution**: Histogram of RTP values
- **Comparison**: Current vs. historical average
- **Threshold**: Highlight when outside normal range

### 4.4 Animated Transitions

**Value Change Animation**:
```css
@keyframes value-increase {
  0% { background-color: transparent; }
  50% { background-color: rgba(76, 175, 80, 0.3); }
  100% { background-color: transparent; }
}

@keyframes value-decrease {
  0% { background-color: transparent; }
  50% { background-color: rgba(244, 67, 54, 0.3); }
  100% { background-color: transparent; }
}

.rtp-increasing {
  animation: value-increase 2s ease;
}

.rtp-decreasing {
  animation: value-decrease 2s ease;
}
```

**Real-time Update Indicators**:
- Pulse animation on updated cells
- Slide-in effect for new rows
- Highlight border for changed values
- Sound option for critical changes (configurable)

## 5. UX Recommendations for Operators

### 5.1 Operator Workflow Optimization

**Morning Review (2-minute scan)**:
1. Sort by "Priority" column (critical issues first)
2. Filter to "Last 1 hour" to see recent activity
3. Scan "Trend" column for strong movements
4. Check "Freshness" column for stale sources
5. Export any anomalies for follow-up

**Active Monitoring Mode**:
1. Enable "Auto-refresh" (5-second intervals)
2. Set "Alert Threshold" to 500% RTP
3. Watch "Priority" column for new critical entries
4. Use "Row Details" for quick investigation
5. "Mute" normal fluctuations to reduce noise

**Investigation Workflow**:
1. Click game row to expand history
2. Analyze 24-hour trend chart
3. Compare with normal RTP range
4. Check related games from same provider
5. Add notes or escalate if needed

### 5.2 Customizable Views

**View Presets**:
- **Critical Only**: RTP ≥ 500% and fresh < 5min
- **Stale Data**: No updates > 10min
- **High Volatility**: Games with frequent large swings
- **Provider Focus**: Filter by specific game provider
- **Casino Comparison**: Compare same game across casinos

**Personalized Layouts**:
```javascript
// Save operator preferences
const operatorPrefs = {
  defaultSort: { column: 'priority', direction: 'desc' },
  visibleColumns: ['priority', 'game', 'rtp', 'trend', 'freshness'],
  refreshInterval: 10000, // 10 seconds
  alertThreshold: 500,
  colorBlindMode: false,
  compactMode: true
};
```

### 5.3 Alert Integration

**Inline Alert Indicators**:
- Red dot on row for new critical values
- Count badge on "Priority" column header
- Toast notification for extreme spikes (≥1000%)
- Sound alert configurable per operator

**Alert Actions**:
- Click alert: Jump to relevant row
- Acknowledge: Mark as reviewed
- Snooze: Temporarily mute alerts for this game
- Create Rule: Automate response for similar future events

### 5.4 Performance Considerations

**Large Dataset Handling**:
- Virtual scrolling for 1000+ rows
- Progressive loading: Critical rows first
- Client-side filtering/sorting for responsiveness
- Debounced search (300ms delay)

**Real-time Updates**:
- WebSocket for instant updates
- Optimistic UI updates with rollback
- Batch updates every 250ms to prevent flicker
- Connection status indicator

### 5.5 Training & Onboarding

**Tooltips & Guidance**:
```html
<div class="column-header" data-tooltip="Priority: Critical=🔴, Warning=🟡, Normal=🟢">
  Priority
  <span class="help-icon">?</span>
</div>
```

**Quick Start Guide**:
1. **Critical Issues**: Look for 🔴 in Priority column
2. **Recent Activity**: Sort by Freshness (newest first)
3. **Trend Analysis**: Check sparklines in RTP column
4. **Stale Data**: Grey rows need investigation
5. **Details**: Click any row for full history

**Operator Proficiency Levels**:
- **Beginner**: Use default view, follow alerts
- **Intermediate**: Customize filters, analyze trends
- **Advanced**: Create rules, interpret volatility
- **Expert**: Cross-casino analysis, predictive insights

## 6. Implementation Roadmap

### Phase 1: Critical Fixes (Week 1)
1. Implement backend deduplication (latest values only)
2. Add composite key grouping (game + casino)
3. Update API response structure
4. Basic trend calculation (current vs. 30min ago)

### Phase 2: Visual Overhaul (Week 2)
1. Redesign table with new columns
2. Implement sparkline visualizations
3. Add color-coded priority system
4. Create expandable row details

### Phase 3: Operator Features (Week 3)
1. Customizable views and filters
2. Alert integration
3. Bulk actions
4. Performance optimizations

### Phase 4: Advanced Analytics (Week 4)
1. Historical trend analysis
2. Volatility scoring
3. Predictive insights
4. Cross-casino comparison tools

## 7. Success Metrics

### Quantitative Metrics
- **Time to Identify Critical Issue**: Target < 5 seconds (from 15+ seconds)
- **False Positive Rate**: Reduce by 70% through better trend analysis
- **Operator Actions per Hour**: Increase by 50% with workflow optimization
- **Data Freshness Awareness**: 100% of operators aware of stale data

### Qualitative Metrics
- **Operator Satisfaction**: Survey score ≥ 4.5/5
- **Training Time Reduction**: New operators proficient in 1 day (from 3 days)
- **Error Reduction**: Fewer missed critical issues
- **Decision Confidence**: Operators more confident in data interpretation

## 8. Technical Considerations

### Frontend Dependencies
- **Charting**: D3.js for sparklines, Chart.js for detailed charts
- **Table Component**: AG Grid or custom virtual-scrolling solution
- **State Management**: Zustand for simple, fast state updates
- **Real-time**: Socket.io client with reconnection logic

### Backend Requirements
- **Aggregation Service**: Deduplication and trend calculation
- **Caching Layer**: Redis for latest values and history
- **WebSocket Server**: Real-time updates to connected clients
- **Batch Processing**: Periodic trend analysis and scoring

### Performance Targets
- **Initial Load**: < 2 seconds for 1000 games
- **Table Render**: < 100ms for 100 visible rows
- **Real-time Update**: < 50ms from server to UI
- **Filter/Sort**: < 200ms for 1000 items

## Conclusion

The current RTP Monitor table presents significant obstacles to effective operator monitoring. By implementing these recommendations, we can transform it into a high-signal, operator-focused tool that:

1. **Eliminates confusion** by showing only latest values
2. **Provides meaningful context** through enhanced trend visualization
3. **Optimizes workflows** with operator-centric features
4. **Surfaces critical issues** immediately through intelligent prioritization

The proposed improvements follow a phased approach, allowing for incremental delivery of value while maintaining system stability. The result will be a dashboard that operators trust, rely on, and can use to make faster, more informed decisions.

---

*Report Generated: 2026-03-15*
*Analyst: UI/UX Design Specialist*
*Dashboard: https://rtp.viatron.ro*
*Focus: Operator efficiency through data clarity*