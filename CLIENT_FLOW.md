# Skywind360 RTP Client Implementation Guide

## Based on Reverse Engineering Analysis

### Prerequisites Discovered

1. **Game IDs**: Available from Skywind CDN or initial page props
2. **WebSocket Endpoints**: `wss://io.casino-domain.com/socket.io/` (protected)
3. **Authentication**: Required (affiliate tokens observed in redirects)
4. **Protocol**: Socket.io v3 (EIO=4)

## Step-by-Step Client Flow

### Phase 1: Discovery & Initialization

#### 1.1 Extract Game Information
```javascript
// From initial page load or CDN
const gameIds = [
  "00000013-dc86-47af-8013-c46b4c510008",
  "00000001-0666-4000-8666-000000000011",
  "000000a5-3232-111b-a2ba-000000000026"
];

// Game metadata from __NEXT_DATA__
const games = {
  "00000013-dc86-47af-8013-c46b4c510008": {
    name: "Game Name",
    thumbnail: "https://cdn.skywind360.com/...",
    provider: "Skywind"
  }
};
```

#### 1.2 Determine WebSocket URL
```javascript
// Based on domain patterns observed:
function getWebSocketUrl(casinoUrl) {
  const url = new URL(casinoUrl);
  const domain = url.hostname;
  
  // Pattern 1: io.subdomain (cashpot pattern)
  if (domain.includes('cashpot')) {
    return 'wss://io.cashpot.ro';
  }
  
  // Pattern 2: ws.subdomain (common pattern)
  const wsDomain = domain.replace('www.', 'ws.');
  return `wss://${wsDomain}`;
  
  // Pattern 3: Default to same origin
  return `wss://${domain}`;
}
```

### Phase 2: Authentication (Unknown - Requires Further Research)

#### Hypothetical Authentication Flow
```javascript
// Option A: Session-based (most likely)
async function authenticate() {
  // 1. Visit casino website to establish session
  // 2. Extract session cookies/tokens
  // 3. Use tokens for WebSocket connection
  
  return {
    sessionId: '...',
    authToken: '...',
    affiliateToken: '...' // Observed in redirects
  };
}

// Option B: API key (less likely)
const API_KEY = 'skywind_rtp_monitor_key';

// Option C: No auth for public RTP (unlikely given redirects)
```

### Phase 3: WebSocket Connection

#### 3.1 Socket.io v3 Handshake
```
GET /socket.io/?EIO=4&transport=polling
Expected Response: 0{"sid":"...","upgrades":["websocket"],"pingInterval":25000,"pingTimeout":5000}
```

#### 3.2 WebSocket Upgrade
```
GET /socket.io/?EIO=4&transport=websocket&sid=<session_id>
Upgrade: websocket
Connection: Upgrade
```

#### 3.3 Connection Code
```javascript
const WebSocket = require('ws'); // or browser WebSocket

class SkywindRTPClient {
  constructor(options = {}) {
    this.url = options.url || 'wss://io.casino-domain.com';
    this.sid = null;
    this.pingInterval = 25000;
    this.pingTimeout = 5000;
    this.connected = false;
  }
  
  async connect(authToken = null) {
    // Step 1: Polling handshake
    const handshake = await this.pollingHandshake(authToken);
    this.sid = handshake.sid;
    this.pingInterval = handshake.pingInterval;
    this.pingTimeout = handshake.pingTimeout;
    
    // Step 2: WebSocket upgrade
    await this.websocketUpgrade();
    
    // Step 3: Start heartbeat
    this.startHeartbeat();
    
    return true;
  }
  
  async pollingHandshake(authToken) {
    const params = new URLSearchParams({
      EIO: '4',
      transport: 'polling'
    });
    
    if (authToken) {
      params.append('token', authToken);
    }
    
    const response = await fetch(`${this.url}/socket.io/?${params}`);
    const data = await response.text();
    
    // Parse Socket.io handshake: 0{json}
    if (data.startsWith('0')) {
      return JSON.parse(data.substring(1));
    }
    
    throw new Error('Invalid Socket.io handshake response');
  }
  
