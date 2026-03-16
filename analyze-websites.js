import https from 'https';
import http from 'http';
import { URL } from 'url';

const websites = [
  'https://www.princesscasino.ro/live-rtp',
  'https://luck.com/live-rtp',
  'https://cashpot.ro/live-rtp'
];

async function fetchWebsite(url) {
  return new Promise((resolve, reject) => {
    const parsedUrl = new URL(url);
    const protocol = parsedUrl.protocol === 'https:' ? https : http;
    
    const options = {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5',
        'Accept-Encoding': 'gzip, deflate, br',
        'Connection': 'keep-alive',
        'Upgrade-Insecure-Requests': '1',
        'Sec-Fetch-Dest': 'document',
        'Sec-Fetch-Mode': 'navigate',
        'Sec-Fetch-Site': 'none',
        'Sec-Fetch-User': '?1',
        'Cache-Control': 'max-age=0'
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
          body: data,
          redirected: res.headers.location ? true : false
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

async function analyzeWebsite(url) {
  console.log(`\n=== Analyzing ${url} ===`);
  
  try {
    const result = await fetchWebsite(url);
    console.log(`Status: ${result.status}`);
    console.log(`Content-Type: ${result.headers['content-type']}`);
    console.log(`Content-Length: ${result.body.length}`);
    
    // Check for websocket/socket.io references
    const wsPatterns = [
      /ws[s]?:\/\/[^"'\s]+/gi,
      /socket\.io[^"'\s]*/gi,
      /WebSocket/gi,
      /io\.connect\(/gi,
      /new WebSocket\(/gi,
      /wss?:/gi
    ];
    
    const foundPatterns = [];
    wsPatterns.forEach(pattern => {
      const matches = result.body.match(pattern);
      if (matches) {
        foundPatterns.push(...matches);
      }
    });
    
    if (foundPatterns.length > 0) {
      console.log(`Found WebSocket/Socket.io references (${foundPatterns.length}):`);
      const unique = [...new Set(foundPatterns)].slice(0, 10);
      unique.forEach(pattern => console.log(`  - ${pattern}`));
    } else {
      console.log('No WebSocket/Socket.io references found');
    }
    
    // Check for JavaScript files that might contain socket logic
    const scriptPattern = /<script[^>]*src=["']([^"']+)["'][^>]*>/gi;
    const scripts = [];
    let match;
    while ((match = scriptPattern.exec(result.body)) !== null) {
      scripts.push(match[1]);
    }
    
    console.log(`Found ${scripts.length} script tags`);
    
    // Filter for potentially interesting scripts
    const interestingScripts = scripts.filter(script => 
      script.includes('socket') || 
      script.includes('ws') || 
      script.includes('io') ||
      script.includes('rtp') ||
      script.includes('live')
    );
    
    if (interestingScripts.length > 0) {
      console.log('Potentially interesting scripts:');
      interestingScripts.forEach(script => console.log(`  - ${script}`));
    }
    
    // Look for JSON data or API endpoints
    const jsonPattern = /https?:\/\/[^"'\s]+\.json[^"'\s]*/gi;
    const jsonEndpoints = result.body.match(jsonPattern) || [];
    
    const apiPattern = /https?:\/\/[^"'\s]+\/api\/[^"'\s]*/gi;
    const apiEndpoints = result.body.match(apiPattern) || [];
    
    const allEndpoints = [...jsonEndpoints, ...apiEndpoints];
    if (allEndpoints.length > 0) {
      console.log('Found potential API endpoints:');
      const uniqueEndpoints = [...new Set(allEndpoints)].slice(0, 10);
      uniqueEndpoints.forEach(endpoint => console.log(`  - ${endpoint}`));
    }
    
    return {
      url,
      status: result.status,
      hasWebSocket: foundPatterns.length > 0,
      scripts: interestingScripts,
      endpoints: allEndpoints
    };
    
  } catch (error) {
    console.log(`Error: ${error.message}`);
    return {
      url,
      error: error.message
    };
  }
}

async function main() {
  console.log('Starting analysis of RTP websites...');
  
  const results = [];
  for (const website of websites) {
    const result = await analyzeWebsite(website);
    results.push(result);
  }
  
  console.log('\n=== Summary ===');
  results.forEach(result => {
    if (result.error) {
      console.log(`${result.url}: ERROR - ${result.error}`);
    } else {
      console.log(`${result.url}: ${result.status} ${result.hasWebSocket ? 'HAS WebSocket' : 'No WebSocket'}`);
    }
  });
}

main().catch(console.error);