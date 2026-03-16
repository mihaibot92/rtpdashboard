import https from 'https';
import http from 'http';
import { URL } from 'url';

async function fetchWithInspection(url) {
  return new Promise((resolve, reject) => {
    const parsedUrl = new URL(url);
    const protocol = parsedUrl.protocol === 'https:' ? https : http;
    
    const options = {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5',
        'Accept-Encoding': 'identity',
        'Connection': 'keep-alive'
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
    req.setTimeout(15000, () => {
      req.destroy();
      reject(new Error(`Timeout fetching ${url}`));
    });
  });
}

function extractScripts(html) {
  const scripts = [];
  
  // Extract script tags with src
  const srcRegex = /<script[^>]*src=["']([^"']+)["'][^>]*>/gi;
  let match;
  while ((match = srcRegex.exec(html)) !== null) {
    scripts.push({
      type: 'external',
      src: match[1]
    });
  }
  
  // Extract inline scripts
  const inlineRegex = /<script[^>]*>([\s\S]*?)<\/script>/gi;
  while ((match = inlineRegex.exec(html)) !== null) {
    if (match[1].trim().length > 0) {
      scripts.push({
        type: 'inline',
        content: match[1].substring(0, 500) + (match[1].length > 500 ? '...' : '')
      });
    }
  }
  
  return scripts;
}

function extractJsonLd(html) {
  const jsonLdRegex = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/gi;
  const results = [];
  let match;
  while ((match = jsonLdRegex.exec(html)) !== null) {
    try {
      const json = JSON.parse(match[1]);
      results.push(json);
    } catch (e) {
      // Ignore parse errors
    }
  }
  return results;
}

function findWebSocketUrls(html) {
  const patterns = [
    /["'](wss?:\/\/[^"'\s]+)["']/gi,
    /io\.connect\(["']([^"']+)["']/gi,
    /new WebSocket\(["']([^"']+)["']/gi,
    /socket\.io\/["']([^"']+)["']/gi,
    /["'](\/socket\.io[^"'\s]*)["']/gi
  ];
  
  const found = [];
  patterns.forEach(pattern => {
    const matches = html.match(pattern);
    if (matches) {
      matches.forEach(match => {
        // Extract the URL from the match
        const urlMatch = match.match(/(wss?:\/\/[^"'\s]+|\/socket\.io[^"'\s]*)/i);
        if (urlMatch) {
          found.push(urlMatch[1]);
        }
      });
    }
  });
  
  return [...new Set(found)];
}

function findApiEndpoints(html) {
  const patterns = [
    /["'](https?:\/\/[^"'\s]+\/api\/[^"'\s]*)["']/gi,
    /["'](\/api\/[^"'\s]*)["']/gi,
    /["'](https?:\/\/[^"'\s]+\.json[^"'\s]*)["']/gi,
    /["'](\/json\/[^"'\s]*)["']/gi,
    /fetch\(["']([^"']+)["']/gi,
    /axios\.(?:get|post|put|delete)\(["']([^"']+)["']/gi
  ];
  
  const found = [];
  patterns.forEach(pattern => {
    const matches = html.match(pattern);
    if (matches) {
      matches.forEach(match => {
        // Extract the URL from the match
        const urlMatch = match.match(/(https?:\/\/[^"'\s]+|\/[^"'\s]*)/i);
        if (urlMatch) {
          found.push(urlMatch[1]);
        }
      });
    }
  });
  
  return [...new Set(found)];
}

async function analyzeWebsite(url) {
  console.log(`\n🔍 Analyzing ${url}`);
  
  try {
    const result = await fetchWithInspection(url);
    console.log(`✅ Status: ${result.status}`);
    console.log(`📄 Content-Type: ${result.headers['content-type']}`);
    console.log(`📊 Size: ${result.body.length} bytes`);
    
    // Extract scripts
    const scripts = extractScripts(result.body);
    console.log(`\n📜 Found ${scripts.length} script tags:`);
    
    const externalScripts = scripts.filter(s => s.type === 'external');
    const inlineScripts = scripts.filter(s => s.type === 'inline');
    
    console.log(`  - ${externalScripts.length} external scripts`);
    console.log(`  - ${inlineScripts.length} inline scripts`);
    
    // Show interesting external scripts
    const interestingScripts = externalScripts.filter(s => 
      s.src.includes('socket') || 
      s.src.includes('ws') || 
      s.src.includes('io') ||
      s.src.includes('rtp') ||
      s.src.includes('live') ||
      s.src.includes('skywind')
    );
    
    if (interestingScripts.length > 0) {
      console.log('\n🎯 Potentially interesting scripts:');
      interestingScripts.forEach((script, i) => {
        console.log(`  ${i+1}. ${script.src}`);
      });
    }
    
    // Find WebSocket URLs
    const wsUrls = findWebSocketUrls(result.body);
    if (wsUrls.length > 0) {
      console.log('\n🔌 Found WebSocket/Socket.io URLs:');
      wsUrls.forEach((url, i) => {
        console.log(`  ${i+1}. ${url}`);
      });
    }
    
    // Find API endpoints
    const apiEndpoints = findApiEndpoints(result.body);
    if (apiEndpoints.length > 0) {
      console.log('\n🌐 Found API endpoints:');
      apiEndpoints.slice(0, 10).forEach((endpoint, i) => {
        console.log(`  ${i+1}. ${endpoint}`);
      });
      if (apiEndpoints.length > 10) {
        console.log(`  ... and ${apiEndpoints.length - 10} more`);
      }
    }
    
    // Extract JSON-LD
    const jsonLd = extractJsonLd(result.body);
    if (jsonLd.length > 0) {
      console.log(`\n📋 Found ${jsonLd.length} JSON-LD blocks`);
    }
    
    // Check for Skywind references
    const skywindRefs = result.body.match(/skywind/gi) || [];
    if (skywindRefs.length > 0) {
      console.log(`\n🎰 Found ${skywindRefs.length} Skywind references`);
    }
    
    // Check for RTP data patterns
    const rtpPatterns = [
      /RTP.*?\d+\.?\d*%/gi,
      /rtp.*?\d+\.?\d*%/gi,
      /["']rtp["'].*?:.*?\d+/gi,
      /["']RTP["'].*?:.*?\d+/gi
    ];
    
    const rtpMatches = [];
    rtpPatterns.forEach(pattern => {
      const matches = result.body.match(pattern);
      if (matches) {
        rtpMatches.push(...matches);
      }
    });
    
    if (rtpMatches.length > 0) {
      console.log(`\n💰 Found ${rtpMatches.length} RTP-related patterns:`);
      const uniqueMatches = [...new Set(rtpMatches)].slice(0, 5);
      uniqueMatches.forEach((match, i) => {
        console.log(`  ${i+1}. ${match.substring(0, 100)}${match.length > 100 ? '...' : ''}`);
      });
    }
    
    return {
      url,
      status: result.status,
      scripts: externalScripts.map(s => s.src),
      wsUrls,
      apiEndpoints,
      hasSkywind: skywindRefs.length > 0,
      rtpPatterns: rtpMatches.length > 0
    };
    
  } catch (error) {
    console.log(`❌ Error: ${error.message}`);
    return {
      url,
      error: error.message
    };
  }
}

async function main() {
  console.log('🚀 Starting deep analysis of RTP websites...\n');
  
  const websites = [
    'https://www.princesscasino.ro/live-rtp',
    'https://luck.com/live-rtp', 
    'https://cashpot.ro/live-rtp'
  ];
  
  const results = [];
  for (const website of websites) {
    const result = await analyzeWebsite(website);
    results.push(result);
    
    // Small delay between requests
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  
  console.log('\n' + '='.repeat(60));
  console.log('📊 ANALYSIS SUMMARY');
  console.log('='.repeat(60));
  
  results.forEach((result, i) => {
    console.log(`\n${i+1}. ${result.url}`);
    if (result.error) {
      console.log(`   ❌ ${result.error}`);
    } else {
      console.log(`   ✅ Status: ${result.status}`);
      console.log(`   🔌 WebSockets: ${result.wsUrls.length}`);
      console.log(`   🌐 API endpoints: ${result.apiEndpoints.length}`);
      console.log(`   📜 Scripts: ${result.scripts.length}`);
      console.log(`   🎰 Skywind: ${result.hasSkywind ? 'Yes' : 'No'}`);
      console.log(`   💰 RTP patterns: ${result.rtpPatterns ? 'Yes' : 'No'}`);
      
      if (result.wsUrls.length > 0) {
        console.log(`   🔗 WebSocket URLs:`);
        result.wsUrls.forEach(url => console.log(`     - ${url}`));
      }
    }
  });
}

main().catch(console.error);