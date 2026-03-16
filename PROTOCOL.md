# Skywind360 RTP Protocol Analysis

## Overview
Analysis of real-time RTP (Return to Player) data flow for Skywind360-powered casino websites. Based on examination of:
- https://www.princesscasino.ro/live-rtp
- https://luck.com/live-rtp  
- https://cashpot.ro/live-rtp

## Key Findings

### Architecture
1. **Frontend**: Next.js (React) applications
2. **Game Provider**: Skywind360 (evident from CDN URLs and game IDs)
3. **Data Flow**: RTP data is loaded dynamically, not in initial page render
4. **Authentication**: Socket.io endpoints redirect with affiliate tokens, suggesting protected access

### Discovered Endpoints

#### Skywind CDN (Public)
```
https://cdn.skywind360.com/princess-casino/FE/Thumbnails_format/svg_thumbnails.json
https://cdn.skywind360.com/assets/FE/Thumbnails_format/svg_thumbnails.json
```
- **Purpose**: Provides game thumbnail IDs
- **Format**: `{"ids": ["uuid1", "uuid2", ...]}`
- **Sample IDs**: `00000013-dc86-47af-8013-c46b4c510008`, `00000001-0666-4000-8666-000000000011`

#### Socket.io Endpoints (Protected)
```
https://io.cashpot.ro/socket.io/
wss://io.cashpot.ro/socket.io/?EIO=4&transport=websocket
```
- **Status**: Redirects with affiliate tokens (`?affiliate_token=...`)
- **Protocol**: Socket.io v3 (EIO=4 parameter)
- **Transport**: Supports polling and websocket upgrade

### Game Data Structure
From Next.js `__NEXT_DATA__` initial props:

```json
{
  "gameId": "d18bc6f2-fc01-4e23-a275-37c417a66df3",
  "gameAssets": {
    "thumbnail": "https://cdn.skywind360.com/...",
    "background": "https://cdn.skywind360.com/..."
  },
  "gameName": "Game Name",
  "provider": "Skywind"
}
```

### RTP Data Loading Patterns

#### Evidence of Dynamic Loading
1. No RTP percentage values in initial page HTML
2. Game IDs present but no live RTP data
3. Translation keys for RTP labels exist (`gameRtp`, `liveRtp`, `topRtpGames`)
4. UI components ready for dynamic data insertion

#### Likely Data Sources
Based on casino industry patterns:
1. **WebSocket Stream**: Real-time RTP updates via Socket.io
2. **REST API**: Periodic polling of RTP endpoints
3. **Server-Sent Events**: One-way stream from server

## Protocol Hypotheses

### Hypothesis 1: Socket.io RTP Stream
```
Connection: wss://io.casino-domain.com/socket.io/?EIO=4&transport=websocket
Auth: Required (affiliate_token or session token)
Events:
  - "rtp_update": {gameId, rtpPercentage, timestamp}
  - "game_statistics": {gameId, spins, wins, rtp}
  - "hot_cold_games": {hot: [...], cold: [...]}
```

### Hypothesis 2: REST API Polling
```
GET /api/rtp/live
GET /api/games/{gameId}/rtp  
GET /api/rtp/trends?hours=24
Headers: Authorization: Bearer <token>
Response: JSON array of RTP readings
```

### Hypothesis 3: Hybrid Approach
1. Initial game list via REST API
2. Real-time updates via WebSocket
3. Historical data via REST API

## Missing Pieces & Next Steps

### Unknowns
1. **Authentication method** for WebSocket/REST API
2. **Exact WebSocket event names** and payload structure
3. **RTP calculation methodology** (real-time vs. aggregated)
4. **Update frequency** (seconds vs. minutes)

### Recommended Investigation
1. **Browser DevTools**: Capture WebSocket traffic in Network tab
2. **Authentication Flow**: Analyze login/session establishment
3. **API Discovery**: Search for hidden API endpoints in JavaScript bundles
4. **Reverse Engineering**: Examine minified JavaScript for WebSocket event handlers

## Implementation Notes for RTP Monitor

### Minimal Client Flow (Hypothetical)
```javascript
// 1. Establish WebSocket connection
const socket = io('wss://io.casino-domain.com', {
  transports: ['websocket'],
  query: { auth_token: '...' }
});

// 2. Subscribe to RTP channel
socket.emit('subscribe', { channel: 'rtp_updates' });

// 3. Handle RTP updates
socket.on('rtp_update', (data) => {
  console.log(`Game ${data.gameId}: ${data.rtp}%`);
});

// 4. Heartbeat/ping handling
socket.on('ping', () => {
  socket.emit('pong');
});
```

### Expected Payload Shape
```json
{
  "event": "rtp_update",
  "data": {
    "gameId": "uuid",
    "gameName": "Slot Game",
    "rtp": 96.42,
    "timestamp": "2024-03-13T10:30:00Z",
    "spins": 1500,
    "wins": 1450,
    "volatility": "medium"
  }
}
```

## Security Considerations
1. **Rate Limiting**: Expect strict limits on connection attempts
2. **Authentication**: Likely requires valid session or affiliate token
3. **Encryption**: WSS (WebSocket Secure) for all real-time connections
4. **Origin Restrictions**: CORS/Origin headers likely enforced

## Conclusion
The Skywind360 RTP system appears to use a real-time WebSocket-based approach with Socket.io v3. While the exact protocol details remain obscured by authentication requirements, the architecture follows modern casino platform patterns: initial static content with dynamic real-time data streams.

**Next priority**: Capture actual WebSocket traffic from a browser session to reverse-engineer the exact event names and payload structures.

---

*Analysis conducted: 2026-03-13*
*Status: Partial discovery - WebSocket endpoints identified but authentication required*
*Confidence: Medium - Architecture understood, specific protocol details unknown*