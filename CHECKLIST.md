# RTP Monitor MVP - Implementation Checklist

## Phase 1: Foundation (0-3 hours)
### Database Setup
- [ ] Install PostgreSQL and Redis
- [ ] Create database schema (games, rtp_readings, alerts, source_families)
- [ ] Set up connection pooling
- [ ] Create indexes for performance

### Basic Collector
- [ ] Create rate limiter with token bucket algorithm
- [ ] Implement 1-2 minute jitter between requests
- [ ] Build source family structure
- [ ] Create data validation (0-2000% RTP range)

## Phase 2: Core Logic (3-5 hours)
### Alert Detection
- [ ] Implement threshold detection (≥500%, ≥1000%)
- [ ] Build trend analysis for 3 consecutive ≥10% increases
- [ ] Create alert cooldown system (1 hour per game per type)
- [ ] Set up alert prioritization

### Data Processing
- [ ] Implement deduplication (hash-based, ±5s window)
- [ ] Create stale data detection (>15 minutes)
- [ ] Build confidence scoring system
- [ ] Set up batch processing for efficiency

## Phase 3: Resilience (5-6.5 hours)
### Error Handling
- [ ] Implement circuit breaker (5 failures → 1 minute cooldown)
- [ ] Create exponential backoff retry (max 3 attempts)
- [ ] Build fallback logic between source families
- [ ] Set up health checks for all components

### Monitoring
- [ ] Create metrics collection (prometheus/grafana optional)
- [ ] Implement logging with structured JSON
- [ ] Set up alerting for system health
- [ ] Create synthetic tests for end-to-end validation

## Phase 4: Dashboard (6.5-8 hours)
### Web Interface
- [ ] Set up Express server
- [ ] Create React frontend with Chart.js
- [ ] Build real-time updates via WebSocket/SSE
- [ ] Implement alert filtering and search

### API Endpoints
- [ ] GET /api/rtp/current - Latest readings
- [ ] GET /api/alerts - Alert history
- [ ] GET /api/sources - Source status
- [ ] GET /api/health - System health

## Phase 5: Polish & Test (8-9 hours)
### Testing
- [ ] Unit tests for alert logic
- [ ] Integration tests for data flow
- [ ] Load testing with simulated sources
- [ ] End-to-end smoke tests

### Deployment
- [ ] Dockerize all components
- [ ] Create docker-compose.yml
- [ ] Set up environment variables
- [ ] Create deployment documentation

## Quick Start Commands
```bash
# 1. Start infrastructure
docker-compose up -d postgres redis

# 2. Initialize database
npm run db:migrate

# 3. Start collector
npm run collector

# 4. Start alert engine
npm run alerts

# 5. Start dashboard
npm run dashboard
```

## Critical Path Items
1. **Database schema** - Must be done first
2. **Rate limiting** - Prevents source blocking
3. **Alert detection** - Core business logic
4. **Basic dashboard** - Demo requirement

## Time Allocation
- **Now - 03:00:** Database + collector foundation
- **03:00 - 05:00:** Alert logic + processing
- **05:00 - 06:30:** Resilience + error handling
- **06:30 - 08:00:** Dashboard + API
- **08:00 - 09:00:** Testing + deployment

## Success Verification
Before demo at 07:00:
- [ ] System collects data from 3+ sources
- [ ] Alerts trigger correctly for test scenarios
- [ ] Dashboard shows real-time data
- [ ] All components are running and healthy
- [ ] Can demonstrate alert cooldowns working
- [ ] Can show source family fallback in action

---

**Status:** READY  
**Estimated Completion:** 09:00 total (07:00 deadline + 2h buffer)