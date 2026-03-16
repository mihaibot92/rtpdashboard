import { nowIso } from '../../lib/utils.js';

const GAMES = [
  ['book-of-fortune', 'Book of Fortune'],
  ['wild-respin', 'Wild Respin'],
  ['royal-dragon', 'Royal Dragon']
];

export class MockSource {
  constructor({ sourceKey, label, bias = 0 }) {
    this.sourceKey = sourceKey;
    this.label = label;
    this.kind = 'mock';
    this.bias = bias;
  }

  async collect() {
    const observedAt = nowIso();
    const casinoName = this.label.replace(/^Mock /, '');
    const casinoSlug = this.sourceKey.replace(/^mock-/, '');

    return GAMES.map(([gameSlug, gameName], idx) => {
      const base = 80 + this.bias + idx * 75;
      const noise = Math.round(Math.random() * 220);
      const spike = Math.random() > 0.92 ? Math.round(300 + Math.random() * 900) : 0;
      return {
        sourceKey: this.sourceKey,
        casinoSlug,
        casinoName,
        gameSlug,
        gameName,
        bucketKey: 'default',
        bucketName: 'Default',
        value: Number((base + noise + spike).toFixed(2)),
        observedAt,
        raw: null, //  provider: 'mock', bias: this.bias }
      };
    });
  }
}
