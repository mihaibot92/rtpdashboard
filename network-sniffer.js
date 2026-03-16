import https from 'https';
import http from 'http';
import { URL } from 'url';

// Create a simple HTTP server to act as a proxy and inspect traffic
async function inspectPage(url) {
  console.log(`\n🔍 Inspecting network traffic for: ${url}`);
  
  // First, let's fetch the page with a browser-like request
  const html = await fetchWithHeaders(url);
  
  if (!html) {
    console.log('❌ Failed to fetch page');
    return;
  }
  
  console.log(`✅ Page fetched: ${html.length} bytes`);
  
  // Look for WebSocket upgrade headers or connections
  console.log('\n🔎 Searching for WebSocket connections...');
  
  // Common WebSocket patterns in JavaScript
  const wsPatterns = [
    // WebSocket constructors
    { pattern: /new\s+WebSocket\(['"]([^'"]+)['"]\)/g, name: 'WebSocket constructor' },
    { pattern: /io\(['"]([^'"]+)['"]\)/g, name: 'Socket.io constructor' },
    { pattern: /io\.connect\(['"]([^'"]+)['"]\)/g, name: 'Socket.io connect' },
    { pattern: /socket\s*=\s*io\(/g, name: 'Socket.io assignment' },
    // WebSocket URLs in strings
    { pattern: /['"](wss?:\/\/[^'"]+)['"]/g, name: 'WebSocket URL string' },
    // Event handlers
    { pattern: /\.on\(['"]([^'"]+)['"]/g, name: 'Event handler' },
    { pattern: /\.emit\(['"]([^'"]+)['"]/g, name: 'Event emitter' }
  ];
  
  const findings = [];
  
  for (const { pattern, name } of wsPatterns) {
    const matches = html.match(pattern);
    if (matches) {
      console.log(`\n🎯 ${name}:`);
      const uniqueMatches = [...new Set(matches)].slice(0, 5);
      uniqueMatches.forEach((match, i) => {
        console.log(`  ${i+1}. ${match.substring(0, 100)}${match.length > 100 ? '...' : ''}`);
      });
      findings.push({ name, matches: uniqueMatches });
    }
  }
  
  if (findings.length === 0) {
    console.log('\n❌ No WebSocket patterns found in page HTML');
  }
  
  // Check for iframes that might contain WebSocket connections
  console.log('\n🔎 Checking for iframes...');
  const iframeRegex = /<iframe[^>]*src=['"]([^'"]+)['"][^>]*>/gi;
  const iframes = [];
  let match;
  while ((match = iframeRegex.exec(html)) !== null) {
    iframes.push(match[1]);
  }
  
  if (iframes.length > 0) {
    console.log(`Found ${iframes.length} iframes:`);
    iframes.forEach((iframe, i) => {
      console.log(`  ${i+1}. ${iframe}`);
    });
  }
  
  // Check for JSON data in script tags
  console.log('\n🔎 Checking for JSON data...');
  const jsonRegex = /<script[^>]*>([\s\S]*?)<\/script>/gi;
  const jsonBlocks = [];
  while ((match = jsonRegex.exec(html)) !== null) {
    const content = match[1];
    // Check if it looks like JSON data
    if (content.includes('{') && content.includes('}') && 
        (content.includes('RTP') || content.includes('rtp') || content.includes('game'))) {
      jsonBlocks.push(content.substring(0, 500) + (content.length > 500 ? '...' : ''));
    }
  }
  
  if (jsonBlocks.length > 0) {
    console.log(`Found ${jsonBlocks.length} JSON-like script blocks:`);
    jsonBlocks.forEach((block, i) => {
      console.log(`\nBlock ${i+1}:`);
      console.log(block);
    });
  }
  
  return { findings, iframes, jsonBlocks };
}

async function fetchWithHeaders(url) {
  return new Promise((resolve, reject) => {
    const parsedUrl = new URL(url);
    const protocol = parsedUrl.protocol === 'https:' ? https : http;
    
    const options = {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
        'Accept-Encoding': 'gzip, deflate, br',
        'Connection': 'keep-alive',
        'Upgrade-Insecure-Requests': '1',
        'Sec-Fetch-Dest': 'document',
        'Sec-Fetch-Mode': 'navigate',
        'Sec-Fetch-Site': 'none',
        'Sec-Fetch-User': '?1',
        'Cache-Control': 'max-age=0',
        'sec-ch-ua': '"Not_A Brand";v="8", "Chromium";v="120", "Google Chrome";v="120"',
        'sec-ch-ua-mobile': '?0',
        'sec-ch-ua-platform': '"Windows"'
      }
    };
    
    const req = protocol.get(url, options, (res) => {
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      res.on('end', () => {
        resolve(data);
      });
    });
    
    req.on('error', reject);
    req.setTimeout(15000, () => {
      req.destroy();
      reject(new Error('Timeout'));
    });
  });
}

async function testWebSocketEndpoint(endpoint) {
  console.log(`\n🔌 Testing WebSocket endpoint: ${endpoint}`);
  
  if (endpoint.startsWith('wss://') || endpoint.startsWith('ws://')) {
    console.log('  ⚠️  WebSocket endpoint - would need WebSocket client');
    return false;
  }
  
  // Try HTTP first (Socket.io polling)
  try {
    const response = await fetchUrl(endpoint);
    console.log(`  HTTP Status: ${response.status}`);
    console.log(`  Content-Type: ${response.headers['content-type'] || 'None'}`);
    
    if (response.body.includes('socket.io') || response.body.includes('{')) {
      console.log(`  Response (first 200 chars): ${response.body.substring(0, 200)}...`);
      
      // Try to parse as Socket.io handshake
      if (response.body.startsWith('0') || response.body.startsWith('{')) {
        console.log('  ✅ Looks like Socket.io handshake response');
        return true;
      }
    }
    
    return false;
  } catch (error) {
    console.log(`  ❌ Error: ${error.message}`);
    return false;
  }
}

async function fetchUrl(url) {
  return new Promise((resolve, reject) => {
    const parsedUrl = new URL(url);
    const protocol = parsedUrl.protocol === 'https:' ? https : http;
    
    const req = protocol.get(url, (res) => {
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      res.on('end', () => {
        resolve({
          status: res.statusCode,
          headers: res.headers,
          body: data
        });
      });
    });
    
    req.on('error', reject);
    req.setTimeout(10000, () => {
      req.destroy();
      reject(new Error('Timeout'));
    });
  });
}

async function main() {
  console.log('🚀 Network Traffic Inspector for RTP Websites\n');
  
  const websites = [
    'https://www.princesscasino.ro/live-rtp',
    'https://luck.com/live-rtp',
    'https://cashpot.ro/live-rtp'
  ];
  
  // Common WebSocket endpoints to test
  const commonEndpoints = [
    // Socket.io patterns
    '/socket.io/?EIO=4&transport=polling',
    '/socket.io/?EIO=3&transport=polling',
    '/socket.io/?EIO=4&transport=websocket',
    '/socket.io/',
    
    // Skywind patterns
    '/ws',
    '/wss',
    '/api/ws',
    '/api/wss',
    '/rtp/ws',
    '/rtp/wss',
    '/live/ws',
    '/live/wss',
    
    // Game specific
    '/game/ws',
    '/games/ws',
    '/casino/ws'
  ];
  
  for (const website of websites) {
    console.log(`${'='.repeat(70)}`);
    console.log(`🌐 ${website}`);
    console.log(`${'='.repeat(70)}`);
    
    const result = await inspectPage(website);
    
    if (result && result.findings.length > 0) {
      // Test any found WebSocket URLs
      for (const finding of result.findings) {
        for (const match of finding.matches) {
          // Extract URL from match
          const urlMatch = match.match(/(wss?:\/\/[^'"]+|\/[^'"]*)/);
          if (urlMatch) {
            const endpoint = urlMatch[1];
            if (endpoint.startsWith('/')) {
              // Relative URL
              const baseUrl = new URL(website);
              const fullUrl = baseUrl.origin + endpoint;
              await testWebSocketEndpoint(fullUrl);
            } else {
              // Absolute URL
              await testWebSocketEndpoint(endpoint);
            }
          }
        }
      }
    }
    
    // Test common endpoints
    console.log('\n🔧 Testing common WebSocket endpoints...');
    const baseUrl = new URL(website);
    
    for (const endpoint of commonEndpoints) {
      const fullUrl = baseUrl.origin + endpoint;
      await testWebSocketEndpoint(fullUrl);
      await new Promise(resolve => setTimeout(resolve, 300)); // Rate limiting
    }
    
    console.log('\n');
  }
}

main().catch(console.error);