# RTP Monitor - Security Action Plan (Prioritized)

## 🚨 Immediate (Week 1)

### 1. Input Validation & Sanitization
**Files:** `src/monitor/sources/*-source.js`, `src/storage/database.js`
- Add value range validation (0-5000% reasonable bounds)
- Implement string length limits (game names ≤200 chars, casino names ≤100 chars)
- Add JSON schema validation for `raw_json` and `meta_json`
- Reject malformed UTF-8 sequences

**Code to add:**
```javascript
// Validation function for all sources
function validateRtpItem(item) {
  if (typeof item.value !== 'number' || !Number.isFinite(item.value)) return false;
  if (item.value < 0 || item.value > 5000) return false;
  if (typeof item.gameName !== 'string' || item.gameName.length > 200) return false;
  if (typeof item.casinoName !== 'string' || item.casinoName.length > 100) return false;
  if (typeof item.sourceKey !== 'string' || item.sourceKey.length > 50) return false;
  return true;
}
```

### 2. Batch Size Limits
**File:** `src/monitor/engine.js` → `processItems()`
- Prevent memory exhaustion from malicious/buggy sources
- Add: `const MAX_ITEMS_PER_BATCH = 1000;`
- Log warning and truncate if exceeded

### 3. Socket.IO Reconnection Rate Limiting
**File:** `src/monitor/sources/socket-live-rtp-source.js`
- Implement exponential backoff with max delay (e.g., 5 minutes)
- Add maximum reconnection attempts (e.g., 10) before permanent failure
- Add "cool-off" period for persistently failing sources

## 🔴 High Priority (Week 2)

### 4. Alert Spam Protection
**File:** `src/monitor/alerts.js`
- Implement per-game alert cooldown (increasing with frequency)
- Add maximum alerts per hour per source (e.g., 10)
- Group similar alerts (e.g., "3 games exceeded 500% threshold")
- Telegram send retry with exponential backoff

### 5. Environment Configuration Safety
**File:** `src/lib/config.js`
- Validate PORT range (1024-65535)
- Validate DB_PATH not in sensitive locations (/etc, /root, etc.)
- Add default safety bounds for all numeric configs
- Warn on dangerous combinations (e.g., mock + live with same slugs)

### 6. Frontend XSS Hardening
**File:** `src/web/index.html`, `src/server.js`
- Replace manual `escapeHtml()` with library (e.g., `he`)
- Add Content Security Policy headers:
  ```javascript
  app.use((req, res, next) => {
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-inline' https://fonts.googleapis.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com;");
    next();
  });
  ```
- Validate API responses in frontend before rendering

## 🟡 Medium Priority (Week 3)

### 7. Source Isolation
**File:** `src/monitor/engine.js`
- Wrap each source collection in try-catch
- Prevent single source failure from stopping entire cycle
- Log unhandled errors but continue processing other sources

### 8. Database Safety & Backups
**Files:** `src/storage/database.js`, `src/index.js`
- Add startup integrity check: `PRAGMA integrity_check`
- Implement daily automated backups
- Add data retention policy (auto-delete records > 90 days)
- Use transactions for batch inserts

### 9. Global Error Handling
**File:** `src/index.js`
- Add unhandled rejection handler
- Add uncaught exception handler with graceful shutdown
- Implement health endpoint with dependency checks

### 10. API Input Validation
**File:** `src/server.js`
- Validate `hours` parameter in `/api/trends` (1-720 hours)
- Add rate limiting middleware for API endpoints
- Validate query parameters for type and bounds

## 🟢 Low Priority (Ongoing)

### 11. Logging & Monitoring
- Implement structured JSON logging
- Add metrics: collection latency, success rates, alert counts
- Enhance health endpoint with system metrics
- Add request logging middleware

### 12. Dependency Security
- Pin dependencies to exact versions in production
- Add `npm audit` to CI/CD pipeline
- Review `socket.io-client` for known vulnerabilities

### 13. Documentation
- Update README with security considerations
- Add deployment security checklist
- Document incident response procedures

## 🔧 Quick Wins (1-2 hours each)

### 1. Add Startup Validation
```javascript
// In src/index.js, after context creation
function validateConfig(ctx) {
  if (ctx.config.port < 1024 || ctx.config.port > 65535) {
    throw new Error(`Invalid PORT ${ctx.config.port}`);
  }
  // Check for duplicate source keys
  const keys = ctx.engine.sources.map(s => s.sourceKey);
  const duplicates = keys.filter((k, i) => keys.indexOf(k) !== i);
  if (duplicates.length) {
    console.warn(`Duplicate source keys: ${duplicates.join(', ')}`);
  }
}
```

### 2. Add Batch Size Limit (5 minutes)
```javascript
// In src/monitor/engine.js, processItems method
const MAX_ITEMS_PER_BATCH = 1000;
if (items.length > MAX_ITEMS_PER_BATCH) {
  console.warn(`Source ${source.sourceKey} sent ${items.length} items, truncating`);
  items = items.slice(0, MAX_ITEMS_PER_BATCH);
}
```

### 3. Add CSP Headers (10 minutes)
```javascript
// In src/server.js, before routes
app.use((req, res, next) => {
  res.setHeader('Content-Security-Policy', 
    "default-src 'self'; " +
    "script-src 'self' 'unsafe-inline'; " +
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
    "font-src https://fonts.gstatic.com; " +
    "img-src 'self' data:;"
  );
  next();
});
```

### 4. Add Global Error Handlers (5 minutes)
```javascript
// In src/index.js
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection:', reason);
});

process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
  shutdown();
});
```

## 📊 Risk Assessment Matrix

| Risk | Impact | Likelihood | Priority | Mitigation |
|------|--------|------------|----------|------------|
| SQL Injection | High | Low | P0 | Already mitigated by prepared statements |
| Memory Exhaustion | High | Medium | P0 | Batch size limits |
| Alert Spam | Medium | High | P1 | Rate limiting & cooldown |
| XSS | Medium | Medium | P1 | CSP headers & proper escaping |
| Config Errors | Medium | Medium | P1 | Startup validation |
| Source Failure Cascade | Medium | Low | P2 | Source isolation |
| Database Corruption | High | Low | P2 | Backups & integrity checks |
| Dependency Vulnerabilities | Low | Medium | P3 | Version pinning & audits |

## 🚀 Implementation Order

1. **Day 1:** Quick wins (CSP, error handlers, batch limits)
2. **Week 1:** Input validation & Socket.IO rate limiting
3. **Week 2:** Alert spam protection & config validation
4. **Week 3:** Source isolation & database safety
5. **Ongoing:** Logging, monitoring, documentation

## 📈 Success Metrics

- **Security:** Zero critical vulnerabilities in dependency scans
- **Reliability:** 99.9% uptime for monitoring engine
- **Performance:** < 100ms p95 for API responses
- **Operational:** < 5 false alerts per week
- **Data Quality:** 100% valid RTP values (0-5000% range)

## 🆘 Emergency Contacts

- **Security Incident:** [Define response procedure]
- **Database Corruption:** [Define restore procedure]
- **Alert Storm:** [Define mitigation steps]
- **Source Failure:** [Define troubleshooting steps]

---

*Last Updated: 2026-03-13*  
*Next Review: 2026-04-13*