# RTP Monitoring Platform MVP - Implementation Brief

## Overview
**Deadline:** 07:00 local time tomorrow morning  
**Goal:** MVP monitoring platform for casino game RTP (Return to Player) with alerting system

## Architecture

### System Components
```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Data Sources  │───▶│   Collector     │───▶│   Processor     │
│   (APIs/Scrapers)│    │   (Rate-limited)│    │   (Dedupe/Validate)│
└─────────────────┘    └─────────────────┘    └────────┬────────┘
                                                       │
┌─────────────────┐    ┌─────────────────┐    ┌───────▼────────┐
│   Alert Engine  │◀───│   Analyzer      │◀───│   Data Store   │
│   (Thresholds/  │    │   (Trends/Rules)│    │   (PostgreSQL) │
│    Cooldowns)   │    └─────────────────┘    └────────────────┘
└────────┬────────┘
         │
┌────────▼────────┐    ┌─────────────────┐
│   Notification  │───▶│   Dashboard     │
│   Service       │    │   (Web UI)      │
└─────────────────┘    └─────────────────┘
```

### Technology Stack
- **Backend:** Node.js + Express
- **Database:** PostgreSQL (timeseries-friendly)
- **Queue:** Bull (Redis-based) for job processing
- **Frontend:** React + Chart.js
- **Deployment:** Docker + Docker Compose

## Data Model

### Core Tables
```sql
-- Games table
CREATE TABLE games (
    id SERIAL PRIMARY KEY,
    casino_id VARCHAR(50) NOT NULL,
    game_id VARCHAR(100) NOT NULL,
    game_name VARCHAR(200),
    source_family VARCHAR(50),
    created_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(casino_id, game_id)
);

-- RTP readings table
CREATE TABLE rtp_readings (
    id SERIAL PRIMARY KEY,
    game_id INTEGER REFERENCES games(id),
    rtp_percentage DECIMAL(5,2) NOT NULL,
    reading_time TIMESTAMP NOT NULL,
    source_url TEXT,
    confidence_score DECIMAL(3,2) DEFAULT 1.0,
    created_at TIMESTAMP DEFAULT NOW()
);

-- Alerts table
CREATE TABLE alerts (
    id SERIAL PRIMARY KEY,
    game_id INTEGER REFERENCES games(id),
    alert_type VARCHAR(50) NOT NULL, -- 'threshold_500', 'threshold_1000', 'trend_3x10'
    alert_value DECIMAL(5,2),
    triggered_at TIMESTAMP NOT NULL,
    resolved_at TIMESTAMP,
    cooldown_until TIMESTAMP,
    metadata JSONB
);

-- Source families table
CREATE TABLE source_families (
    id SERIAL PRIMARY KEY,
    family_name VARCHAR(50) UNIQUE NOT NULL,
    priority INTEGER DEFAULT 1,
    is_active BOOLEAN DEFAULT true
);
```

## Guardrails & Resilience

### Rate Limiting
- **Per source:** Max 1 request every 30 seconds
- **Global:** Max 10 concurrent requests across all sources
- **Jitter:** 1-2 minute random delay between requests to same source
- **Implementation:** Token bucket algorithm with Redis

### Retry Logic
```javascript
const retryConfig = {
    maxAttempts: 3,
    backoff: 'exponential',
    baseDelay: 1000, // 1 second
    maxDelay: 30000, // 30 seconds
    retryableErrors: ['ETIMEDOUT', 'ECONNRESET', '429', '5xx']
};
```

### Circuit Breaker
```javascript
const circuitBreaker = {
    failureThreshold: 5, // 5 failures
    resetTimeout: 60000, // 1 minute
    halfOpenMaxRequests: 3
};
```

### Data Quality
1. **Stale Data Detection:** Mark readings older than 15 minutes as stale
2. **Deduplication:** Hash-based dedupe on (casino_id, game_id, rtp, timestamp±5s)
3. **Validation:** RTP must be between 0-2000% (0-2000.00)
4. **Confidence Scoring:** Based on source reliability and data freshness

### Alert Cooldowns
- **Per game per alert type:** 1 hour cooldown after alert
- **Global rate limit:** Max 10 alerts per minute across system
- **Escalation:** Repeated alerts within 24h trigger higher priority

## Alert Logic

### Threshold Alerts
1. **RTP ≥ 500%** (5x expected return)
   - Trigger: Immediate when reading exceeds threshold
   - Severity: MEDIUM
   - Cooldown: 1 hour per game

2. **RTP ≥ 1000%** (10x expected return)
   - Trigger: Immediate when reading exceeds threshold
   - Severity: HIGH
   - Cooldown: 30 minutes per game

