# RTP Monitor - Security & Reliability Audit

**Date:** 2026-03-13  
**Auditor:** Security Subagent  
**Project:** RTP Monitor MVP  
**Version:** 0.1.0

## Executive Summary

The RTP Monitor is a well-architected monitoring system with solid guardrails (circuit breakers, deduplication, retry logic) but has several security and reliability concerns that should be addressed before production deployment. The system handles sensitive casino RTP data and connects to external APIs/Socket.IO endpoints, making input validation, persistence safety, and alert spam prevention critical.

## Critical Findings (P0)

### 1. **SQL Injection Risk in Database Layer**
**File:** `src/storage/database.js`  
**Risk:** High  
**Issue:** Uses `better-sqlite3` with prepared statements correctly, but raw JSON strings are stored without validation. While SQL injection is mitigated by prepared statements, JSON injection could lead to parsing errors or unexpected behavior.

**Recommendation:**
- Add JSON schema validation for `meta_json` and `raw_json` fields
- Implement maximum length limits for JSON strings
- Consider using SQLite's JSON1 extension for structured storage

### 2. **Unbounded Memory Usage in Stream Processing**
**File:** `src/monitor/engine.js` → `processItems()`  
**Risk:** Medium-High  
**Issue:** The `processItems` function processes arrays of items without size limits. A malicious or buggy source could send thousands of items, causing memory exhaustion.

**Recommendation:**
```javascript
// Add limit check
const MAX_ITEMS_PER_BATCH = 1000;
if (items.length > MAX_ITEMS_PER_BATCH) {
  console.warn(`Source ${source.sourceKey} sent ${items.length} items, truncating to ${MAX_ITEMS_PER_BATCH}`);
  items = items.slice(0, MAX_ITEMS_PER_BATCH);
}
```

### 3. **WebSocket/Socket.IO Denial of Service**
**File:** `src/monitor/sources/socket-live-rtp-source.js`  
**Risk:** Medium  
**Issue:** No rate limiting on reconnection attempts. A failing socket could rapidly reconnect, consuming resources.

**Recommendation:**
- Implement exponential backoff with maximum delay (e.g., 5 minutes)
- Add maximum reconnection attempts before marking source as failed
- Consider implementing a "cool-off" period for persistently failing sources

## High Priority Findings (P1)

### 4. **Input Validation Gaps**
**Files:** All source normalizers (`socket-live-rtp-source.js`, `skywind-jackpot-source.js`)  
**Risk:** Medium  
**Issue:** While basic validation exists (checking `Number.isFinite(value)`), there's no comprehensive validation for:
- Value ranges (RTP percentages should be reasonable, e.g., 0-5000%)
- String length limits for game names, casino names
- Malformed UTF-8 sequences
- Deeply nested objects in raw JSON

**Recommendation:**
```javascript
// Add validation function
function validateRtpItem(item) {
  if (typeof item.value !== 'number' || !Number.isFinite(item.value)) return false;
  if (item.value < 0 || item.value > 5000) return false; // Reasonable upper bound
  if (typeof item.gameName !== 'string' || item.gameName.length > 200) return false;
  if (typeof item.casinoName !== 'string' || item.casinoName.length > 100) return false;
  return true;
}
```

### 5. **Alert Spam/Duplication Risks**
**File:** `src/monitor/alerts.js`  
**Risk:** Medium  
**Issue:** Alert deduplication uses a 6-hour window, but:
- No rate limiting per game/source
- No consideration for alert fatigue
- No exponential backoff for repeated alerts
- Telegram failures don't trigger retry logic

**Recommendation:**
- Implement alert cooldown periods that increase with frequency
- Add maximum alerts per hour per game/source
- Implement Telegram send retry with backoff
- Consider grouping similar alerts (e.g., "3 games exceeded 500% threshold")

### 6. **Environment Configuration Safety**
**File:** `src/lib/config.js`  
**Risk:** Medium  
**Issue:** No validation for environment variables:
- `PORT` could be set to privileged ports (<1024) without proper permissions
- `DB_PATH` could point to sensitive system locations
- No default rate limits or safety bounds

**Recommendation:**
```javascript
// Add validation
if (config.port < 1024 || config.port > 65535) {
  throw new Error(`Invalid PORT ${config.port}: must be between 1024-65535`);
}
if (config.dbPath.includes('..') || config.dbPath.startsWith('/etc') || config.dbPath.startsWith('/root')) {
  throw new Error(`DB_PATH ${config.dbPath} appears to be a sensitive system location`);
}
```

### 7. **Frontend XSS Vulnerability**
**File:** `src/web/index.html`  
**Risk:** Medium  
**Issue:** While `escapeHtml()` function is used, it's manually implemented and may not cover all edge cases. Also, the frontend trusts all API responses without validation.

**Recommendation:**
- Use a well-tested escaping library like `he` or DOM textContent/textNode
- Implement Content Security Policy headers in Express
- Add response validation in frontend JavaScript
- Consider using template literals with proper escaping

## Medium Priority Findings (P2)

### 8. **Source Isolation Failure**
**File:** `src/monitor/engine.js`  
**Risk:** Medium  
**Issue:** A single source failure (uncaught exception) could stop the entire monitoring cycle for polling sources.