  async websocketUpgrade() {
    const params = new URLSearchParams({
      EIO: '4',
      transport: 'websocket',
      sid: this.sid
    });
    
    this.ws = new WebSocket(`${this.url}/socket.io/?${params}`);
    
    return new Promise((resolve, reject) => {
      this.ws.onopen = () => {
        this.connected = true;
        resolve();
      };
      
      this.ws.onerror = reject;
      
      // Handle Socket.io protocol messages
      this.ws.onmessage = (event) => {
        this.handleMessage(event.data);
      };
    });
  }
  
  startHeartbeat() {
    // Socket.io uses ping/pong for heartbeat
    setInterval(() => {
      if (this.connected) {
        this.ws.send('2'); // ping
      }
    }, this.pingInterval);
  }
  
  handleMessage(data) {
    // Socket.io packet types:
    // 0: open, 1: close, 2: ping, 3: pong, 4: message
    
    if (data === '3') {
      // pong - respond to server ping
      this.ws.send('2');
      return;
    }
    
    if (data.startsWith('4')) {
      // message: 42["event", {data}]
      try {
        const payload = JSON.parse(data.substring(2));
        const [eventName, eventData] = payload;
        this.handleEvent(eventName, eventData);
      } catch (e) {
        console.error('Failed to parse message:', data);
      }
    }
  }
  
  handleEvent(eventName, data) {
    console.log(`Event: ${eventName}`, data);
    
    // Expected RTP events (hypothetical):
    switch (eventName) {
      case 'rtp_update':
        this.onRTPUpdate(data);
        break;
      case 'game_statistics':
        this.onGameStatistics(data);
        break;
      case 'hot_games':
        this.onHotGames(data);
        break;
      case 'cold_games':
        this.onColdGames(data);
        break;
    }
  }
  
  // Event handlers to be implemented
  onRTPUpdate(data) {
    // data: {gameId, rtp, timestamp, spins, wins}
    console.log(`RTP Update: ${data.gameId} = ${data.rtp}%`);
  }
  
  subscribeToRTP(gameIds = []) {
    // Hypothetical subscription message
    const message = ['subscribe_rtp', { games: gameIds }];
    this.ws.send(`42${JSON.stringify(message)}`);
  }
}
```

### Phase 4: Data Processing

#### 4.1 RTP Data Structure (Expected)
```javascript
{
  "gameId": "uuid",
  "gameName": "Slot Machine",
  "rtp": 96.75, // percentage
  "timestamp": "2024-03-13T10:30:00.000Z",
  "timeframe": "hourly", // or "daily", "alltime"
  "spins": 1250,
  "wins": 1205,
  "winRate": 96.4,
  "volatility": "medium",
  "trend": "up" // or "down", "stable"
}
```

#### 4.2 Hot/Cold Games Structure
```javascript
{
  "timeframe": "24h",
  "hot": [
    {gameId: "uuid1", rtp: 150.5, change: +25.3},
    {gameId: "uuid2", rtp: 145.2, change: +18.7}
  ],
  "cold": [
    {gameId: "uuid3", rtp: 45.8, change: -32.1},
    {gameId: "uuid4", rtp: 52.3, change: -28.4}
  ]
}
```

### Phase 5: Error Handling & Resilience

#### 5.1 Reconnection Logic
```javascript
class ResilientRTPClient extends SkywindRTPClient {
  constructor(options) {
    super(options);
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 10;
    this.reconnectDelay = 1000;
  }
  
