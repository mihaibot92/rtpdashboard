# RTP Monitor Dashboard - Technical Analysis & Improvements
## Current Issues Analysis

### 1. Duplicate Games Problem
**Root Cause:** The current API endpoint `/api/overview` returns ALL snapshots from the database without proper deduplication. Each casino reports the same game independently, and games appear multiple times across different buckets (hourly-hot, hourly-cold, daily-hot, daily-cold).

**Example from data:** "INTERNATIONAL LOTTERY" appears 3,729 times in the last hour across 7 different casinos.

### 2. Limited Trend Visualization
**Current Implementation:** Only shows `trend_delta` (current vs previous value) as a single number with up/down/flat indicator.

**Missing:** Historical trend data, multi-point visualization, pattern recognition.

### 3. No History Context
**Issue:** Users can't see how a game's RTP has evolved over time (last 5-10 updates). The table only shows the latest snapshot.

---

## 1. API Endpoint Improvements

### New Endpoint: `/api/top-values`
```javascript
// Current problematic endpoint
GET /api/overview  // Returns ALL raw snapshots

// Proposed new endpoint
GET /api/top-values?limit=50&hours=24&groupBy=canonical_game_key
```

### Query Parameters:
- `limit`: Number of top games to return (default: 50)
- `hours`: Time window to analyze (default: 24)
- `groupBy`: How to group games (`canonical_game_key`, `game_name`, `provider`)
- `casino`: Filter by specific casino
- `minRtp`: Minimum RTP threshold
- `maxRtp`: Maximum RTP threshold

### Response Structure:
```json
{
  "generatedAt": "2026-03-15T19:07:10.812Z",
  "timeWindow": "24h",
  "games": [
    {
      "canonical_game_key": "egt::00000004-0000-5000-9000-000000000021",
      "canonical_game_name": "40 Lucky King",
      "canonical_provider": "EGT",
      "latest": {
        "value": 384.0,
        "observed_at": "2026-03-15T00:16:23.841Z",
        "casino_name": "Betmen",
        "casino_slug": "betmen",
        "bucket_key": "hourly-hot",
        "trend_delta": 54.47
      },
      "stats": {
        "avg_rtp": 152.34,
        "max_rtp": 384.0,
        "min_rtp": 54.91,
        "spread": 329.09,
        "casino_count": 4,
        "update_count": 12
      },
      "history": [
        {
          "value": 384.0,
          "observed_at": "2026-03-15T00:16:23.841Z",
          "casino_name": "Betmen",
          "trend_delta": 54.47
        },
        // Last 9 updates...
      ],
      "casinos": [
        {
          "casino_name": "Betmen",
          "latest_value": 384.0,
          "latest_observed": "2026-03-15T00:16:23.841Z"
        },
        // Other casinos...
      ]
    }
  ],
  "analytics": {
    "total_games": 50,
    "avg_spread": 215.43,
    "extreme_games": 3,
    "rising_trends": 12,
    "falling_trends": 8
  }
}
```

---

## 2. SQL Queries for Proper Data

### Query 1: Latest Value Per Game (Deduplicated)
```sql
-- Get the latest snapshot for each canonical game
WITH latest_per_game AS (
  SELECT 
    canonical_game_key,
    canonical_game_name,
    canonical_provider,
    value,
    observed_at,
    casino_name,
    casino_slug,
    bucket_key,
    trend_delta,
    ROW_NUMBER() OVER (
      PARTITION BY canonical_game_key 
      ORDER BY observed_at DESC, value DESC
    ) as rn
  FROM snapshots
  WHERE observed_at > datetime('now', '-24 hours')
    AND bucket_key IN ('hourly-hot', 'daily-hot')  -- Focus on hot buckets
)
SELECT *
FROM latest_per_game
WHERE rn = 1
ORDER BY value DESC
LIMIT 50;
```

