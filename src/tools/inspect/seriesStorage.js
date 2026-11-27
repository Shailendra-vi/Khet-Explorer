/**
 * Crop-timeline readings saved in localStorage, one key per spot (~11 m grid).
 * A revisit (even after a reload) draws instantly; only passes newer than the saved ones are read.
 *
 * Compact record per pass: [date, cloud%, baseline, ndvi, ndmi, scl, valid, bbox]
 * ≈ 150 bytes each, so 3 years at a spot (~250 passes) ≈ 40 KB. At most MAX_SPOTS spots are kept;
 * the least recently used are dropped first (also when the browser quota is hit).
 */
import { spotKey } from "@/lib/lru";

const PREFIX = "khet.ts.v1:";
const INDEX = "khet.ts.v1.index"; // { [spot]: lastUsedMs }
const MAX_SPOTS = 30;

const r3 = (v) => (v == null ? null : Math.round(v * 1000) / 1000);
const bbox4 = (b) => (Array.isArray(b) ? b.map((v) => Math.round(v * 1e4) / 1e4) : null);

function readJSON(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

function writeIndex(index) {
  try {
    localStorage.setItem(INDEX, JSON.stringify(index));
  } catch {
    /* ignore */
  }
}

/** Drop the least recently used spots until at most `keep` remain. */
function evict(index, keep) {
  const spots = Object.entries(index).sort((a, b) => b[1] - a[1]);
  for (const [spot] of spots.slice(keep)) {
    localStorage.removeItem(PREFIX + spot);
    delete index[spot];
  }
  writeIndex(index);
}

/** Saved points for a spot → Map(itemId → point). */
export function loadSpot(location) {
  const spot = spotKey(location);
  const saved = readJSON(PREFIX + spot, null);
  const out = new Map();
  if (!saved?.r) return out;
  for (const [id, [date, cloud, baseline, ndvi, ndmi, scl, valid, bbox]] of Object.entries(saved.r)) {
    out.set(id, { id, date, cloud: cloud / 100, baseline, ndvi, ndmi, scl, valid: !!valid, bbox });
  }
  return out;
}

/** Save all points for a spot (Map or array). */
export function saveSpot(location, points) {
  const spot = spotKey(location);
  const r = {};
  for (const p of points.values()) {
    r[p.id] = [p.date, Math.round(p.cloud * 100), p.baseline, r3(p.ndvi), r3(p.ndmi), p.scl, p.valid ? 1 : 0, bbox4(p.bbox)];
  }
  const body = JSON.stringify({ r });
  const index = readJSON(INDEX, {});
  index[spot] = Date.now();
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      localStorage.setItem(PREFIX + spot, body);
      if (Object.keys(index).length > MAX_SPOTS) evict(index, MAX_SPOTS);
      else writeIndex(index);
      return;
    } catch {
      // Quota: free the oldest half of the other spots and retry
      const others = Object.keys(index).length - 1;
      if (others <= 0) return;
      evict(index, Math.max(1, Math.floor(others / 2)));
      index[spot] = Date.now();
    }
  }
}
