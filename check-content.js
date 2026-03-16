import https from 'https';
import http from 'http';
import { URL } from 'url';

async function fetchWithFullResponse(url) {
  return new Promise((resolve, reject) => {
    const parsedUrl = new URL(url);
    const protocol = parsedUrl.protocol === 'https:' ? https : http;
    
    const options = {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5',
        'Accept-Encoding': 'identity', // Don't accept compression to see raw content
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

async function checkContent() {
  const websites = [
    'https://www.princesscasino.ro/live-rtp',
    'https://luck.com/live-rtp',
    'https://cashpot.ro/live-rtp'
  ];
  
  for (const website of websites) {
    console.log(`\n=== Checking ${website} ===`);
    try {
      const result = await fetchWithFullResponse(website);
      console.log(`Status: ${result.status}`);
      console.log(`Content-Type: ${result.headers['content-type']}`);
      console.log(`Content-Length: ${result.body.length}`);
      
      // Show first 2000 characters
      console.log('\nFirst 2000 chars of body:');
      console.log(result.body.substring(0, 2000));
      
      // Check for common patterns
      if (result.body.includes('<iframe')) {
        console.log('\nContains iframe(s)');
        const iframeRegex = /<iframe[^>]*src=["']([^"']+)["'][^>]*>/gi;
        let iframeMatch;
        while ((iframeMatch = iframeRegex.exec(result.body)) !== null) {
          console.log(`Iframe src: ${iframeMatch[1]}`);
        }
      }
      
      if (result.body.includes('skywind') || result.body.includes('Skywind')) {
        console.log('\nContains "skywind" reference');
      }
      
      if (result.body.includes('RTP') || result.body.includes('rtp')) {
        console.log('\nContains "RTP" reference');
      }
      
    } catch (error) {
      console.log(`Error: ${error.message}`);
    }
  }
}

checkContent().catch(console.error);