### Query 2: Game History (Last 10 Updates)
```sql
-- Get history for a specific game
SELECT 
  value,
  observed_at,
  casino_name,
  casino_slug,
  bucket_key,
  bucket_name,
  trend_delta,
  LAG(value) OVER (ORDER BY observed_at) as previous_value
FROM snapshots
WHERE canonical_game_key = :game_key
  AND observed_at > datetime('now', '-7 days')
ORDER BY observed_at DESC
LIMIT 10;
```

### Query 3: Game Statistics Across Casinos
```sql
-- Get aggregated stats for a game across all casinos
SELECT 
  canonical_game_key,
  canonical_game_name,
  canonical_provider,
  COUNT(DISTINCT casino_slug) as casino_count,
  COUNT(*) as update_count,
  AVG(value) as avg_rtp,
  MAX(value) as max_rtp,
  MIN(value) as min_rtp,
  MAX(value) - MIN(value) as spread,
  GROUP_CONCAT(DISTINCT casino_name) as casinos
FROM snapshots
WHERE observed_at > datetime('now', '-24 hours')
  AND canonical_game_key IS NOT NULL
GROUP BY canonical_game_key, canonical_game_name, canonical_provider
HAVING update_count > 1
ORDER BY spread DESC, max_rtp DESC
LIMIT 50;
```

### Query 4: Trending Games (Rising/Falling)
```sql
-- Games with significant trend changes
WITH game_trends AS (
  SELECT 
    canonical_game_key,
    canonical_game_name,
    AVG(CASE WHEN trend_delta > 5 THEN 1 ELSE 0 END) as rising_ratio,
    AVG(CASE WHEN trend_delta < -5 THEN 1 ELSE 0 END) as falling_ratio,
    COUNT(*) as samples
  FROM snapshots
  WHERE observed_at > datetime('now', '-6 hours')
    AND ABS(trend_delta) > 1
  GROUP BY canonical_game_key, canonical_game_name
  HAVING samples >= 3
)
SELECT *
FROM game_trends
WHERE rising_ratio > 0.5 OR falling_ratio > 0.5
ORDER BY (rising_ratio - falling_ratio) DESC;
```

---

## 3. Frontend JSON Structure

### Optimized Response for Table
```json
{
  "meta": {
    "generatedAt": "2026-03-15T19:07:10.812Z",
    "timeWindow": "24h",
    "totalGames": 1245,
    "uniqueGames": 342,
    "activeCasinos": 10
  },
  "games": [
    {
      "id": "egt::00000004-0000-5000-9000-000000000021",
      "name": "40 Lucky King",
      "provider": "EGT",
      "latestRtp": 384.0,
      "latestUpdate": "2026-03-15T00:16:23.841Z",
      "latestCasino": "Betmen",
      "trend": {
        "direction": "up",
        "delta": 54.47,
        "strength": "strong",  // based on magnitude
        "history": [384.0, 329.53, 312.8, 298.4, 285.1, 270.9, 256.3, 245.7, 231.2, 220.5]
      },
      "stats": {
        "avg": 152.34,
        "max": 384.0,
        "min": 54.91,
        "spread": 329.09,
        "volatility": "high",
        "casinoCount": 4
      },
      "casinos": [
        {"name": "Betmen", "rtp": 384.0, "updated": "2026-03-15T00:16:23.841Z"},
        {"name": "Luck", "rtp": 141.25, "updated": "2026-03-15T16:45:44.631Z"},
        {"name": "Winboss", "rtp": 126.52, "updated": "2026-03-15T11:00:43.916Z"},
        {"name": "RoyalSlots", "rtp": 55.59, "updated": "2026-03-15T01:13:39.351Z"}
      ]
    }
  ],
  "filters": {
    "availableProviders": ["EGT", "Pragmatic Play", "PlayNGo", "EGTD", "Playson"],
    "availableCasinos": ["Betmen", "Luck", "Winboss", "RoyalSlots", "Princess", "Spin", "Win2"],
    "rtpRanges": {
      "normal": [90, 110],
      "high": [110, 500],
      "extreme": [500, 1000],
      "spike": [1000, Infinity]
    }
  }
}
```

