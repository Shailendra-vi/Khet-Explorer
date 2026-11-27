/**
 * Crop-timeline readings saved in localStorage, one record per spot (~11 m grid).
 * A revisit (even after a reload) draws instantly; only passes newer than the saved ones are read.
 *
 * Compact record per pass: [date, cloud%, baseline, ndvi, ndmi, scl, valid, bbox]
 * ≈ 150 bytes each, so 3 years at a spot (~250 passes) ≈ 40 KB. At most 30 spots are kept
 * (least recently used dropped first, also when the browser quota is hit).
 */
import { spotKey } from "@/lib/lru";
import { createRecordStore } from "@/lib/recordStore";

const store = createRecordStore("khet.ts.v1", 30);

export const r3 = (v) => (v == null ? null : Math.round(v * 1000) / 1000);
export const bbox4 = (b) => (Array.isArray(b) ? b.map((v) => Math.round(v * 1e4) / 1e4) : null);

/** Saved points for a spot → Map(itemId → point). */
export function loadSpot(location) {
  const saved = store.load(spotKey(location));
  const out = new Map();
  if (!saved?.r) return out;
  for (const [id, [date, cloud, baseline, ndvi, ndmi, scl, valid, bbox]] of Object.entries(saved.r)) {
    out.set(id, { id, date, cloud: cloud / 100, baseline, ndvi, ndmi, scl, valid: !!valid, bbox });
  }
  return out;
}

/** Save all points for a spot (Map of id → point). */
export function saveSpot(location, points) {
  const r = {};
  for (const p of points.values()) {
    r[p.id] = [p.date, Math.round(p.cloud * 100), p.baseline, r3(p.ndvi), r3(p.ndmi), p.scl, p.valid ? 1 : 0, bbox4(p.bbox)];
  }
  store.save(spotKey(location), { r });
}
