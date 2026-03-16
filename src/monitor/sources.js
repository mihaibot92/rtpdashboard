import { MockSource } from './sources/mock-source.js';
import { SkywindLiveProbeSource } from './sources/skywind-live-probe.js';
import { SkywindJackpotSource } from './sources/skywind-jackpot-source.js';
import { SocketLiveRtpSource } from './sources/socket-live-rtp-source.js';
import { AtlantLiveRtpSource } from './sources/atlant-live-rtp-source.js';
import { BrowserLiveRtpSource } from './sources/browser-live-rtp-source.js';
import { LIVE_SOURCE_CATALOG } from './live-source-config.js';

function selectedLiveConfigs(config) {
  const configuredKeys = new Set(config.liveSourceKeys || []);

  return LIVE_SOURCE_CATALOG
    .map((item) => {
      if (item.sourceKey === 'cashpot-live-jackpots' && config.cashpotLiveEndpoint) {
        return { ...item, endpoint: config.cashpotLiveEndpoint, verified: true };
      }
      return item;
    })
    .filter((item) => configuredKeys.size ? configuredKeys.has(item.sourceKey) : item.enabledByDefault);
}

function instantiateLiveSource(liveConfig) {
  if (liveConfig.kind === 'skywind-jackpot' && liveConfig.endpoint) {
    return new SkywindJackpotSource(liveConfig);
  }

  if (liveConfig.kind === 'socket-live-rtp' && liveConfig.socketUrl && liveConfig.siteId) {
    return new SocketLiveRtpSource(liveConfig);
  }

  if (liveConfig.kind === 'atlant-live-rtp' && liveConfig.endpoint && liveConfig.query) {
    return new AtlantLiveRtpSource(liveConfig);
  }

  if (liveConfig.kind === 'browser-live-rtp' && liveConfig.url) {
    return new BrowserLiveRtpSource(liveConfig);
  }

  return null;
}

export function buildSources(config) {
  const sources = [];

  if (config.enableMock) {
    sources.push(
      new MockSource({ sourceKey: 'mock-casino-alpha', label: 'Mock Casino Alpha' }),
      new MockSource({ sourceKey: 'mock-casino-bravo', label: 'Mock Casino Bravo', bias: 140 }),
      new MockSource({ sourceKey: 'mock-casino-charlie', label: 'Mock Casino Charlie', bias: 240 })
    );
  }

  if (config.enableLive) {
    for (const liveConfig of selectedLiveConfigs(config)) {
      const source = instantiateLiveSource(liveConfig);
      if (source) sources.push(source);
    }
  }

  if (config.enableLiveProbe) {
    sources.push(new SkywindLiveProbeSource());
  }

  return sources;
}