---

## 4. JavaScript Improvements for Table Rendering

### Current Issues in `renderGames()`:
1. No client-side deduplication
2. Simple sorting by value only
3. No caching or virtualization for large datasets
4. Inefficient DOM updates

### Improved Implementation:
```javascript
class RTPTable {
  constructor() {
    this.games = new Map(); // Deduplicate by game key
    this.cache = new Map(); // Cache rendered rows
    this.sortField = 'latestRtp';
    this.sortDirection = 'desc';
    this.filterState = {
      minRtp: 0,
      maxRtp: Infinity,
      provider: null,
      casino: null,
      trend: null
    };
  }

  async loadData() {
    try {
      const response = await fetch('/api/top-values?limit=100&hours=24');
      const data = await response.json();
      
      // Deduplicate and process
      this.processGames(data.games);
      this.render();
      this.updateStats(data.meta);
      
    } catch (error) {
      console.error('Failed to load RTP data:', error);
    }
  }

  processGames(gamesData) {
    this.games.clear();
    
    gamesData.forEach(game => {
      // Use canonical_game_key as unique identifier
      const gameId = game.id || game.canonical_game_key;
      
      if (this.games.has(gameId)) {
        // Merge casino data for same game
        const existing = this.games.get(gameId);
        existing.casinos = [...existing.casinos, ...game.casinos];
        existing.stats.casinoCount = existing.casinos.length;
      } else {
        this.games.set(gameId, game);
      }
    });
  }

  render() {
    const container = document.getElementById('games-table');
    const filteredGames = this.getFilteredGames();
    const sortedGames = this.sortGames(filteredGames);
    
    // Use virtual scrolling for large datasets
    if (sortedGames.length > 50) {
      this.renderVirtual(container, sortedGames);
    } else {
      this.renderFull(container, sortedGames);
    }
    
    this.updatePagination(sortedGames.length);
  }

  getFilteredGames() {
    return Array.from(this.games.values()).filter(game => {
      // RTP range filter
      if (game.latestRtp < this.filterState.minRtp) return false;
      if (game.latestRtp > this.filterState.maxRtp) return false;
      
      // Provider filter
      if (this.filterState.provider && game.provider !== this.filterState.provider) {
        return false;
      }
      
      // Casino filter
      if (this.filterState.casino) {
        const hasCasino = game.casinos.some(c => c.name === this.filterState.casino);
        if (!hasCasino) return false;
      }
      
      // Trend filter
      if (this.filterState.trend) {
        if (this.filterState.trend === 'rising' && game.trend.delta <= 0) return false;
        if (this.filterState.trend === 'falling' && game.trend.delta >= 0) return false;
        if (this.filterState.trend === 'volatile' && game.stats.spread < 100) return false;
      }
      
      return true;
    });
  }

  sortGames(games) {
    return games.sort((a, b) => {
      let aVal, bVal;
      
      switch (this.sortField) {
        case 'name':
          aVal = a.name.toLowerCase();
          bVal = b.name.toLowerCase();
          break;
        case 'provider':
          aVal = a.provider || '';
          bVal = b.provider || '';
          break;
        case 'spread':
          aVal = a.stats.spread;
          bVal = b.stats.spread;
          break;
        case 'casinoCount':
          aVal = a.stats.casinoCount;
          bVal = b.stats.casinoCount;
          break;
        case 'trend':
          aVal = a.trend.delta;
          bVal = b.trend.delta;
          break;
        case 'latestRtp':
        default:
          aVal = a.latestRtp;
          bVal = b.latestRtp;
      }
      
      if (this.sortDirection === 'desc') {
        return bVal - aVal;
      } else {
        return aVal - bVal;
      }
    });
  }

  renderGameRow(game, index) {
    const gameId = game.id || game.canonical_game_key;
    
    // Check cache
    if (this.cache.has(gameId)) {
      const cached = this.cache.get(gameId);
      if (cached.timestamp === game.latestUpdate) {
        return cached.html;
      }
    }
    
    // Build row HTML with enhanced features
    const rowHtml = `
      <tr data-game-id="${gameId}" class="game-row ${index < 3 ? 'top-row' : ''}">
        <td class="game-info">
          <div class="game-name">${game.name}</div>
          <div class="game-meta">
            <span class="provider">${game.provider || 'Unknown'}</span>
            <span class="casino-count">${game.stats.casinoCount} casinos</span>
          </div>
        </td>
        <td class="rtp-value">
          <div class="rtp-main">${game.latestRtp.toFixed(2)}%</div>
          <div class="rtp-range">
            <span class="min">${game.stats.min.toFixed(1)}%</span>
            <span class="separator">→</span>
            <span class="max">${game.stats.max.toFixed(1)}%</span>
          </div>
        </td>
        <td class="trend-cell">
          ${this.renderTrendIndicator(game.trend)}
          <div class="trend-history" data-game-id="${gameId}">
            <!-- Mini sparkline will be rendered here -->
          </div>
        </td>
        <td class="casinos-cell">
          <div class="casino-tags">
            ${game.casinos.slice(0, 3).map(casino => 
              `<span class="casino-tag" title="${casino.name}: ${casino.rtp.toFixed(1)}%">${casino.name}</span>`
            ).join('')}
            ${game.casinos.length > 3 ? 
              `<span class="more-casinos">+${game.casinos.length - 3} more</span>` : ''}
          </div>
        </td>
        <td class="actions-cell">
          <button class="btn-history" data-game-id="${gameId}" title="View history">
            📊
          </button>
          <button class="btn-alert" data-game-id="${gameId}" title="Set alert">
            🔔
          </button>
        </td>
      </tr>
    `;
    
    // Cache the result
    this.cache.set(gameId, {
      html: rowHtml,
      timestamp: game.latestUpdate
    });
    
    return rowHtml;
  }

  renderTrendIndicator(trend) {
    const direction = trend.direction || (trend.delta > 0 ? 'up' : trend.delta < 0 ? 'down' : 'flat');
    const strength = Math.abs(trend.delta) > 20 ? 'strong' : Math.abs(trend.delta) > 5 ? 'moderate' : 'weak';
    
    return `
      <div class="trend-indicator trend-${direction} trend-${strength}">
        <span class="trend-arrow">${direction === 'up' ? '↑' : direction === 'down' ? '↓' : '→'}</span>
        <span class="trend-value">${Math.abs(trend.delta).toFixed(1)}%</span>
        <span class="trend-label">${direction}</span>
      </div>
    `;
  }
}
```

