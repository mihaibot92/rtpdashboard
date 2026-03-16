export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function randomBetween(min, max) {
  return Math.floor(min + Math.random() * (max - min + 1));
}

export function nowIso() {
  return new Date().toISOString();
}

export function pctChange(prev, next) {
  if (prev == null || prev === 0) return null;
  return ((next - prev) / prev) * 100;
}

export function makeSnapshotKey(snapshot) {
  return [snapshot.sourceKey, snapshot.casinoSlug, snapshot.gameSlug, snapshot.bucketKey || 'default', snapshot.value].join('::');
}
