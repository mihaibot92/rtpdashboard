import puppeteer from 'puppeteer-core';
import { nowIso } from '../../lib/utils.js';

function slugify(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'unknown';
}

const CHROME_PATH = process.env.CHROME_PATH || '/usr/bin/chromium-browser';

class BrowserLiveRtpSource {
  constructor({ sourceKey, label, casinoSlug, casinoName, url, selectors = {}, pollIntervalMs = 120000, meta = {} }) {
    this.sourceKey = sourceKey;
    this.label = label;
    this.kind = 'browser-live-rtp';
    this.casinoSlug = casinoSlug;
    this.casinoName = casinoName;
    this.url = url;
    this.selectors = selectors;
    this.pollIntervalMs = pollIntervalMs;
    this.meta = meta;
    this.browser = null;
    this.page = null;
    this.timer = null;
    this.lastSuccessAt = null;
    this.lastError = null;
    this.stopped = false;
  }

  async ensureBrowser() {
    if (this.browser) return;
    
    this.browser = await puppeteer.launch({
      executablePath: CHROME_PATH,
      headless: 'new',
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu',
        '--disable-web-security'
      ],
      defaultViewport: { width: 1920, height: 2400 }
    });
    
    this.page = await this.browser.newPage();
    await this.page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36');
  }

  async start(emit) {
    if (this.stopped) return;
    try {
      await this.ensureBrowser();
      
      this.timer = setInterval(async () => {
        const items = await this.collect();
        if (items.length > 0) emit(items);
      }, this.pollIntervalMs);
      
      const items = await this.collect();
      if (items.length > 0) emit(items);
    } catch (err) {
      this.lastError = err.message;
      console.error(`[${this.sourceKey}] Start error:`, err.message);
    }
  }

  async collect() {
    if (this.stopped) return [];
    
    await this.ensureBrowser();
    
    const observedAt = nowIso();
    const items = [];
    
    try {
      await this.page.goto(this.url, { waitUntil: 'networkidle2', timeout: 90000 });
      await new Promise(r => setTimeout(r, 5000));
      
      const games = await this.page.evaluate(() => {
        const results = [];
        const seen = new Set();
        const bodyText = document.body.innerText;
        const regex = /([A-Za-z0-9\s\-\u0100-\u017F]{2,60})\s+(\d{2,3}(?:\.\d+)?)\s*%/g;
        let match;
        while ((match = regex.exec(bodyText)) !== null) {
          const name = match[1].trim();
          const rtp = parseFloat(match[2]);
          if (name.length > 2 && rtp >= 30 && rtp <= 150 && !seen.has(name)) {
            seen.add(name);
            results.push({ gameName: name.substring(0, 100), rtp });
          }
        }
        return results;
      });
      
      console.log(`[${this.sourceKey}] Found ${games.length} games`);
      
      for (const game of games) {
        const value = Number(game.rtp);
        if (!Number.isFinite(value)) continue;
        
        items.push({
          sourceKey: this.sourceKey,
          casinoSlug: this.casinoSlug,
          casinoName: this.casinoName,
          gameSlug: slugify(game.gameName),
          gameName: game.gameName,
          bucketKey: 'Hot',
          bucketName: 'Hot',
          value: Number(value.toFixed(2)),
          observedAt
        });
      }
      
      this.lastSuccessAt = observedAt;
      this.lastError = null;
    } catch (err) {
      this.lastError = err.message;
      console.error(`[${this.sourceKey}] Collect error:`, err.message);
    }
    
    if (items.length > 0) {
      console.log(`[${this.sourceKey}] Emitting ${items.length} items`);
    }
    
    return items;
  }

  async stop() {
    this.stopped = true;
    if (this.timer) clearInterval(this.timer);
    if (this.page) await this.page.close().catch(() => {});
    if (this.browser) await this.browser.close().catch(() => {});
  }

  getStatus() {
    return {
      sourceKey: this.sourceKey,
      label: this.label,
      kind: this.kind,
      lastSuccessAt: this.lastSuccessAt,
      lastError: this.lastError,
      stopped: this.stopped
    };
  }
}

export { BrowserLiveRtpSource };