### Performance Optimizations:
1. **Virtual Scrolling:** Only render visible rows for large datasets
2. **Caching:** Cache rendered rows to avoid re-rendering unchanged games
3. **Debounced Filtering:** Delay filter execution during rapid input
4. **Web Workers:** Process sorting/filtering in background thread for large datasets

---

## 5. Trend History Visualization Ideas

### Option 1: Mini Sparkline Charts
```javascript
function renderSparkline(container, historyData) {
  const width = 100;
  const height = 30;
  const padding = 2;
  
  const values = historyData.map(h => h.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  
  // Create SVG element
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('width', width);
  svg.setAttribute('height', height);
  svg.setAttribute('class', 'sparkline');
  
  // Create path for the line
  const points = values.map((value, index) => {
    const x = padding + (index * (width - 2 * padding) / (values.length - 1));
    const y = height - padding - ((value - min) / range) * (height - 2 * padding);
    return `${x},${y}`;
  }).join(' ');
  
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
  path.setAttribute('points', points);
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', values[0] < values[values.length - 1] ? '#10b981' : '#ef4444');
  path.setAttribute('stroke-width', '1.5');
  
  svg.appendChild(path);
  container.appendChild(svg);
}
```

### Option 2: Color-coded History Dots
```javascript
function renderHistoryDots(container, historyData) {
  const dotsContainer = document.createElement('div');
  dotsContainer.className = 'history-dots';
  
  historyData.slice(0, 10).forEach((point, index) => {
    const dot = document.createElement('div');
    dot.className = 'history-dot';
    dot.title = `${point.value.toFixed(1)}% at ${new Date(point.observed_at).toLocaleTimeString()}`;
    
    // Color based on value
    let colorClass = 'normal';
    if (point.value >= 500) colorClass = 'spike';
    else if (point.value >= 200) colorClass = 'high';
    else if (point.value >= 100) colorClass = 'medium';
    else if (point.value < 90) colorClass = 'low';
    
    dot.classList.add(colorClass);
    
    // Size based on recency (larger = more recent)
    const size = 4 + (index * 0.5);
    dot.style.width = `${size}px`;
    dot.style.height = `${size}px`;
    
    dotsContainer.appendChild(dot);
  });
  
  container.appendChild(dotsContainer);
}
```

