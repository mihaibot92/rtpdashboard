import https from 'https';
import http from 'http';
import { URL } from 'url';

// Common RTP API patterns used by casinos
const RTP_API_PATTERNS = [
  // Skywind specific
  /skywind.*?rtp|rtp.*?skywind/gi,
  /api.*?rtp.*?json|json.*?rtp.*?api/gi,
  /live.*?rtp.*?data|data.*?rtp.*?live/gi,
  
  // Generic patterns
  /\/rtp\/?/gi,
  /\/live-rtp\/?/gi,
  /\/api\/rtp\/?/gi,
  /\/api\/live\/rtp\/?/gi,
  /\/data\/rtp\/?/gi,
  /\/games\/rtp\/?/gi,
  
  // File patterns
  /rtp\.json/gi,
  /live-rtp\.json/gi,
  /rtp-data\.json/gi,
  
  // Query parameter patterns
  /\?.*?rtp=/gi,
  /&.*?rtp=/gi
];

async function fetchPage(url) {
  return new Promise((resolve, reject) => {
    const parsedUrl = new URL(url);
    const protocol = parsedUrl.protocol === 'https:' ? https : http;
    
    const options = {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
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
      reject(new Error('Timeout'));
    });
  });
}

function extractApiEndpoints(html, baseUrl) {
  const endpoints = new Set();
  
  // Look for fetch/AJAX calls
  const fetchPatterns = [
    /fetch\(['"]([^'"]+)['"]/g,
    /axios\.(?:get|post|put|delete)\(['"]([^'"]+)['"]/g,
    /\.ajax\([^)]*url:\s*['"]([^'"]+)['"]/g,
    /XMLHttpRequest[^)]*open\([^,]*,['"]([^'"]+)['"]/g
  ];
  
  for (const pattern of fetchPatterns) {
    let match;
    while ((match = pattern.exec(html)) !== null) {
      endpoints.add(match[1]);
    }
  }
  
  // Look for JSON data URLs
  const jsonPattern = /['"](https?:\/\/[^'"]+\.json[^'"]*)['"]/g;
  let match;
  while ((match = jsonPattern.exec(html)) !== null) {
    endpoints.add(match[1]);
  }
  
  // Look for API patterns
  const apiPattern = /['"](https?:\/\/[^'"]+\/api\/[^'"]*)['"]/g;
  while ((match = apiPattern.exec(html)) !== null) {
    endpoints.add(match[1]);
  }
  
  // Convert relative URLs to absolute
  const absoluteEndpoints = [];
  const base = new URL(baseUrl);
  
  for (const endpoint of endpoints) {
    if (endpoint.startsWith('http')) {
      absoluteEndpoints.push(endpoint);
    } else if (endpoint.startsWith('/')) {
      absoluteEndpoints.push(base.origin + endpoint);
    } else {
      absoluteEndpoints.push(base.origin + '/' + endpoint);
    }
  }
  
  return absoluteEndpoints;
}

function filterRtpEndpoints(endpoints) {
  return endpoints.filter(endpoint => {
    const url = endpoint.toLowerCase();
    return url.includes('rtp') || 
           url.includes('skywind') ||
           url.includes('live') && (url.includes('data') || url.includes('api'));
  });
}

async function testEndpoint(endpoint) {
  console.log(`  Testing: ${endpoint}`);
  
  try {
    const result = await fetchPage(endpoint);
    
    if (result.status === 200) {
      const contentType = result.headers['content-type'] || '';
      
      if (contentType.includes('json')) {
        console.log(`    ✅ 200 JSON (${result.body.length} bytes)`);
        try {
          const data = JSON.parse(result.body);
          console.log(`    📊 JSON structure: ${Array.isArray(data) ? 'Array' : 'Object'}`);
          if (Array.isArray(data) && data.length > 0) {
            console.log(`    📊 Array length: ${data.length}`);
            console.log(`    📊 First item keys: ${Object.keys(data[0]).join(', ')}`);
          } else if (typeof data === 'object') {
            console.log(`    📊 Object keys: ${Object.keys(data).join(', ')}`);
          }
          
          // Check for RTP data
          const bodyStr = JSON.stringify(data).toLowerCase();
          if (bodyStr.includes('rtp') || bodyStr.includes('percentage') || bodyStr.includes('game')) {
            console.log(`    🎯 Contains RTP/game data`);
            
            // Show sample
            const sample = JSON.stringify(data, null, 2).substring(0, 500);
            console.log(`    📋 Sample:\n${sample}...`);
          }
        } catch (e) {
          console.log(`    ❌ Failed to parse JSON`);
        }
      } else if (contentType.includes('text/html')) {
        console.log(`    ⚠️  200 HTML (${result.body.length} bytes)`);
        // Check if it's a Socket.io response
        if (result.body.includes('socket.io') || result.body.startsWith('0') || result.body.startsWith('{')) {
          console.log(`    🔌 Possible Socket.io response`);
          console.log(`    📝 Response: ${result.body.substring(0, 200)}...`);
        }
      } else {
        console.log(`    ✅ 200 (${contentType}, ${result.body.length} bytes)`);
      }
    } else if (result.status === 404) {
      console.log(`    ❌ 404 Not Found`);
    } else if (result.status === 403 || result.status === 401) {
      console.log(`    🔒 ${result.status} Access denied`);
    } else {
      console.log(`    ⚠️  ${result.status} (${contentType})`);
    }
  } catch (error) {
    console.log(`    ❌ Error: ${error.message}`);
  }
}

async function analyzeWebsite(url) {
  console.log(`\n🔍 Analyzing: ${url}`);
  
  try {
    const page = await fetchPage(url);
    console.log(`✅ Page loaded: ${page.status}, ${page.body.length} bytes`);
    
    // Extract API endpoints
    const endpoints = extractApiEndpoints(page.body, url);
    console.log(`📊 Found ${endpoints.length} potential API endpoints`);
    
    // Filter for RTP-related endpoints
    const rtpEndpoints = filterRtpEndpoints(endpoints);
    console.log(`🎯 ${rtpEndpoints.length} RTP-related endpoints found`);
    
    if (rtpEndpoints.length > 0) {
      console.log('\n🔧 Testing RTP endpoints:');
      for (const endpoint of rtpEndpoints.slice(0, 10)) { // Limit to 10
        await testEndpoint(endpoint);
        await new Promise(resolve => setTimeout(resolve, 500)); // Rate limiting
      }
    }
    
    // Also check common Skywind RTP endpoints
    console.log('\n🔧 Checking common Skywind RTP patterns:');
    const base = new URL(url);
    const commonSkywindPaths = [
      '/api/rtp',
      '/api/live-rtp',
      '/api/games/rtp',
      '/rtp/api',
      '/live-rtp/api',
      '/data/rtp.json',
      '/data/live-rtp.json',
      '/games/rtp.json'
    ];
    
    for (const path of commonSkywindPaths) {
      const endpoint = base.origin + path;
      await testEndpoint(endpoint);
      await new Promise(resolve => setTimeout(resolve, 300));
    }
    
    return rtpEndpoints;
    
  } catch (error) {
    console.log(`❌ Error: ${error.message}`);
    return [];
  }
}

async function main() {
  console.log('🚀 RTP API Endpoint Finder\n');
  
  const websites = [
    'https://www.princesscasino.ro/live-rtp',
    'https://luck.com/live-rtp',
    'https://cashpot.ro/live-rtp'
  ];
  
  const allEndpoints = [];
  
  for (const website of websites) {
    console.log(`${'='.repeat(70)}`);
    const endpoints = await analyzeWebsite(website);
    allEndpoints.push(...endpoints);
    console.log(`${'='.repeat(70)}\n`);
  }
  
  // Summary
  console.log('📊 SUMMARY OF FINDINGS');
  console.log('='.repeat(70));
  
  if (allEndpoints.length > 0) {
    console.log(`Found ${allEndpoints.length} RTP-related endpoints:`);
    const uniqueEndpoints = [...new Set(allEndpoints)];
    uniqueEndpoints.forEach((endpoint, i) => {
      console.log(`  ${i+1}. ${endpoint}`);
    });
  } else {
    console.log('❌ No RTP API endpoints found');
    console.log('\n💡 Suggestions:');
    console.log('  1. The RTP data might be loaded via WebSocket/Socket.io');
    console.log('  2. Check browser developer tools Network tab for real-time requests');
    console.log('  3. The data might be embedded in the initial page load');
    console.log('  4. Try inspecting the JavaScript bundles more thoroughly');
  }
}

main().catch(console.error);