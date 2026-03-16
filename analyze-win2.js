import https from 'https';
import http from 'http';
import { URL } from 'url';

async function fetchPage(url) {
  return new Promise((resolve, reject) => {
    const parsedUrl = new URL(url);
    const protocol = parsedUrl.protocol === 'https:' ? https : http;
    
    const options = {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'ro-RO,ro;q=0.9,en-US;q=0.8,en;q=0.7',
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
    req.setTimeout(15000, () => {
      req.destroy();
      reject(new Error('Timeout'));
    });
  });
}

function analyzePageStructure(html) {
  console.log('🔍 Analyzing page structure...');
  
  // Check for React/Next.js patterns
  if (html.includes('__win2_f') || html.includes('self.__win2_f')) {
    console.log('✅ Uses custom React hydration (__win2_f)');
  }
  
  if (html.includes('data-dgst="BAILOUT_TO_CLIENT_SIDE_RENDERING"')) {
    console.log('✅ Next.js client-side rendering bailout detected');
  }
  
  // Look for API endpoints in scripts
  const scriptRegex = /<script[^>]*>([\s\S]*?)<\/script>/gi;
  let match;
  const apiPatterns = [
    /https?:\/\/[^"'\s]*\/api[^"'\s]*/gi,
    /https?:\/\/[^"'\s]*\/ws[^"'\s]*/gi,
    /https?:\/\/[^"'\s]*\/socket[^"'\s]*/gi,
    /https?:\/\/[^"'\s]*\/rtp[^"'\s]*/gi,
    /wss?:\/\/[^"'\s]*/gi
  ];
  
  const foundEndpoints = new Set();
  
  while ((match = scriptRegex.exec(html)) !== null) {
    const content = match[1];
    apiPatterns.forEach(pattern => {
      const matches = content.match(pattern) || [];
      matches.forEach(endpoint => foundEndpoints.add(endpoint));
    });
  }
  
  // Also check in HTML body
  apiPatterns.forEach(pattern => {
    const matches = html.match(pattern) || [];
    matches.forEach(endpoint => foundEndpoints.add(endpoint));
  });
  
  if (foundEndpoints.size > 0) {
    console.log(`🎯 Found ${foundEndpoints.size} potential API/WebSocket endpoints:`);
    Array.from(foundEndpoints).forEach((endpoint, i) => {
      console.log(`  ${i+1}. ${endpoint}`);
    });
  } else {
    console.log('❌ No obvious API endpoints found in page source');
  }
  
  // Check for authentication patterns
  const authPatterns = [
    /token/i,
    /auth/i,
    /session/i,
    /cookie/i,
    /jwt/i,
    /bearer/i
  ];
  
  const authMatches = [];
  authPatterns.forEach(pattern => {
    const matches = html.match(pattern) || [];
    if (matches.length > 0) {
      authMatches.push({ pattern: pattern.source, count: matches.length });
    }
  });
  
  if (authMatches.length > 0) {
    console.log('\n🔐 Authentication patterns found:');
    authMatches.forEach(({ pattern, count }) => {
      console.log(`  - ${pattern}: ${count} occurrences`);
    });
  }
  
  // Check for data loading patterns
  console.log('\n📊 Data loading patterns:');
  
  if (html.includes('fetch(') || html.includes('axios') || html.includes('.get(')) {
    console.log('✅ Uses fetch/axios for data loading');
  }
  
  if (html.includes('useEffect') || html.includes('useState') || html.includes('React')) {
    console.log('✅ React hooks detected');
  }
  
  if (html.includes('WebSocket') || html.includes('new WebSocket')) {
    console.log('✅ WebSocket usage detected');
  }
  
  if (html.includes('socket.io') || html.includes('io(')) {
    console.log('✅ Socket.io usage detected');
  }
  
  // Look for game provider references
  const providers = ['skywind', 'pragmatic', 'evolution', 'netent', 'playtech', 'microgaming'];
  providers.forEach(provider => {
    if (html.toLowerCase().includes(provider)) {
      console.log(`🎮 ${provider.charAt(0).toUpperCase() + provider.slice(1)} game provider referenced`);
    }
  });
}

function extractScriptUrls(html) {
  console.log('\n📜 Extracting script URLs...');
  const scriptSrcRegex = /<script[^>]*src=["']([^"']+)["'][^>]*>/gi;
  let match;
  const scripts = [];
  
  while ((match = scriptSrcRegex.exec(html)) !== null) {
    scripts.push(match[1]);
  }
  
  console.log(`Found ${scripts.length} script tags`);
  
  // Look for RTP/page-specific scripts
  const rtpScripts = scripts.filter(url => 
    url.includes('live-rtp') || url.includes('rtp') || 
    url.includes('page-') || url.includes('chunk')
  );
  
  if (rtpScripts.length > 0) {
    console.log('\n🎯 RTP/page-specific scripts:');
    rtpScripts.forEach((url, i) => {
      console.log(`  ${i+1}. ${url}`);
    });
  }
  
  return scripts;
}

async function analyzeWin2() {
  const url = 'https://www.win2.ro/live-rtp';
  console.log(`\n${'='.repeat(70)}`);
  console.log(`🌐 Analyzing: ${url}`);
  console.log(`${'='.repeat(70)}`);
  
  try {
    const page = await fetchPage(url);
    console.log(`✅ Page loaded: ${page.status}, ${page.body.length} bytes`);
    
    // Analyze structure
    analyzePageStructure(page.body);
    
    // Extract scripts
    const scripts = extractScriptUrls(page.body);
    
    // Check for CDN patterns
    console.log('\n📦 Asset/CDN patterns:');
    const assetPatterns = [
      /https?:\/\/assets\.win2\.ro/gi,
      /https?:\/\/img\.win2\.ro/gi,
      /https?:\/\/go\.win2\.ro/gi
    ];
    
    assetPatterns.forEach(pattern => {
      const matches = page.body.match(pattern) || [];
      if (matches.length > 0) {
        console.log(`  - ${pattern.source}: ${matches.length} occurrences`);
      }
    });
    
    return { success: true, scripts };
    
  } catch (error) {
    console.log(`❌ Error: ${error.message}`);
    return { success: false, error: error.message };
  }
}

// Run analysis
analyzeWin2().catch(console.error);