### Trend Alerts
3. **3 Consecutive Increases ≥10%**
   - Condition: Same casino+game, 3 consecutive readings each ≥10% increase
   - Example: 95% → 105% → 116% → 128%
   - Calculation: Must be exact sequence, no decreases allowed
   - Cooldown: 2 hours per game
   - Severity: MEDIUM

### Alert Prioritization
```javascript
const alertPriority = {
    'threshold_1000': 1, // Highest
    'threshold_500': 2,
    'trend_3x10': 3
};
```

## Source Family Strategy

### Family Definition
Group sources by:
1. **Data Origin** (same API provider, same scraping target)
2. **Update Frequency** (real-time, hourly, daily)
3. **Reliability Tier** (trusted, experimental, backup)

### Implementation
```javascript
const sourceFamilies = {
    'primary_api': {
        priority: 1,
        rateLimit: '1req/30s',
        retry: true,
        fallbackTo: ['secondary_api', 'scraping']
    },
    'secondary_api': {
        priority: 2,
        rateLimit: '1req/60s',
        retry: true
    },
    'scraping': {
        priority: 3,
        rateLimit: '1req/120s',
        jitter: '1-2min',
        circuitBreaker: true
    }
};
```

### Fallback Logic
1. Try primary family sources first
2. If unavailable (circuit open), try next priority family
3. Maintain source rotation within families
4. Log source performance for reliability scoring

## Acceptance Criteria for Demo

### Must Have (MVP)
1. **Data Collection**
   - [ ] Collect RTP from at least 3 different sources
   - [ ] Implement rate limiting with jitter (1-2 min)
   - [ ] Handle stale data (mark >15min old)
   - [ ] Deduplicate identical readings

2. **Alert System**
   - [ ] Trigger alerts for RTP ≥500%
   - [ ] Trigger alerts for RTP ≥1000%
   - [ ] Detect 3 consecutive ≥10% increases
   - [ ] Implement 1-hour cooldowns per game per alert type

3. **Resilience**
   - [ ] Circuit breaker for failing sources
   - [ ] Exponential backoff retries (max 3 attempts)
   - [ ] Graceful degradation when sources fail

4. **Dashboard**
   - [ ] Real-time display of current RTP readings
   - [ ] Alert history with filtering
   - [ ] Source status monitoring
   - [ ] Basic charts for RTP trends

### Should Have
5. **Advanced Features**
   - [ ] Source reliability scoring
   - [ ] Alert escalation for repeated triggers
   - [ ] Email/Slack notifications
   - [ ] Data export (CSV/JSON)

### Nice to Have
6. **Enhancements**
   - [ ] Machine learning anomaly detection
   - [ ] Predictive alerts based on trends
   - [ ] Multi-tenant support
   - [ ] API for external integrations

## Implementation Timeline

### Phase 1: Foundation (3 hours)
- [ ] Database schema setup
- [ ] Basic collector with rate limiting
- [ ] Simple data validation

### Phase 2: Core Logic (2 hours)
- [ ] Alert threshold detection
- [ ] Trend analysis (3x10% increases)
- [ ] Cooldown implementation

### Phase 3: Resilience (1.5 hours)
- [ ] Circuit breaker
- [ ] Retry logic with backoff
- [ ] Source family strategy

### Phase 4: Dashboard (1.5 hours)
- [ ] Basic web UI
- [ ] Real-time updates
- [ ] Alert display

### Phase 5: Polish & Test (1 hour)
- [ ] Integration testing
- [ ] Performance optimization
- [ ] Documentation

## Risk Mitigation

### Technical Risks
1. **Source instability:** Circuit breaker + fallback families
2. **False positives:** Confidence scoring + cooldowns
3. **Performance:** Redis caching + query optimization
4. **Data loss:** PostgreSQL WAL + periodic backups

### Operational Risks
1. **Alert fatigue:** Smart cooldowns + prioritization
2. **Monitoring blind spots:** Health checks + synthetic tests
3. **Scalability:** Queue-based processing + horizontal scaling

## Success Metrics

### Quantitative
- **Uptime:** >99.5% for alerting system
- **Latency:** <5 seconds from reading to alert
- **Accuracy:** <1% false positive rate
- **Coverage:** Monitor >100 games across >10 casinos

### Qualitative
- **Actionable alerts:** Clear, contextual notifications
- **Operational simplicity:** Easy to add new sources
- **Maintainability:** Clean code + comprehensive tests
- **User experience:** Intuitive dashboard + useful insights

## Next Steps

1. **Immediate:** Set up PostgreSQL + Redis containers
2. **Priority 1:** Implement base collector with rate limiting
3. **Priority 2:** Build alert detection engine
4. **Priority 3:** Create basic dashboard
5. **Final:** End-to-end testing + deployment

---

*Last Updated: 2026-03-12 22:50 UTC*  
*Status: READY FOR IMPLEMENTATION*