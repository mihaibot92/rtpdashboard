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

function extractInitialData(html) {
  console.log('🔍 Extracting initial data from page...');
  
  // Look for __NEXT_DATA__ script (Next.js)
  const nextDataRegex = /<script[^>]*id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/i;
  const nextDataMatch = html.match(nextDataRegex);
  
  if (nextDataMatch) {
    console.log('✅ Found __NEXT_DATA__ script');
    try {
      const data = JSON.parse(nextDataMatch[1]);
      console.log(`📊 Next.js data structure:`);
      console.log(`  - Type: ${data.type || 'Unknown'}`);
      console.log(`  - Props keys: ${Object.keys(data.props || {}).join(', ')}`);
      
      // Look for RTP data in props
      const searchForRtp = (obj, path = '') => {
        if (typeof obj !== 'object' || obj === null) return;
        
        for (const [key, value] of Object.entries(obj)) {
          const currentPath = path ? `${path}.${key}` : key;
          
          if (key.toLowerCase().includes('rtp') || 
              (typeof value === 'string' && value.toLowerCase().includes('rtp'))) {
            console.log(`  🎯 RTP found at: ${currentPath}`);
            if (typeof value === 'object') {
              console.log(`     Type: ${Array.isArray(value) ? 'Array' : 'Object'}`);
              if (Array.isArray(value) && value.length > 0) {
                console.log(`     Length: ${value.length}`);
                console.log(`     First item: ${JSON.stringify(value[0]).substring(0, 200)}...`);
              }
            }
          }
          
          // Recursively search
          if (typeof value === 'object' && value !== null) {
            searchForRtp(value, currentPath);
          }
        }
      };
      
      searchForRtp(data);
      
      return data;
    } catch (e) {
      console.log('❌ Failed to parse __NEXT_DATA__ JSON');
    }
  } else {
    console.log('❌ No __NEXT_DATA__ script found');
  }
  
  // Look for other data scripts
  console.log('\n🔍 Looking for other data scripts...');
  const scriptRegex = /<script[^>]*>([\s\S]*?)<\/script>/gi;
  let match;
  const dataScripts = [];
  
  while ((match = scriptRegex.exec(html)) !== null) {
    const content = match[1];
    // Check if it contains data (not just code)
    if (content.includes('{') && content.includes('}') && 
        (content.includes('RTP') || content.includes('rtp') || 
         content.includes('game') || content.includes('data'))) {
      dataScripts.push(content.substring(0, 500) + (content.length > 500 ? '...' : ''));
    }
  }
  
  if (dataScripts.length > 0) {
    console.log(`✅ Found ${dataScripts.length} data scripts`);
    dataScripts.forEach((script, i) => {
      console.log(`\n📜 Script ${i+1}:`);
      console.log(script);
    });
  }
  
  // Look for inline JSON data
  console.log('\n🔍 Looking for inline JSON data...');
  const jsonRegex = /({[^}]*rtp[^}]*}|\[[^\]]*rtp[^\]]*\])/gi;
  const jsonMatches = html.match(jsonRegex) || [];
  
  if (jsonMatches.length > 0) {
    console.log(`✅ Found ${jsonMatches.length} JSON-like strings with RTP`);
    jsonMatches.slice(0, 5).forEach((jsonStr, i) => {
      console.log(`\n📋 JSON ${i+1}:`);
      console.log(jsonStr.substring(0, 300) + (jsonStr.length > 300 ? '...' : ''));
    });
  }
  
  return null;
}

function analyzeSkywindReferences(html) {
  console.log('\n🔍 Analyzing Skywind references...');
  
  // Count Skywind mentions
  const skywindRegex = /skywind/gi;
  const skywindMatches = html.match(skywindRegex) || [];
  console.log(`📊 Found ${skywindMatches.length} Skywind references`);
  
  // Look for Skywind API endpoints
  const apiRegex = /https?:\/\/[^"'\s]*skywind[^"'\s]*\/api[^"'\s]*/gi;
  const apiMatches = html.match(apiRegex) || [];
  
  if (apiMatches.length > 0) {
    console.log(`🎯 Found ${apiMatches.length} Skywind API endpoints:`);
    apiMatches.forEach((endpoint, i) => {
      console.log(`  ${i+1}. ${endpoint}`);
    });
  }
  
  // Look for Skywind game data
  const gameDataRegex = /game[^}]*skywind|skywind[^}]*game/gi;
  const gameDataMatches = html.match(gameDataRegex) || [];
  
  if (gameDataMatches.length > 0) {
    console.log(`🎮 Found ${gameDataMatches.length} Skywind game references`);
    gameDataMatches.slice(0, 5).forEach((match, i) => {
      console.log(`  ${i+1}. ${match.substring(0, 100)}...`);
    });
  }
}

