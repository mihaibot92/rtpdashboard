import https from 'https';
import { nowIso } from '../../lib/utils.js';

function fetch(url) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: { 'User-Agent': 'Mozilla/5.0 RTP Monitor MVP' } }, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => resolve({ status: res.statusCode, body: data }));
    }).on('error', reject);
  });
}

export class SkywindLiveProbeSource {
  constructor() {
    this.sourceKey = 'live-skywind-probe';
    this.label = 'Skywind Live Probe';
    this.kind = 'http-probe';
  }

  async collect() {
    const homepage = await fetch('https://www.skywindgroup.com/');
    const metric = homepage.body.length || 0;
    return [{
      sourceKey: this.sourceKey,
      casinoSlug: 'skywind-group',
      casinoName: 'Skywind Group',
      gameSlug: 'homepage-probe',
      gameName: 'Homepage Probe',
      bucketKey: 'default',
      bucketName: 'Default',
      value: Number((metric / 1000).toFixed(2)),
      observedAt: nowIso()
    }];
  }

  getStatus() {
    return {
      sourceKey: this.sourceKey,
      label: this.label,
      kind: this.kind
    };
  }
}
