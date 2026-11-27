/**
 * Single-pixel readout, replacing Esri `identify`.
 *
 * Esri identify had to composite the mosaic server-side (≈6 s even when lean; >90 s with catalog
 * values for every scene). Instead: one tiny STAC search to pick the right date + one point read of
 * all 12 L2A bands (≈2–3 s, cached). Values are atmospherically corrected surface reflectance.
 *
 * Which date?
 *  - a scene locked on the map → that same day
 *  - a crop season selected    → the clearest pass in that season window
 *  - otherwise                  → the most recent clear pass (last 90 days)
 */
import { PC, SCL, toReflectance } from "@/config/planetary";
import { searchAt, pointValues } from "@/lib/planetary";
import { getAvailableSeasons } from "@/config/seasons";

const ASSETS = [...PC.allBands.map((b) => b.id), "SCL"];
const DAY = 86_400_000;

function candidates(location, { scene, seasonId }, signal) {
  if (scene) {
    const d = new Date(scene.date);
    const start = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
    return searchAt(location, { start, end: new Date(start.getTime() + DAY), maxCloud: 101, sort: "asc", limit: 4 }, signal);
  }
  const season = getAvailableSeasons().find((s) => s.id === seasonId);
  if (season) {
    return searchAt(location, { start: new Date(season.start), end: new Date(`${season.end}T23:59:59Z`), maxCloud: 30, limit: 60 }, signal).then(
      (items) => [...items].sort((a, b) => a.properties["eo:cloud_cover"] - b.properties["eo:cloud_cover"]).slice(0, 4),
    );
  }
  const end = new Date();
  return searchAt(location, { start: new Date(end - 90 * DAY), end, maxCloud: 30, sort: "desc", limit: 4 }, signal);
}

/** Returns { empty } or { reflectance[], bands, ndvi, ndmi, date, cloud, scl, sclLabel, clear, id }. */
export async function readPixel(location, mapState, signal) {
  const items = await candidates(location, mapState, signal);
  // Try up to 3 candidates until one is clear at this exact pixel (usually the first).
  let fallback = null;
  for (const item of items.slice(0, 3)) {
    const values = await pointValues(item, location, ASSETS, signal);
    const baseline = item.properties["s2:processing_baseline"];
    const reflectance = values.slice(0, PC.allBands.length).map((v) => toReflectance(v, baseline));
    const scl = Math.round(values.at(-1));
    const b = (id) => reflectance[PC.allBands.findIndex((x) => x.id === id)];
    const nd = (x, y) => (x + y > 0 ? (x - y) / (x + y) : null);
    const result = {
      id: item.id,
      date: Date.parse(item.properties.datetime),
      cloud: item.properties["eo:cloud_cover"] / 100,
      reflectance,
      bands: PC.allBands,
      ndvi: nd(b("B08"), b("B04")),
      ndmi: nd(b("B08"), b("B11")),
      scl,
      sclLabel: SCL[scl]?.label ?? "Unknown",
      clear: !!SCL[scl]?.valid,
    };
    if (result.clear || mapState.scene) return result; // locked scene: show it even if cloudy
    fallback ??= result;
  }
  return fallback ?? { empty: true };
}