async function testSkywindApi() {
  console.log('\n🔧 Testing Skywind API endpoints...');
  
  // Based on earlier findings
  const endpoints = [
    'https://cdn.skywind360.com/princess-casino/FE/Thumbnails_format/svg_thumbnails.json',
    'https://cdn.skywind360.com/assets/FE/Thumbnails_format/svg_thumbnails.json'
  ];
  
  for (const endpoint of endpoints) {
    console.log(`\n🔍 Testing: ${endpoint}`);
    try {
      const result = await fetchPage(endpoint);
      if (result.status === 200) {
        console.log(`✅ Status: ${result.status}`);
        try {
          const data = JSON.parse(result.body);
          console.log(`📊 Data type: ${Array.isArray(data) ? 'Array' : 'Object'}`);
          
          if (Array.isArray(data)) {
            console.log(`📊 Array length: ${data.length}`);
            if (data.length > 0 && typeof data[0] === 'object') {
              console.log(`📊 First item keys: ${Object.keys(data[0]).join(', ')}`);
            }
          } else {
            console.log(`📊 Object keys: ${Object.keys(data).join(', ')}`);
            // Check if it contains game IDs
            if (data.ids && Array.isArray(data.ids)) {
              console.log(`🎯 Contains ${data.ids.length} game IDs`);
              console.log(`📋 Sample IDs: ${data.ids.slice(0, 5).join(', ')}...`);
            }
          }
        } catch (e) {
          console.log(`❌ Failed to parse JSON: ${e.message}`);
        }
      } else {
        console.log(`❌ Status: ${result.status}`);
      }
    } catch (error) {
      console.log(`❌ Error: ${error.message}`);
    }
  }
}

async function analyzeWebsite(url) {
  console.log(`\n${'='.repeat(70)}`);
  console.log(`🌐 Analyzing: ${url}`);
  console.log(`${'='.repeat(70)}`);
  
  try {
    const page = await fetchPage(url);
    console.log(`✅ Page loaded: ${page.status}, ${page.body.length} bytes`);
    
    // Extract initial data
    const initialData = extractInitialData(page.body);
    
    // Analyze Skywind references
    analyzeSkywindReferences(page.body);
    
    // Test Skywind API
    await testSkywindApi();
    
    return { success: true, initialData };
    
  } catch (error) {
    console.log(`❌ Error: ${error.message}`);
    return { success: false, error: error.message };
  }
}

async function main() {
  console.log('🚀 Page Data Analysis for RTP Websites\n');
  
  const websites = [
    'https://www.princesscasino.ro/live-rtp',
    'https://luck.com/live-rtp',
    'https://cashpot.ro/live-rtp'
  ];
  
  const results = [];
  
  for (const website of websites) {
    const result = await analyzeWebsite(website);
    results.push({ website, ...result });
    
    // Delay between requests
    await new Promise(resolve => setTimeout(resolve, 2000));
  }
  
  // Summary
  console.log('\n' + '='.repeat(70));
  console.log('📊 ANALYSIS SUMMARY');
  console.log('='.repeat(70));
  
  results.forEach((result, i) => {
    console.log(`\n${i+1}. ${result.website}`);
    console.log(`   Status: ${result.success ? '✅ Success' : '❌ Failed'}`);
    if (result.error) {
      console.log(`   Error: ${result.error}`);
    }
  });
  
  console.log('\n💡 Key Findings:');
  console.log('   1. All sites use Next.js (React framework)');
  console.log('   2. Skywind CDN endpoints provide game thumbnail IDs');
  console.log('   3. RTP data is likely loaded dynamically via API/WebSocket');
  console.log('   4. Socket.io endpoints exist but require authentication');
  console.log('   5. Need to inspect actual network traffic in browser');
}

main().catch(console.error);