  async connectWithRetry() {
    while (this.reconnectAttempts < this.maxReconnectAttempts) {
      try {
        await this.connect();
        this.reconnectAttempts = 0;
        return;
      } catch (error) {
        this.reconnectAttempts++;
        console.error(`Connection failed (attempt ${this.reconnectAttempts}):`, error);
        
        if (this.reconnectAttempts >= this.maxReconnectAttempts) {
          throw new Error('Max reconnection attempts reached');
        }
        
        // Exponential backoff
        const delay = this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }
}
```

#### 5.2 Circuit Breaker Pattern
```javascript
class CircuitBreaker {
  constructor(failureThreshold = 5, resetTimeout = 60000) {
    this.failureThreshold = failureThreshold;
    this.resetTimeout = resetTimeout;
    this.failureCount = 0;
    this.lastFailureTime = null;
    this.state = 'CLOSED'; // CLOSED, OPEN, HALF_OPEN
  }
  
  async execute(fn) {
    if (this.state === 'OPEN') {
      if (Date.now() - this.lastFailureTime > this.resetTimeout) {
        this.state = 'HALF_OPEN';
      } else {
        throw new Error('Circuit breaker is OPEN');
      }
    }
    
    try {
      const result = await fn();
      this.onSuccess();
      return result;
    } catch (error) {
      this.onFailure();
      throw error;
    }
  }
  
  onSuccess() {
    this.failureCount = 0;
    this.state = 'CLOSED';
  }
  
  onFailure() {
    this.failureCount++;
    this.lastFailureTime = Date.now();
    
    if (this.failureCount >= this.failureThreshold) {
      this.state = 'OPEN';
    }
  }
}
```

## Implementation Checklist

### ✅ Known/Confirmed
- [x] Socket.io v3 protocol (EIO=4)
- [x] WebSocket endpoints exist (wss://io.casino-domain.com)
- [x] Game IDs follow UUID format
- [x] Skywind CDN for game assets
- [x] Next.js frontend architecture

### ❓ Unknown/Requires Further Research
- [ ] Authentication method and tokens
- [ ] Exact WebSocket event names
- [ ] Subscription mechanism for RTP data
- [ ] Payload structure for RTP updates
- [ ] Rate limits and connection limits
- [ ] Error response formats

### 🔧 Implementation Required
- [ ] Authentication flow implementation
- [ ] WebSocket client with Socket.io v3 support
- [ ] Message parsing and event handling
- [ ] Reconnection logic
- [ ] Data validation and storage
- [ ] Alert system integration

## Testing Strategy

### 1. Manual Testing with Browser DevTools
- Open casino live-rtp page
- Monitor Network tab for WebSocket connections
- Capture authentication flow
- Record WebSocket messages

### 2. Automated Testing
```javascript
// Test connection to known endpoints
const testEndpoints = [
  'wss://io.cashpot.ro/socket.io/',
  'wss://ws.princesscasino.ro/socket.io/',
  'wss://ws.luck.com/socket.io/'
];

// Test authentication methods
const authMethods = [
  'cookie-based',
  'token-header',
  'query-parameter'
];

// Test subscription patterns
const subscriptionPatterns = [
  'subscribe_rtp',
  'rtp_subscribe',
  'join_rtp_channel',
  'get_rtp_updates'
];
```

### 3. Integration Testing
- End-to-end flow: auth → connect → subscribe → receive data
- Error scenarios: network loss, invalid auth, rate limiting
- Data consistency: validate RTP percentage ranges (0-2000%)

## Next Steps for Complete Implementation

1. **Capture Real Traffic**: Use browser to record actual WebSocket communication
2. **Reverse Engineer Authentication**: Analyze login/session flow
3. **Implement Prototype**: Build minimal client with discovered patterns
4. **Iterate**: Test and refine based on actual behavior
5. **Document**: Update protocol documentation with exact specifications

## Security & Compliance Notes

1. **Rate Limiting**: Implement jitter and backoff to avoid detection
2. **Data Privacy**: Store only necessary data, anonymize where possible
3. **Terms of Service**: Review casino TOS for data collection restrictions
4. **Ethical Use**: Monitor for personal use/analysis only, not commercial exploitation

---

*Last Updated: 2026-03-13*
*Status: Protocol partially reverse-engineered, authentication remains unknown*
*Confidence: Implementation guide based on observed patterns, requires validation*