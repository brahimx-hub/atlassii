const KEY = 'atlassi-visits';
// Reloads and page changes within this window count as the same visit.
const VISIT_GAP_MS = 30 * 60 * 1000;

/** Prices seen on the previous visit ({ id: price }), or null on a first visit. */
export function readPreviousVisit() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!saved?.current) return null;
    return Date.now() - saved.at > VISIT_GAP_MS ? saved.current : saved.previous || null;
  } catch {
    return null;
  }
}

export function recordVisit(listings, previous) {
  try {
    const current = Object.fromEntries(listings.map((l) => [l.id, l.price]));
    localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), previous, current }));
  } catch {
    // storage unavailable
  }
}

/** Price drops first, then homes that were not there last time. */
export function changesSince(previous, listings) {
  if (!previous) return [];
  const drops = listings
    .filter((l) => l.price > 0 && previous[l.id] > l.price)
    .map((listing) => ({ listing, drop: previous[listing.id] - listing.price }));
  const added = listings.filter((l) => !(l.id in previous)).map((listing) => ({ listing, drop: 0 }));
  return [...drops, ...added];
}
