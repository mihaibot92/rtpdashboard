function slugify(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'unknown';
}

function titleizeSlug(value) {
  return String(value || '')
    .split('-')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ') || 'Default';
}

function normalizeProvider(raw = {}) {
  return raw.providerName || raw.provider || raw.providerId || raw.vendorId || null;
}

function normalizeCanonicalName(item, raw = {}) {
  return raw.friendlyName || item.gameName || raw.jackpotName || raw.gameId || item.gameSlug || 'Unknown Game';
}

function normalizeCanonicalKey(item, raw = {}) {
  const provider = normalizeProvider(raw);
  const baseId = raw.gameId || raw.canonicalGameId || item.gameSlug || item.gameName;
  return provider
    ? `${slugify(provider)}::${slugify(baseId)}`
    : slugify(baseId);
}

export function buildRuntimeKey(item) {
  return [item.sourceKey, item.casinoSlug, item.gameSlug, item.bucketKey].join('::');
}

export function normalizeSnapshotItem(item) {
  const raw = item.raw || {};
  const bucketKey = slugify(item.bucketKey || raw.category || raw.levelName || raw.bucketKey || 'default');
  const bucketName = item.bucketName || raw.categoryName || raw.levelName || titleizeSlug(bucketKey);
  const canonicalProvider = normalizeProvider(raw);
  const canonicalGameName = normalizeCanonicalName(item, raw);
  const canonicalGameKey = normalizeCanonicalKey(item, raw);

  const normalized = {
    ...item,
    bucketKey,
    bucketName,
    canonicalGameKey,
    canonicalGameName,
    canonicalProvider,
    runtimeKey: buildRuntimeKey({ ...item, bucketKey })
  };

  return normalized;
}