### Option 3: Interactive Trend Tooltip
```javascript
function setupTrendTooltips() {
  document.querySelectorAll('.trend-cell').forEach(cell => {
    const gameId = cell.closest('[data-game-id]').dataset.gameId;
    
    cell.addEventListener('mouseenter', async (e) => {
      // Load detailed history on hover
      const history = await loadGameHistory(gameId);
      showTrendTooltip(e.target, history);
    });
    
    cell.addEventListener('mouseleave', () => {
      hideTrendTooltip();
    });
  });
}

async function loadGameHistory(gameId) {
  const response = await fetch(`/api/game-history/${gameId}?limit=10`);
  return await response.json();
}

function showTrendTooltip(element, history) {
  const tooltip = document.createElement('div');
  tooltip.className = 'trend-tooltip';
  
  const html = `
    <div class="tooltip-header">
      <h4>Last 10 Updates</h4>
      <div class="stats">
        <span>Avg: ${calculateAverage(history).toFixed(1)}%</span>
        <span>Change: ${calculateTotalChange(history).toFixed(1)}%</span>
      </div>
    </div>
    <div class="tooltip-history">
      ${history.map(point => `
        <div class="history-point">
          <span class="time">${new Date(point.observed_at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
          <span class="value ${getRtpClass(point.value)}">${point.value.toFixed(1)}%</span>
          <span class="casino">${point.casino_name}</span>
        </div>
      `).join('')}
    </div>
  `;
  
  tooltip.innerHTML = html;
  document.body.appendChild(tooltip);
  
  // Position tooltip
  const rect = element.getBoundingClientRect();
  tooltip.style.left = `${rect.right + 10}px`;
  tooltip.style.top = `${rect.top}px`;
}
```

