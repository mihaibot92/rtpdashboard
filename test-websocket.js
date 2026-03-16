// Since we can't use WebSocket directly in Node without ws package,
// let's try to understand the Socket.io protocol by examining the handshake

import https from 'https';
import http from 'http';
import { URL } from 'url';

// Socket.io protocol versions
// EIO=4 is Socket.io v3
// EIO=3 is Socket.io v2

async function testSocketIoHandshake(url) {
  console.log(`\n🔌 Testing Socket.io handshake at: ${url}`);
  
  // Try different transport modes
  const transports = ['polling', 'websocket'];
  
  for (const transport of transports) {
    const handshakeUrl = `${url}?EIO=4&transport=${transport}`;
    console.log(`\n  Testing ${transport} transport: ${handshakeUrl}`);
    
    try {
      const result = await fetchUrl(handshakeUrl);
      
      if (result.status === 200) {
        console.log(`    ✅ Status: ${result.status}`);
        console.log(`    📄 Content-Type: ${result.headers['content-type'] || 'None'}`);
        console.log(`    📊 Response length: ${result.body.length}`);
        
        if (result.body.length > 0) {
          // Socket.io handshake response format:
          // 0{"sid":"...","upgrades":["websocket"],"pingInterval":25000,"pingTimeout":5000}
          if (result.body.startsWith('0')) {
            console.log(`    🎯 Socket.io handshake response detected!`);
            console.log(`    📝 Response: ${result.body}`);
            
            try {
              const data = JSON.parse(result.body.substring(1));
              console.log(`    📊 Parsed handshake:`);
              console.log(`      - SID: ${data.sid}`);
              console.log(`      - Upgrades: ${data.upgrades?.join(', ') || 'None'}`);
              console.log(`      - Ping Interval: ${data.pingInterval}ms`);
              console.log(`      - Ping Timeout: ${data.pingTimeout}ms`);
              
              return {
                success: true,
                transport,
                sid: data.sid,
                upgrades: data.upgrades,
                pingInterval: data.pingInterval,
                pingTimeout: data.pingTimeout
              };
            } catch (e) {
              console.log(`    ❌ Failed to parse handshake JSON`);
            }
          } else if (result.body.includes('socket.io')) {
            console.log(`    🔌 Socket.io reference found`);
            console.log(`    📝 Response (first 200 chars): ${result.body.substring(0, 200)}...`);
          } else {
            console.log(`    📝 Response (first 200 chars): ${result.body.substring(0, 200)}...`);
          }
        }
      } else if (result.status === 400 || result.status === 404) {
        console.log(`    ❌ ${result.status} - Not a Socket.io endpoint`);
      } else {
        console.log(`    ⚠️  Status: ${result.status}`);
      }
    } catch (error) {
      console.log(`    ❌ Error: ${error.message}`);
    }
    
    // Small delay
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  
  return { success: false };
}

async function fetchUrl(url) {
  return new Promise((resolve, reject) => {
    const parsedUrl = new URL(url);
    const protocol = parsedUrl.protocol === 'https:' ? https : http;
    
    const options = {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': '*/*',
        'Accept-Encoding': 'identity'
      }
    };
    
    const req = protocol.get(url, options, (res) => {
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

async function testPostMessage(url, sid) {
  console.log(`\n  Testing POST message with SID: ${sid}`);
  
  // Socket.io message format for polling: <packet type>[<data>]
  // Packet types: 0=open, 1=close, 2=ping, 3=pong, 4=message
  // For sending a message after handshake: "42["event",{...}]"
  
  const messageUrl = `${url}?EIO=4&transport=polling&sid=${sid}`;
  const message = '42["subscribe",{"channel":"rtp"}]';
  
  console.log(`    POST to: ${messageUrl}`);
  console.log(`    Message: ${message}`);
  
  // Note: Would need to implement POST request to send message
  console.log(`    ⚠️  POST request not implemented in this test`);
}

async function analyzeSocketIoServer(host) {
  console.log(`\n🔍 Analyzing Socket.io server: ${host}`);
  
  // Try different paths
  const paths = [
    '/socket.io/',
    '/ws/',
    '/wss/',
    '/rtp/ws/',
    '/live/ws/',
    '/api/ws/',
    '/'
  ];
  
  for (const path of paths) {
    const url = `https://${host}${path}`;
    const result = await testSocketIoHandshake(url);
    
    if (result.success) {
      console.log(`\n🎯 Found working Socket.io endpoint: ${url}`);
      console.log(`   SID: ${result.sid}`);
      console.log(`   Transport: ${result.transport}`);
      console.log(`   Upgrades available: ${result.upgrades?.join(', ') || 'None'}`);
      
      // Try to send a test message
      if (result.sid) {
        await testPostMessage(url, result.sid);
      }
      
      return result;
    }
  }
  
  console.log(`\n❌ No working Socket.io endpoints found on ${host}`);
  return null;
}

async function main() {
  console.log('🚀 Socket.io Protocol Analyzer\n');
  
  // Based on earlier findings, we know cashpot has io.cashpot.ro
  // Let's also check for Skywind WebSocket servers
  
  const hostsToTest = [
    'io.cashpot.ro',
    'ws.princesscasino.ro',
    'ws.luck.com',
    'api.skywindgroup.com',
    'api.skywind360.com',
    'ws.skywindgroup.com',
    'ws.skywind360.com'
  ];
  
  const results = [];
  
  for (const host of hostsToTest) {
    console.log(`${'='.repeat(70)}`);
    const result = await analyzeSocketIoServer(host);
    if (result) {
      results.push({ host, ...result });
    }
    console.log(`${'='.repeat(70)}\n`);
  }
  
  // Summary
  console.log('📊 SOCKET.IO ANALYSIS SUMMARY');
  console.log('='.repeat(70));
  
  if (results.length > 0) {
    console.log(`Found ${results.length} working Socket.io servers:`);
    results.forEach((result, i) => {
      console.log(`\n${i+1}. ${result.host}`);
      console.log(`   - SID: ${result.sid}`);
      console.log(`   - Transport: ${result.transport}`);
      console.log(`   - Ping Interval: ${result.pingInterval}ms`);
      console.log(`   - Ping Timeout: ${result.pingTimeout}ms`);
    });
    
    console.log('\n💡 Protocol Notes:');
    console.log('   • Socket.io v3 uses EIO=4 parameter');
    console.log('   • Handshake response format: 0{JSON}');
    console.log('   • Message format: <packet type>[<data>]');
    console.log('   • Packet types: 0=open, 1=close, 2=ping, 3=pong, 4=message');
    console.log('   • Event messages: "42["event",{data}]"');
    
  } else {
    console.log('❌ No Socket.io servers found');
    console.log('\n💡 Possible reasons:');
    console.log('   1. Servers require authentication');
    console.log('   2. Servers are behind firewalls');
    console.log('   3. WebSocket connections are established dynamically');
    console.log('   4. Different protocol (not Socket.io)');
  }
}

main().catch(console.error);