**Recommendation:**
```javascript
// Wrap each source collection in try-catch
for (const source of this.pollingSources) {
  try {
    await this.collectSource(source);
  } catch (error) {
    console.error(`Unhandled error collecting ${source.sourceKey}:`, error);
    // Mark source as failed but continue with others
    this.ctx.db.markSourceFailure(source.sourceKey, `Unhandled error: ${error.message}`, 
      (state?.consecutive_failures || 0) + 1, null, { mode: 'poll', fatal: true });
  }
}
```

### 9. **Persistence Safety - Database Corruption**
**Risk:** Low-Medium  
**Issue:** SQLite WAL mode is enabled, but:
- No backup/export mechanism
- No database integrity checks
- No transaction rollback on partial failures
- Database could grow unbounded

**Recommendation:**
- Implement periodic database backups (e.g., daily)
- Add `PRAGMA integrity_check` on startup
- Use transactions for batch inserts
- Implement data retention policy (auto-delete old records)

### 10. **Runtime Resilience - Unhandled Promise Rejections**
**Risk:** Low-Medium  
**Issue:** No global error handler for unhandled promise rejections.

**Recommendation:**
```javascript
// In src/index.js
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
  // Optionally restart or exit based on severity
});

process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
  // Graceful shutdown
  shutdown();
});
```

### 11. **Operator Footguns - Configuration Risks**
**Issues:**
1. **`POLL_INTERVAL_MS=0`** with jitter becomes the only interval - confusing
2. No warning when mixing mock and live sources with same casino slugs
3. No validation that source keys are unique
4. Telegram enabled without token validation

**Recommendation:**
- Add startup validation warnings
- Document dangerous configurations
- Add `--dry-run` mode for configuration testing
- Validate Telegram token format (bot token regex)

## Low Priority Findings (P3)

### 12. **Logging & Monitoring Gaps**
**Issue:** Limited operational visibility:
- No structured logging (JSON logs)
- No metrics collection (Prometheus/OpenTelemetry)
- No health check endpoint beyond basic "ok"
- No performance metrics

**Recommendation:**
- Add structured logging with log levels
- Implement metrics: collection latency, success rates, alert counts
- Enhance health endpoint with dependency checks
- Add request logging middleware

### 13. **Dependency Security**
**Issue:** Dependencies not pinned to exact versions, potential supply chain risk.

**Recommendation:**
- Use `npm ci` with package-lock.json in production
- Consider adding `npm audit` to CI/CD
- Review dependencies: `socket.io-client` has had vulnerabilities

### 14. **Data Validation in API Endpoints**
**File:** `src/server.js`  
**Issue:** API endpoints accept arbitrary query parameters without validation.

**Recommendation:**
```javascript
// Validate trends hours parameter
app.get('/api/trends', (req, res) => {
  let hours = Number(req.query.hours || 24);
  hours = Math.max(1, Math.min(hours, 720)); // 1 hour to 30 days
  res.json({ items: ctx.db.getTrends(hours) });
});
```

## Positive Security Practices Observed

1. **Circuit Breaker Pattern** - Implemented with 5 failures → 10 minute cooldown
2. **Retry with Backoff** - 3 attempts with increasing delays
3. **Deduplication** - Unique constraint on `(dedup_key, observed_at)`
4. **Jitter** - Random delays prevent thundering herd
5. **Prepared Statements** - SQL injection protection via `better-sqlite3`
6. **Stream Timeouts** - 90-second watchdog for stale streams
7. **Graceful Shutdown** - SIGINT/SIGTERM handlers

## Immediate Action Plan

### Week 1 (Critical)
1. **P0-1:** Add input validation with reasonable bounds
2. **P0-2:** Implement batch size limits in `processItems()`
3. **P0-3:** Add reconnection rate limiting for Socket.IO

### Week 2 (High Priority)
4. **P1-4:** Enhance alert spam protection
5. **P1-5:** Add environment variable validation
6. **P1-6:** Implement CSP headers and improve XSS protection

### Week 3 (Medium Priority)
7. **P2-7:** Add source isolation try-catch
8. **P2-8:** Implement database backup strategy
9. **P2-9:** Add global error handlers

### Ongoing
10. **Documentation:** Update README with security considerations
11. **Monitoring:** Add structured logging and metrics
12. **Testing:** Create security test suite

## Assumptions & Notes

1. **Normalization Work Complete:** Audit assumes the normalization changes referenced in the task are complete. The current code shows good normalization in source files.
2. **Internal Use Only:** System appears designed for internal monitoring, reducing some attack surface.
3. **Trusted Networks:** No authentication/authorization suggests deployment in trusted environments.
4. **Data Sensitivity:** RTP data is business-sensitive but not typically PII, reducing compliance requirements.

## Conclusion

The RTP Monitor has a solid architectural foundation with appropriate guardrails for a monitoring system. The most urgent issues relate to input validation, resource exhaustion, and alert spam prevention. Addressing these concerns will significantly improve the system's security and reliability posture for production use.

**Overall Security Rating:** **Amber** - Requires improvements before production deployment