import https from 'https';
import http from 'http';
import { URL } from 'url';

async function fetchUrl(url, baseUrl = null) {
  return new Promise((resolve, reject) => {
    const parsedUrl = new URL(url, baseUrl);
    const protocol = parsedUrl.protocol === 'https:' ? https : http;
    
    const options = {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': '*/*',
        'Accept-Encoding': 'identity',
        'Referer': baseUrl || url
      }
    };

    const req = protocol.get(parsedUrl.toString(), options, (res) => {
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      res.on('end', () => {
        resolve({
          url: parsedUrl.toString(),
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

async function analyzeJavaScript(url, baseUrl) {
  console.log(`\n🔍 Analyzing JavaScript: ${url}`);
  
  try {
    const result = await fetchUrl(url, baseUrl);
    
    if (result.status !== 200) {
      console.log(`❌ Status: ${result.status}`);
      return null;
    }
    
    console.log(`✅ Status: ${result.status}`);
    console.log(`📄 Content-Type: ${result.headers['content-type'] || 'Unknown'}`);
    console.log(`📊 Size: ${result.body.length} bytes`);
    
    // Look for WebSocket/Socket.io patterns
    const patterns = {
      'WebSocket constructor': /new\s+WebSocket\(/g,
      'socket.io connect': /io\.connect\(/g,
      'socket.io constructor': /io\(/g,
      'socket.on': /socket\.on\(/g,
      'socket.emit': /socket\.emit\(/g,
      'wss://': /wss:\/\/[^"'\s]+/g,
      'ws://': /ws:\/\/[^"'\s]+/g,
      'socket.io endpoint': /["']\/socket\.io[^"'\s]*["']/g,
      'RTP data': /rtp.*?\d+\.?\d*|RTP.*?\d+\.?\d*/gi,
      'Skywind API': /skywind.*?api|api.*?skywind/gi,
      'fetch RTP': /fetch.*?rtp|rtp.*?fetch/gi
    };
    
    const findings = {};
    for (const [name, pattern] of Object.entries(patterns)) {
      const matches = result.body.match(pattern);
      if (matches) {
        findings[name] = [...new Set(matches)].slice(0, 5);
      }
    }
    
    if (Object.keys(findings).length > 0) {
      console.log('\n🎯 Findings:');
      for (const [name, matches] of Object.entries(findings)) {
        console.log(`  ${name}: ${matches.length} matches`);
        matches.slice(0, 3).forEach((match, i) => {
          const display = match.length > 100 ? match.substring(0, 100) + '...' : match;
          console.log(`    ${i+1}. ${display}`);
        });
        if (matches.length > 3) {
          console.log(`    ... and ${matches.length - 3} more`);
        }
      }
    } else {
      console.log('\n❌ No WebSocket/RTP patterns found');
    }
    
    // Look for specific event names
    const eventPatterns = [
      /\.on\(["']([^"']+)["']/g,
      /\.emit\(["']([^"']+)["']/g,
      /["']([^"']+)["']\s*:\s*function/g
    ];
    
    const events = new Set();
    for (const pattern of eventPatterns) {
      let match;
      while ((match = pattern.exec(result.body)) !== null) {
        events.add(match[1]);
      }
    }
    
    // Filter for potentially interesting events
    const interestingEvents = Array.from(events).filter(event => 
      event.includes('rtp') || 
      event.includes('RTP') ||
      event.includes('update') ||
      event.includes('data') ||
      event.includes('live') ||
      event.includes('game') ||
      event.includes('stat') ||
      event.includes('result')
    );
    
    if (interestingEvents.length > 0) {
      console.log('\n📢 Interesting event names found:');
      interestingEvents.slice(0, 10).forEach((event, i) => {
        console.log(`  ${i+1}. "${event}"`);
      });
      if (interestingEvents.length > 10) {
        console.log(`  ... and ${interestingEvents.length - 10} more`);
      }
    }
    
    return findings;
    
  } catch (error) {
    console.log(`❌ Error: ${error.message}`);
    return null;
  }
}

async function main() {
  console.log('🚀 Analyzing JavaScript bundles for WebSocket/RTP patterns\n');
  
  const sites = [
    {
      name: 'Princess Casino',
      url: 'https://www.princesscasino.ro/live-rtp',
      jsPath: '/_next/static/chunks/pages/live-rtp-7bc8c6e30c2a3648.js'
    },
    {
      name: 'Luck Casino',
      url: 'https://luck.com/live-rtp',
      jsPath: '/_next/static/chunks/pages/live-rtp-7a68c57fae6a3372.js'
    },
    {
      name: 'Cashpot',
      url: 'https://cashpot.ro/live-rtp',
      jsPath: '/_next/static/chunks/pages/live-rtp-ba4d975b168fce1d.js'
    }
  ];
  
  for (const site of sites) {
    console.log(`\n${'='.repeat(60)}`);
    console.log(`🌐 ${site.name}`);
    console.log(`📄 ${site.url}`);
    console.log(`${'='.repeat(60)}`);
    
    await analyzeJavaScript(site.jsPath, site.url);
    
    // Small delay
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  
  // Also check for common Skywind API endpoints
  console.log(`\n${'='.repeat(60)}`);
  console.log('🔍 Checking for Skywind API patterns');
  console.log(`${'='.repeat(60)}`);
  
  const skywindPatterns = [
    'https://api.skywindgroup.com',
    'https://api.skywind360.com',
    'https://ws.skywindgroup.com',
    'https://ws.skywind360.com',
    'wss://api.skywindgroup.com',
    'wss://api.skywind360.com'
  ];
  
  // Try to find these patterns by checking common endpoints
  const testEndpoints = [
    'https://api.skywindgroup.com/',
    'https://api.skywind360.com/',
    'https://ws.skywindgroup.com/',
    'https://ws.skywind360.com/'
  ];
  
  for (const endpoint of testEndpoints) {
    console.log(`\nTrying ${endpoint}...`);
    try {
      const result = await fetchUrl(endpoint);
      console.log(`  Status: ${result.status}`);
      console.log(`  Content-Type: ${result.headers['content-type'] || 'None'}`);
      if (result.body.length < 500) {
        console.log(`  Response: ${result.body}`);
      }
    } catch (error) {
      console.log(`  Error: ${error.message}`);
    }
    await new Promise(resolve => setTimeout(resolve, 500));
  }
}

main().catch(console.error);