### Option 4: Animated Trend Visualization
```javascript
class TrendAnimation {
  constructor(container, historyData) {
    this.container = container;
    this.history = historyData;
    this.currentIndex = 0;
    this.animationSpeed = 300; // ms per point
  }
  
  start() {
    this.clear();
    this.renderCanvas();
    this.animate();
  }
  
  renderCanvas() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 120;
    this.canvas.height = 40;
    this.canvas.className = 'trend-canvas';
    this.container.appendChild(this.canvas);
    
    this.ctx = this.canvas.getContext('2d');
  }
  
  animate() {
    if (this.currentIndex >= this.history.length) {
      this.currentIndex = 0;
      setTimeout(() => this.animate(), 1000);
      return;
    }
    
    this.drawUpTo(this.currentIndex);
    this.currentIndex++;
    
    setTimeout(() => this.animate(), this.animationSpeed);
  }
  
  drawUpTo(index) {
    const ctx = this.ctx;
    const width = this.canvas.width;
    const height = this.canvas.height;
    const padding = 5;
    
    // Clear canvas
    ctx.clearRect(0, 0, width, height);
    
    // Draw grid
    ctx.strokeStyle = '#374151';
    ctx.lineWidth = 0.5;
    
    // Horizontal lines
    for (let i = 0; i <= 4; i++) {
      const y = padding + (i * (height - 2 * padding) / 4);
      ctx.beginPath();
      ctx.moveTo(padding, y);
      ctx.lineTo(width - padding, y);
      ctx.stroke();
    }
    
    // Draw trend line up to current index
    const points = this.history.slice(0, index + 1);
    const values = points.map(p => p.value);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const range = max - min || 1;
    
    ctx.strokeStyle = values[0] < values[values.length - 1] ? '#10b981' : '#ef4444';
    ctx.lineWidth = 2;
    ctx.beginPath();
    
    points.forEach((point, i) => {
      const x = padding + (i * (width - 2 * padding) / (this.history.length - 1));
      const y = height - padding - ((point.value - min) / range) * (height - 2 * padding);
      
      if (i === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    });
    
    ctx.stroke();
    
    // Draw current point
    if (points.length > 0) {
      const lastPoint = points[points.length - 1];
      const x = padding + ((points.length - 1) * (width - 2 * padding) / (this.history.length - 1));
      const y = height - padding - ((lastPoint.value - min) / range) * (height - 2 * padding);
      
      ctx.fillStyle = ctx.strokeStyle;
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  
  clear() {
    if (this.canvas && this.canvas.parentNode) {
      this.canvas.parentNode.removeChild(this.canvas);
    }
  }
}
```

### Option 5: Combined Visualization Component
```javascript
class TrendVisualization extends HTMLElement {
  constructor() {
    super();
    this.history = [];
    this.mode = 'sparkline'; // 'sparkline', 'dots', 'bars', 'animated'
  }
  
  static get observedAttributes() {
    return ['data-history', 'data-mode'];
  }
  
  connectedCallback() {
    this.render();
  }
  
  attributeChangedCallback(name, oldValue, newValue) {
    if (name === 'data-history') {
      try {
        this.history = JSON.parse(newValue);
      } catch (e) {
        this.history = [];
      }
      this.render();
    }
    
    if (name === 'data-mode') {
      this.mode = newValue;
      this.render();
    }
  }
  
  render() {
    this.innerHTML = '';
    
    if (!this.history || this.history.length === 0) {
      this.innerHTML = '<div class="no-data">No history</div>';
      return;
    }
    
    switch (this.mode) {
      case 'sparkline':
        this.renderSparkline();
        break;
      case 'dots':
        this.renderDots();
        break;
      case 'bars':
        this.renderBars();
        break;
      case 'animated':
        this.renderAnimated();
        break;
      default:
        this.renderSparkline();
    }
  }
  
  renderSparkline() {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', '100');
    svg.setAttribute('height', '30');
    
    // ... sparkline implementation
    this.appendChild(svg);
  }
  
  renderDots() {
    const container = document.createElement('div');
    container.className = 'trend-dots';
    
    this.history.forEach((point, i) => {
      const dot = document.createElement('div');
      dot.className = `dot ${this.getValueClass(point.value)}`;
      dot.title = `${point.value.toFixed(1)}%`;
      container.appendChild(dot);
    });
    
    this.appendChild(container);
  }
  
  getValueClass(value) {
    if (value >= 500) return 'spike';
    if (value >= 200) return 'high';
    if (value >= 100) return 'medium';
    if (value < 90) return 'low';
    return 'normal';
  }
}

// Register custom element
customElements.define('trend-visualization', TrendVisualization);

// Usage in table:
// <trend-visualization data-history='[{"value":100,"observed_at":"..."}]' data-mode="sparkline"></trend-visualization>
```

---

## Implementation Roadmap

