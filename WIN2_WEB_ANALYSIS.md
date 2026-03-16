# Win2.ro/live-rtp Web Architecture Analysis

**Date:** 2026-03-14  
**Analyst:** WebDev Subagent  
**Target:** https://www.win2.ro/live-rtp

## Executive Summary

Win2.ro's live RTP page is a modern Next.js React application with client-side rendering. The architecture suggests RTP data is loaded dynamically via API calls after initial page hydration. A browser-assisted approach is the most viable path for extraction due to authentication requirements and dynamic loading patterns.

## Technical Architecture

### Stack & Framework
- **Framework:** Next.js (React) with App Router
- **Rendering:** Client-side rendering (CSR) with bailout pattern
- **Hydration:** Custom `__win2_f` hydration system
- **Build:** Version 1.0.25175, chunked JavaScript bundles
- **CDN:** Assets served from `assets.win2.ro` and `img.win2.ro`
- **Analytics:** Google Tag Manager (GTM-563DH9G)

### Page Structure
```
Initial HTML (Shell)
├── Minimal HTML markup
├── 35+ async script chunks
├── React hydration data (__win2_f)
├── Client-side rendering bailout
└── Dynamic content loading
```

### Key Scripts Identified
- Main app chunk: `main-app-a51c8e6fcd170264.js`
- Live-RTP page chunk: `app/(main)/live-rtp/page-4ea5a7fc834659a4.js`
- Layout chunk: `app/layout-2ce0ca6212c30133.js`
- 32+ additional component chunks

## Data Flow Analysis

### Bootstrap Sequence
1. Initial HTML shell loads
2. Script chunks download asynchronously
3. React hydrates using `__win2_f` data
4. Page component (`live-rtp/page-*`) executes
5. RTP data fetched via API (likely)
6. UI updates with live data

### Data Loading Patterns
- **No initial data** in HTML (no `__NEXT_DATA__` or similar)
- **No visible API endpoints** in page source
- **Likely uses** `fetch()` or `axios` for data retrieval
- **Possible WebSocket** for real-time updates (not confirmed)
- **Authentication required** based on token patterns

## Authentication & Session Analysis

### Evidence of Auth Requirements
- Token references in page source
- Authentication pattern matches found
- Likely JWT or session-based auth
- May require user login state

### Storage Mechanisms
- **Cookies:** Session management
- **localStorage:** Possibly auth tokens
- **sessionStorage:** Temporary data
- **Headers:** Authorization tokens in API calls

## Integration Path Assessment

### Option 1: Browser-Assisted Extraction (Recommended)
**Feasibility:** High  
**Complexity:** Medium  
**Reliability:** High

**Approach:**
```javascript
// Pseudocode for browser automation
1. Launch headless browser (Puppeteer/Playwright)
2. Navigate to /live-rtp
3. Wait for React hydration completion
4. Intercept network requests for API patterns
5. Extract auth tokens from storage
6. Monitor WebSocket connections
7. Capture RTP data payloads
```

**Pros:**
- Handles dynamic authentication
- Can intercept all network traffic
- Works with client-side rendering
- Adapts to JavaScript changes

**Cons:**
- Resource intensive
- Requires browser automation
- Slower than direct API calls

### Option 2: Direct API Integration
**Feasibility:** Low-Medium  
**Complexity:** High  
**Reliability:** Low

**Requirements:**
- Discover API endpoints via network inspection
- Reverse-engineer authentication flow
- Handle rate limiting
- Maintain session validity

**Challenges:**
- Endpoints not visible in source
- Cloudflare protection on assets
- Likely requires valid user session
- API structure may change

### Option 3: Hybrid Approach
**Feasibility:** Medium-High  
**Complexity:** High  
**Reliability:** Medium-High

**Strategy:**
1. Use browser for initial auth/session setup
2. Extract API endpoints and credentials
3. Switch to direct API calls for data collection
4. Refresh session via browser when expired

## Technical Challenges

### 1. Cloudflare Protection
- Asset CDN protected by Cloudflare
- Script access may be blocked
- Requires legitimate user agent patterns

### 2. Authentication Barriers
- Likely requires logged-in user
- Token-based auth with expiration
- Session management complexity

### 3. Dynamic Architecture
- Client-side rendering obscures data flow
- API endpoints loaded dynamically
- JavaScript obfuscation possible

### 4. Rate Limiting
- API calls likely rate-limited
- Need to respect usage policies
- May require distributed collection

## Recommended Implementation Path

### Phase 1: Discovery & Analysis
1. **Manual Inspection:** Use browser DevTools to monitor network traffic
2. **Endpoint Mapping:** Identify all API calls related to RTP data
3. **Auth Flow:** Document authentication process
4. **Data Structure:** Analyze response formats

### Phase 2: Proof of Concept
1. **Browser Automation:** Create basic Puppeteer script
2. **Data Extraction:** Capture RTP data from page
3. **API Testing:** Attempt direct API calls with captured tokens
4. **Validation:** Verify data accuracy and completeness

### Phase 3: Production Implementation
1. **Robust Browser Layer:** Handle auth, sessions, errors
2. **Data Processing:** Parse and normalize RTP data
3. **Monitoring:** Implement health checks and alerts
4. **Scaling:** Consider distributed collection if needed

## Data Points to Capture

Based on typical RTP dashboards:
- Game identifiers and names
- Current RTP percentages
- Volatility indicators
- Play counts or popularity
- Provider information
- Update timestamps
- Historical trends (if available)

## Risk Assessment

### Technical Risks
- **API Changes:** Endpoints may change without notice
- **Auth Evolution:** Authentication methods may update
- **Bot Detection:** May trigger anti-bot measures
- **Rate Limiting:** Could be blocked for excessive requests

### Legal/Compliance Risks
- **Terms of Service:** May prohibit automated access
- **Data Usage:** Ensure compliance with data regulations
- **Intellectual Property:** Respect game provider rights

## Conclusion

The Win2.ro live RTP page employs a modern, dynamic architecture that presents challenges for direct integration. A **browser-assisted approach using Puppeteer or Playwright** is the most viable path forward, as it can handle the client-side rendering, authentication requirements, and dynamic data loading.

**Next Immediate Steps:**
1. Manual browser inspection to confirm API patterns
2. Test if anonymous access provides any RTP data
3. Create a basic browser automation prototype
4. Evaluate data quality and update frequency

**Long-term considerations:** Monitor for API stability, implement graceful degradation, and consider the ethical implications of data collection from third-party platforms.

---
*Analysis based on static page inspection. Dynamic behavior requires runtime analysis.*