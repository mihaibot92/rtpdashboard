export const LIVE_SOURCE_CATALOG = [
  {
    sourceKey: 'cashpot-live-jackpots',
    label: 'Cashpot Live Jackpots',
    kind: 'skywind-jackpot',
    casinoSlug: 'cashpot',
    casinoName: 'Cashpot',
    endpoint: 'https://cashpot.ro/api/dynamic/jackpots.json',
    enabledByDefault: false,
    verified: true,
    notes: 'Public JSON endpoint confirmed during build; returns live jackpot percentage rows from multiple providers on Cashpot.'
  },
  {
    sourceKey: 'luck-live-rtp',
    label: 'Luck Live RTP',
    kind: 'socket-live-rtp',
    casinoSlug: 'luck',
    casinoName: 'Luck',
    socketUrl: 'https://dashboard.ro.skywind360.com/',
    siteId: '6561b5a5-04f3-4616-884f-6880c21381dd',
    enabledByDefault: false,
    verified: true,
    notes: 'Verified Socket.IO live RTP feed used by the public luck.com/live-rtp page. Authorize with siteId and listen for live-rtp.'
  },
  {
    sourceKey: 'princess-live-rtp',
    label: 'Princess Live RTP',
    kind: 'socket-live-rtp',
    casinoSlug: 'princess',
    casinoName: 'Princess',
    socketUrl: 'https://dashboard.ro.skywind360.com/',
    siteId: '4484b3a6-bb18-4272-94c9-96e3c64f8ec9',
    enabledByDefault: false,
    verified: true,
    notes: 'Verified Socket.IO live RTP feed used by the public princesscasino.ro/live-rtp page. Authorize with siteId and listen for live-rtp.'
  },
  {
    sourceKey: 'spin-live-rtp',
    label: 'Spin Live RTP',
    kind: 'socket-live-rtp',
    casinoSlug: 'spin',
    casinoName: 'Spin',
    socketUrl: 'https://dashboard.ro.skywind360.com/',
    siteId: 'fe3e9709-0993-4d7b-aba5-cd32444a2861',
    enabledByDefault: false,
    verified: true,
    notes: 'Verified via bundled frontend code on spin.ro/live-rtp; same Skywind dashboard Socket.IO feed, authorize with siteId and listen for live-rtp.'
  },
  {
    sourceKey: 'royalslots-live-rtp',
    label: 'RoyalSlots Live RTP',
    kind: 'socket-live-rtp',
    casinoSlug: 'royalslots',
    casinoName: 'RoyalSlots',
    socketUrl: 'https://dashboard.ro.skywind360.com/',
    siteId: 'e139b2c0-2fd1-423e-bfcb-a6a82716c4fe',
    enabledByDefault: false,
    verified: true,
    notes: 'Verified via page data on www.royalslots.ro/live-rtp; same Skywind dashboard Socket.IO feed, authorize with siteId and listen for live-rtp.'
  },
  {
    sourceKey: 'betmen-live-rtp',
    label: 'Betmen Live RTP',
    kind: 'socket-live-rtp',
    casinoSlug: 'betmen',
    casinoName: 'Betmen',
    socketUrl: 'https://dashboard.ro.skywind360.com/',
    siteId: '889f6989-4118-403a-bd13-9b367c287f49',
    enabledByDefault: false,
    verified: true,
    notes: 'Verified via page data on online.betmen.ro/live-rtp; same Skywind dashboard Socket.IO feed, authorize with siteId and listen for live-rtp.'
  },
  {
    sourceKey: 'winboss-live-rtp',
    label: 'Winboss Live RTP',
    kind: 'socket-live-rtp',
    casinoSlug: 'winboss',
    casinoName: 'Winboss',
    socketUrl: 'https://dashboard.ro.skywind360.com/',
    siteId: 'ee54e289-534c-4d34-8f0b-91a0c1f99569',
    enabledByDefault: false,
    verified: true,
    notes: 'Verified via page data on winboss.ro/live-rtp; same Skywind dashboard Socket.IO feed, authorize with siteId and listen for live-rtp.'
  },
  {
    sourceKey: 'slotv-live-rtp',
    label: 'SlotV Live RTP',
    kind: 'atlant-live-rtp',
    enabledByDefault: false,
    casinoSlug: 'slotv',
    casinoName: 'SlotV',
    endpoint: 'https://slotv.ro/srv/atlant/api/v1/project/game_sort/live_rtp',
    query: {
      jurisdiction: 'RO',
      country_code: 'RO',
      project_id: 'sc',
      device_type: 'web_desktop',
      per: 12
    },
    enabledByDefault: false,
    verified: true,
    notes: 'Verified via SlotV frontend bundles and direct anonymous GET to Atlant live RTP endpoint; guest access works without auth headers or cookies.'
  },
  {
    sourceKey: 'frankcasino-live-rtp',
    label: 'Frank Casino Live RTP',
    kind: 'atlant-live-rtp',
    enabledByDefault: false,
    casinoSlug: 'frankcasino',
    casinoName: 'Frank Casino',
    endpoint: 'https://frankcasino.ro/srv/atlant/api/v1/project/game_sort/live_rtp',
    query: {
      jurisdiction: 'RO',
      country_code: 'RO',
      project_id: 'sc',
      device_type: 'web_desktop',
      per: 12
    },
    enabledByDefault: false,
    verified: true,
    notes: 'Verified by direct anonymous GET to Frank Casino Atlant live RTP endpoint; page route is /ro/games/live_rtp and the REST feed responds without auth headers or cookies.'
  },
  {
    sourceKey: 'mrbit-live-rtp',
    label: 'MrBit Live RTP',
    kind: 'atlant-live-rtp',
    enabledByDefault: false,
    casinoSlug: 'mrbit',
    casinoName: 'MrBit',
    endpoint: 'https://mrbit.ro/srv/atlant/api/v1/project/game_sort/live_rtp',
    query: {
      jurisdiction: 'RO',
      country_code: 'RO',
      project_id: 'sc',
      device_type: 'web_desktop',
      per: 12
    },
    enabledByDefault: false,
    verified: true,
    notes: 'Verified by direct anonymous GET to MrBit Atlant live RTP endpoint; page route is /en/games/live_rtp and the REST feed responds without auth headers or cookies.'
  },
  {
    sourceKey: 'win2-live-rtp',
    label: 'Win2 Live RTP',
    kind: 'socket-live-rtp',
    casinoSlug: 'win2',
    casinoName: 'Win2',
    socketUrl: 'https://dashboard.win2.ro/',
    siteId: '03dbdc63-2fbc-43a6-8684-0e5752803754',
    enabledByDefault: false,
    verified: true,
    notes: 'Verified via bundled frontend code on win2.ro/live-rtp and direct collect() against Win2\'s own Socket.IO endpoint. Frontend emits authorize with the siteId and listens for live-rtp on dashboard.win2.ro, not dashboard.ro.skywind360.com.'
  },
  // Wave 4 - Browser-based sources (no public API)
  {
    sourceKey: 'redsevens-live-rtp',
    label: 'RedSevens Live RTP',
    kind: 'browser-live-rtp',
    casinoSlug: 'redsevens',
    casinoName: 'RedSevens',
    url: 'https://www.redsevens.ro/casino/live-rtp',
    enabledByDefault: false,
    verified: false,
    notes: 'Browser-based collector. No public API found - using Puppeteer to extract from rendered page.'
  },
  {
    sourceKey: 'stanleybet-live-rtp',
    label: 'Stanleybet Live RTP',
    kind: 'browser-live-rtp',
    casinoSlug: 'stanleybet',
    casinoName: 'Stanleybet',
    url: 'https://www.stanleybet.ro/en/casino/live-rtp',
    enabledByDefault: false,
    verified: false,
    notes: 'Browser-based collector. No public API found - using Puppeteer to extract from rendered page.'
  },
  {
    sourceKey: 'admiralbet-live-rtp',
    label: 'Admiralbet Live RTP',
    kind: 'browser-live-rtp',
    casinoSlug: 'admiralbet',
    casinoName: 'Admiralbet',
    url: 'https://www.admiralbet.ro/casino/live-rtp',
    enabledByDefault: false,
    verified: false,
    notes: 'Browser-based collector. No public API found - using Puppeteer to extract from rendered page.'
  },
  {
    sourceKey: 'gameworld-live-rtp',
    label: 'GameWorld Live RTP',
    kind: 'browser-live-rtp',
    casinoSlug: 'gameworld',
    casinoName: 'GameWorld',
    url: 'https://www.gameworld.ro/casino/live-rtp',
    enabledByDefault: false,
    verified: false,
    notes: 'Browser-based collector. No public API found - using Puppeteer to extract from rendered page.'
  },
  {
    sourceKey: 'seven-live-rtp',
    label: 'Seven Live RTP',
    kind: 'browser-live-rtp',
    casinoSlug: 'seven',
    casinoName: 'Seven',
    url: 'https://www.seven.ro/casino/live-rtp',
    enabledByDefault: false,
    verified: false,
    notes: 'Browser-based collector. No public API found - using Puppeteer to extract from rendered page.'
  },
  {
    sourceKey: 'conticazino-live-rtp',
    label: 'ContiCazino Live RTP',
    kind: 'browser-live-rtp',
    casinoSlug: 'conticazino',
    casinoName: 'ContiCazino',
    url: 'https://conticazino.ro/casino/rtp-live',
    enabledByDefault: false,
    verified: false,
    notes: 'Browser-based collector. No public API found - using Puppeteer to extract from rendered page.'
  },
  {
    sourceKey: 'getsbet-live-rtp',
    label: 'Getsbet Live RTP',
    kind: 'browser-live-rtp',
    casinoSlug: 'getsbet',
    casinoName: 'Getsbet',
    url: 'https://www.getsbet.ro/casino/rtp-live',
    enabledByDefault: false,
    verified: true,
    notes: 'Browser-based collector. Works! Found 33+ games via text pattern matching.'
  }
];