### Phase 1: Backend Improvements (Week 1)
1. Create new `/api/top-values` endpoint with deduplication
2. Add `/api/game-history/:gameId` endpoint for trend data
3. Implement database indexes for performance
4. Add caching layer (Redis) for frequent queries

### Phase 2: Frontend Refactor (Week 2)
1. Replace current table rendering with new `RTPTable` class
2. Implement virtual scrolling for large datasets
3. Add advanced filtering and sorting
4. Implement trend visualization components

### Phase 3: Enhanced Features (Week 3)
1. Add real-time updates via WebSocket
2. Implement alert system for RTP spikes
3. Add export functionality (CSV/JSON)
4. Create detailed game profile pages

### Phase 4: Performance & UX (Week 4)
1. Implement service worker for offline caching
2. Add progressive web app features
3. Optimize database queries with materialized views
4. Add comprehensive error handling and loading states

---

## Database Schema Improvements

### Add Materialized View for Performance
```sql
CREATE MATERIALIZED VIEW mv_game_stats AS
SELECT 
  canonical_game_key,
  canonical_game_name,
  canonical_provider,
  COUNT(DISTINCT casino_slug) as casino_count,
  COUNT(*) as total_updates,
  AVG(value) as avg_rtp,
  MAX(value) as max_rtp,
  MIN(value) as min_rtp,
  MAX(value) - MIN(value) as spread,
  MAX(observed_at) as last_updated
FROM snapshots
WHERE observed_at > NOW() - INTERVAL '24 hours'
GROUP BY canonical_game_key, canonical_game_name, canonical_provider;

-- Refresh periodically
REFRESH MATERIALIZED VIEW CONCURRENTLY mv_game_stats;
```

### Add Indexes for Faster Queries
```sql
-- Existing indexes
CREATE INDEX idx_snapshots_lookup ON snapshots(runtime_key, observed_at DESC);
CREATE INDEX idx_snapshots_canonical ON snapshots(canonical_game_key, observed_at DESC);

-- New recommended indexes
CREATE INDEX idx_snapshots_observed_value ON snapshots(observed_at DESC, value DESC);
CREATE INDEX idx_snapshots_game_casino ON snapshots(canonical_game_key, casino_slug, observed_at DESC);
CREATE INDEX idx_snapshots_bucket ON snapshots(bucket_key, observed_at DESC) WHERE bucket_key IN ('hourly-hot', 'daily-hot');
```

---

## Monitoring & Alerting

### Suggested Alert Rules:
1. **RTP Spike Alert:** Game RTP increases by >100% in 1 hour
2. **Multi-Casino Alert:** Same game spikes in 3+ casinos simultaneously
3. **Provider Alert:** All games from a provider show abnormal patterns
4. **Volume Alert:** Unusually high number of updates for a game

### Alert JSON Structure:
```json
{
  "type": "rtp_spike",
  "game": {
    "id": "egt::00000004-0000-5000-9000-000000000021",
    "name": "40 Lucky King",
    "provider": "EGT"
  },
  "details": {
    "previous_value": 120.5,
    "current_value": 384.0,
    "change_percent": 218.7,
    "timeframe": "1h",
    "casinos_affected": ["Betmen", "Luck"],
    "first_detected": "2026-03-15T00:16:23.841Z"
  },
  "severity": "high",
  "recommendation": "Investigate potential jackpot trigger or system issue"
}
```

---

## Conclusion

The proposed improvements address all current issues:

1. **✅ Duplicate Games:** Solved by server-side deduplication and grouping
2. **✅ Trend Visualization:** Multiple visualization options provided
3. **✅ History Context:** 10-point history with interactive tooltips
4. **✅ Performance:** Virtual scrolling, caching, and optimized queries
5. **✅ User Experience:** Enhanced filtering, sorting, and alerting

The implementation is modular and can be deployed in phases, with each phase delivering immediate value to users while building toward a comprehensive RTP monitoring solution.