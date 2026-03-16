import https from 'https';
import http from 'http';
import { URL } from 'url';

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
          url,
          status: res.statusCode,
          headers: res.headers,
          body: data
        });
      });
    });

    req.on('error', reject);
    req.setTimeout(10000, () => {
      req.destroy();
      reject(new Error(`Timeout fetching ${url}`));
    });
  });
}

async function main() {
  console.log('Checking Socket.io script and related endpoints...\n');
  
  // Check the Socket.io script from cashpot
  const socketScript = 'https://io.cashpot.ro/12/ts.js';
  console.log(`🔍 Fetching ${socketScript}...`);
  
  try {
    const result = await fetchUrl(socketScript);
    console.log(`✅ Status: ${result.status}`);
    console.log(`📄 Content-Type: ${result.headers['content-type']}`);
    console.log(`📊 Size: ${result.body.length} bytes`);
    
    // Look for WebSocket connection URLs in the script
    const wsPatterns = [
      /["'](wss?:\/\/[^"'\s]+)["']/g,
      /io\.connect\(["']([^"']+)["']/g,
      /new WebSocket\(["']([^"']+)["']/g,
      /socket\.io\/["']([^"']+)["']/g,
      /["'](\/socket\.io[^"'\s]*)["']/g,
      /["'](https?:\/\/io\.[^"'\s]+)["']/g
    ];
    
    const foundUrls = [];
    wsPatterns.forEach(pattern => {
      const matches = result.body.match(pattern);
      if (matches) {
        matches.forEach(match => {
          const urlMatch = match.match(/(wss?:\/\/[^"'\s]+|https?:\/\/[^"'\s]+|\/[^"'\s]*)/i);
          if (urlMatch) {
            foundUrls.push(urlMatch[1]);
          }
        });
      }
    });
    
    if (foundUrls.length > 0) {
      console.log('\n🔌 Found WebSocket/Socket.io URLs in script:');
      const uniqueUrls = [...new Set(foundUrls)];
      uniqueUrls.forEach((url, i) => {
        console.log(`  ${i+1}. ${url}`);
      });
    } else {
      console.log('\n❌ No WebSocket URLs found in script');
    }
    
    // Check for common Socket.io patterns
    if (result.body.includes('socket.io') || result.body.includes('SocketIO')) {
      console.log('\n🎯 Contains Socket.io references');
    }
    
    if (result.body.includes('io.connect')) {
      console.log('🎯 Contains io.connect() calls');
    }
    
    if (result.body.includes('WebSocket')) {
      console.log('🎯 Contains WebSocket references');
    }
    
    // Show first 1000 chars of the script
    console.log('\n📝 First 1000 characters of script:');
    console.log(result.body.substring(0, 1000));
    
  } catch (error) {
    console.log(`❌ Error: ${error.message}`);
  }
  
  // Also check the Skywind CDN endpoint
  console.log('\n\n🔍 Checking Skywind CDN endpoint...');
  const skywindCdn = 'https://cdn.skywind360.com/princess-casino/FE/Thumbnails_format/svg_thumbnails.json';
  
  try {
    const result = await fetchUrl(skywindCdn);
    console.log(`✅ Status: ${result.status}`);
    console.log(`📄 Content-Type: ${result.headers['content-type']}`);
    
    if (result.status === 200) {
      try {
        const data = JSON.parse(result.body);
        console.log(`📊 JSON data structure type: ${Array.isArray(data) ? 'Array' : 'Object'}`);
        if (Array.isArray(data)) {
          console.log(`📊 Array length: ${data.length}`);
          if (data.length > 0) {
            console.log('📊 First item keys:', Object.keys(data[0]).join(', '));
          }
        } else {
          console.log('📊 Object keys:', Object.keys(data).join(', '));
        }
        
        // Show a sample
        console.log('\n📋 Sample data (first item):');
        console.log(JSON.stringify(Array.isArray(data) ? data[0] : Object.values(data)[0], null, 2).substring(0, 500) + '...');
      } catch (e) {
        console.log('❌ Failed to parse JSON');
      }
    }
  } catch (error) {
    console.log(`❌ Error: ${error.message}`);
  }
  
  // Check for Socket.io handshake endpoint
  console.log('\n\n🔍 Checking for Socket.io handshake endpoints...');
  const possibleEndpoints = [
    'https://io.cashpot.ro/socket.io/',
    'https://io.cashpot.ro/socket.io/?EIO=4&transport=polling',
    'https://io.cashpot.ro/socket.io/?EIO=4&transport=websocket',
    'wss://io.cashpot.ro/socket.io/?EIO=4&transport=websocket'
  ];
  
  for (const endpoint of possibleEndpoints) {
    console.log(`\nTrying ${endpoint}...`);
    try {
      if (endpoint.startsWith('wss://')) {
        console.log('  ⚠️  WebSocket endpoints require WebSocket client (skipping for now)');
        continue;
      }
      
      const result = await fetchUrl(endpoint);
      console.log(`  ✅ Status: ${result.status}`);
      console.log(`  📄 Content-Type: ${result.headers['content-type'] || 'None'}`);
      console.log(`  📊 Response length: ${result.body.length}`);
      
      if (result.body.length > 0 && result.body.length < 1000) {
        console.log(`  📝 Response: ${result.body}`);
      } else if (result.body.length > 0) {
        console.log(`  📝 Response (first 500 chars): ${result.body.substring(0, 500)}...`);
      }
    } catch (error) {
      console.log(`  ❌ Error: ${error.message}`);
    }
    
    // Small delay
    await new Promise(resolve => setTimeout(resolve, 500));
  }
}

main().catch(console.error);