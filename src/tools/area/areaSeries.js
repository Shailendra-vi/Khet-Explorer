/**
 * Field (polygon) crop-health series from Planetary Computer, computed server-side.
 *
 * Per pass ONE statistics request over the polygon (≈0.5 s for a field):
 *   NDVI × clear ; NDMI × clear ; clear      with clear = cloud-free pixel (SCL + blue-band fog check)
 * → share of the field that was clear = mean(clear)
 * → field NDVI over clear pixels only   = mean(NDVI × clear) / mean(clear)
 * → p10 / median / p90 from the NDVI histogram, after removing the masked pixels from its 0 bin.
 * (The tiler doesn't support where(), so masking is done by multiplying with the boolean mask.)
 *
 * Every pass in the range (one per day), 12 requests in parallel; results saved in localStorage per
 * field shape, so reopening a field is instant and only new passes are computed.
 */
import { create } from "zustand";
import { webMercatorToGeographic } from "@arcgis/core/geometry/support/webMercatorUtils.js";
import { PC } from "@/config/planetary";
import { searchAt } from "@/lib/planetary";
import { createRecordStore } from "@/lib/recordStore";
import { bbox4, r3 } from "@/tools/inspect/seriesStorage";
import { t } from "@/i18n";

const STATS_URL = "https://planetarycomputer.microsoft.com/api/data/v1/item/statistics";
const CONCURRENCY = 12;
const OVERLAY_CONCURRENCY = 6; // comparison fields share the load
const FLUSH_MS = 300;
const DAY = 86_400_000;
const HIST = { bins: 24, min: -0.2, max: 1 };
/** A pass counts if at least this share of the field was cloud-free. */
export const MIN_CLEAR = 0.5;
/** Bigger areas are slow to compute and aren't "a field". */
export const MAX_AREA_M2 = 50_000_000; // 50 km²

const storage = createRecordStore("khet.area.v1", 20);

export const useAreaStore = create(() => ({
  status: "idle", // idle | searching | checking | sampling | paused | done | empty | error
  field: null, // { key, id, name, area, centroid }
  years: 1,
  total: 0,
  points: [], // { id, date, cloud, baseline, bbox, clear, pixels, valid, ndvi, ndmi, p10, p50, p90, hiddenReason }
  overlays: [], // comparison fields: [{ field, color, years, status, points, total }]
  mapMode: "off", // field map on the map: off | zones | change
}));

let controller = null;

/** Cheap stable hash (FNV-1a) of a string → base36. */
function hash(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36);
}

/** Sketch graphic → field descriptor: GeoJSON (WGS84), centroid, cache key. */
export function fieldFromGraphic(graphic, area) {
  const geo = webMercatorToGeographic(graphic.geometry);
  const rings = geo.rings.map((ring) => ring.map(([x, y]) => [Math.round(x * 1e6) / 1e6, Math.round(y * 1e6) / 1e6]));
  const c = webMercatorToGeographic(graphic.geometry.centroid ?? graphic.geometry.extent.center);
  return {
    id: graphic.uid,
    name: graphic.attributes?.name ?? t("draw.names.field"),
    area,
    key: hash(JSON.stringify(rings)),
    geojson: { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: rings } },
    centroid: { lon: c.longitude, lat: c.latitude },
  };
}

/** Clear-pixel percentiles from the masked NDVI histogram. */
function percentiles(stat, clear) {
  const [counts0, edges] = stat.histogram ?? [];
  if (!counts0?.length) return {};
  const counts = [...counts0];
  const zeroBin = edges.findIndex((e, i) => e <= 0 && 0 < edges[i + 1]);
  if (zeroBin >= 0) counts[zeroBin] = Math.max(0, counts[zeroBin] - Math.round(stat.count * (1 - clear)));
  const total = counts.reduce((a, b) => a + b, 0);
  if (!total) return {};
  const at = (q) => {
    const target = q * total;
    let cum = 0;
    for (let i = 0; i < counts.length; i++) {
      if (cum + counts[i] >= target) return edges[i] + ((target - cum) / (counts[i] || 1)) * (edges[i + 1] - edges[i]);
      cum += counts[i];
    }
    return edges.at(-1);
  };
  return { p10: at(0.1), p50: at(0.5), p90: at(0.9) };
}

/** One server-side statistics request for an item over the field. Returns a point, or null if the field is outside it. */
async function statsFor(item, geojson, signal) {
  const off = Number(item.properties["s2:processing_baseline"]) >= 4 ? 1000 : 0;
  const clear = `(((SCL>=4)&(SCL<=6)&(B02<${2500 + off}))|((SCL==7)&(B02<${1500 + off})))`;
  const nd = (a, b) => `(${a}-${b})/(${a}+${b}-${2 * off})*${clear}`;
  const q = new URLSearchParams({
    collection: PC.collection,
    item: item.id,
    asset_as_band: "true",
    expression: [nd("B08", "B04"), nd("B08", "B11"), `1*${clear}`].join(";"),
    histogram_bins: String(HIST.bins),
    histogram_range: `${HIST.min},${HIST.max}`,
  });
  let res;
  for (let attempt = 0; ; attempt++) {
    try {
      res = await fetch(`${STATS_URL}?${q}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(geojson), signal });
      if (res.ok || res.status < 500 || attempt >= 1) break;
    } catch (err) {
      if (signal.aborted || attempt >= 1) throw err;
    }
  }
  if (!res.ok) throw new Error(`stats ${res.status}`);
  const [sNdvi, sNdmi, sClear] = Object.values((await res.json()).properties.statistics);
  if (!sClear?.count) return null;
  const share = sClear.mean;
  const valid = share >= MIN_CLEAR;
  return {
    id: item.id,
    date: Date.parse(item.properties.datetime),
    cloud: item.properties["eo:cloud_cover"] / 100,
    baseline: Number(item.properties["s2:processing_baseline"]) || 0,
    bbox: item.bbox ?? null,
    clear: share,
    pixels: sClear.count,
    valid,
    ndvi: share > 0 ? sNdvi.mean / share : null,
    ndmi: share > 0 ? sNdmi.mean / share : null,
    ...(share > 0 ? percentiles(sNdvi, share) : {}),
  };
}

const withReason = (p) => ({ ...p, hiddenReason: p.valid ? null : `only ${Math.round(p.clear * 100)}% of the field was cloud-free` });

function loadSaved(key) {
  const saved = storage.load(key);
  const out = new Map();
  for (const [id, r] of Object.entries(saved?.r ?? {})) {
    const [date, cloud, baseline, ndvi, ndmi, clear, p10, p50, p90, bbox, pixels] = r;
    out.set(id, { id, date, cloud: cloud / 100, baseline, ndvi, ndmi, clear, p10, p50, p90, bbox, pixels, valid: clear >= MIN_CLEAR });
  }
  return out;
}

function save(key, points) {
  const r = {};
  for (const p of points.values()) {
    r[p.id] = [p.date, Math.round(p.cloud * 100), p.baseline, r3(p.ndvi), r3(p.ndmi), r3(p.clear), r3(p.p10), r3(p.p50), r3(p.p90), bbox4(p.bbox), p.pixels];
  }
  storage.save(key, { r });
}

function onePerDay(items) {
  const days = new Map();
  for (const it of items) {
    const d = Math.floor(Date.parse(it.properties.datetime) / DAY);
    const cur = days.get(d);
    if (!cur || it.properties["eo:cloud_cover"] < cur.properties["eo:cloud_cover"]) days.set(d, it);
  }
  return [...days.values()];
}

async function pool(items, worker, concurrency, signal) {
  let i = 0;
  const run = async () => {
    while (i < items.length && !signal.aborted) await worker(items[i++]);
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, run));
}

/**
 * Compute a field's series for `years`, reporting progress through `update({ status, points, total })`.
 * Shared by the main field and the comparison overlays.
 */
async function runSeries(field, years, signal, update, concurrency) {
  const end = new Date();
  const start = new Date(end);
  start.setFullYear(start.getFullYear() - years);
  const from = start.getTime();

  const saved = loadSaved(field.key);
  const inRange = () => [...saved.values()].filter((p) => p.date >= from).sort((a, b) => a.date - b.date).map(withReason);
  const cached = inRange();
  let total = cached.length;
  update({ status: cached.length ? "checking" : "searching", points: cached, total });

  try {
    const items = onePerDay(await searchAt(field.centroid, { start, end, maxCloud: 101 }, signal));
    if (signal.aborted) return;
    const savedDays = new Set([...saved.values()].map((p) => Math.floor(p.date / DAY)));
    const missing = items.filter((it) => !savedDays.has(Math.floor(Date.parse(it.properties.datetime) / DAY)));
    total = cached.length + missing.length;
    if (!missing.length) return update({ status: total ? "done" : "empty", total });
    update({ status: "sampling", total });

    let dirty = false;
    let failed = 0;
    let points = cached;
    const flush = () => {
      if (!dirty || signal.aborted) return;
      dirty = false;
      points = inRange();
      update({ points, total });
      save(field.key, saved);
    };
    const timer = setInterval(flush, FLUSH_MS);
    try {
      await pool(
        missing,
        async (item) => {
          try {
            const p = await statsFor(item, field.geojson, signal);
            if (signal.aborted) return;
            if (!p) {
              total--; // the pass didn't cover the field
              return;
            }
            saved.set(item.id, p);
            dirty = true;
          } catch {
            if (!signal.aborted) failed++;
          }
        },
        concurrency,
        signal,
      );
    } finally {
      clearInterval(timer);
    }
    if (signal.aborted) return;
    dirty = true;
    flush();
    if (failed) console.warn(`${failed} field statistics requests failed; they'll be retried next time`);
    update({ status: points.length ? "done" : "error", total: points.length });
  } catch (err) {
    if (err?.name === "AbortError" || signal.aborted) return;
    console.warn("Field series failed", err);
    update({ status: cached.length ? "done" : "error" });
  }
}

const BUSY = new Set(["searching", "sampling", "checking"]);

/** Analyse the main field. Comparison overlays follow the same range. */
export function loadAreaSeries(field, years = useAreaStore.getState().years) {
  controller?.abort();
  const ctl = (controller = new AbortController());
  const s = useAreaStore.getState();
  // The new main field can't also be an overlay
  if (s.overlays.some((o) => o.field.id === field.id)) removeOverlay(field.id);
  useAreaStore.setState({ field, years });
  for (const o of useAreaStore.getState().overlays) if (o.years !== years) loadOverlay(o.field);
  return runSeries(field, years, ctl.signal, (patch) => !ctl.signal.aborted && useAreaStore.setState(patch), CONCURRENCY);
}

// ── Comparison overlays (up to 2 more fields on the same chart) ─────────────
export const OVERLAY_COLORS = ["#fb923c", "#f472b6"];
const overlayCtl = new Map();

function patchOverlay(id, patch) {
  useAreaStore.setState((s) => ({ overlays: s.overlays.map((o) => (o.field.id === id ? { ...o, ...patch } : o)) }));
}

function loadOverlay(field) {
  overlayCtl.get(field.id)?.abort();
  const ctl = new AbortController();
  overlayCtl.set(field.id, ctl);
  const { years } = useAreaStore.getState();
  patchOverlay(field.id, { field, years });
  return runSeries(field, years, ctl.signal, (patch) => !ctl.signal.aborted && patchOverlay(field.id, patch), OVERLAY_CONCURRENCY);
}

export function addOverlay(field) {
  const { overlays, field: main } = useAreaStore.getState();
  if (overlays.length >= OVERLAY_COLORS.length || main?.id === field.id || overlays.some((o) => o.field.id === field.id)) return;
  const color = OVERLAY_COLORS.find((c) => !overlays.some((o) => o.color === c));
  useAreaStore.setState({ overlays: [...overlays, { field, color, years: null, status: "searching", points: [], total: 0 }] });
  loadOverlay(field);
}

/** Re-analyse an overlay whose shape changed. */
export const refreshOverlay = (field) => loadOverlay(field);

export function removeOverlay(id) {
  overlayCtl.get(id)?.abort();
  overlayCtl.delete(id);
  useAreaStore.setState((s) => ({ overlays: s.overlays.filter((o) => o.field.id !== id) }));
}

/** Stop work in flight (panel closed). Half-done runs are marked "paused" and resumed when the panel reopens. */
export function cancelAreaSeries() {
  controller?.abort();
  for (const c of overlayCtl.values()) c.abort();
  const s = useAreaStore.getState();
  useAreaStore.setState({
    ...(BUSY.has(s.status) && { status: "paused" }),
    overlays: s.overlays.map((o) => (BUSY.has(o.status) ? { ...o, status: "paused" } : o)),
  });
}

/** Resume paused runs (panel reopened). */
export function resumeAreaSeries() {
  const s = useAreaStore.getState();
  if (s.field && s.status === "paused") loadAreaSeries(s.field);
  for (const o of s.overlays) if (o.status === "paused") loadOverlay(o.field);
}

export const resetAreaSeries = () => {
  controller?.abort();
  for (const id of [...overlayCtl.keys()]) removeOverlay(id);
  useAreaStore.setState({ status: "idle", field: null, points: [], total: 0, overlays: [], mapMode: "off" });
};

/** CSV of the series (all passes, with a "used" flag). */
export function seriesCsv(points) {
  const f = (v, d = 3) => (v == null ? "" : v.toFixed(d));
  const rows = [["date", "item_id", "scene_cloud_pct", "field_clear_pct", "ndvi_mean", "ndvi_p10", "ndvi_median", "ndvi_p90", "ndmi_mean", "used"]];
  for (const p of points) {
    rows.push([
      new Date(p.date).toISOString().slice(0, 10),
      p.id,
      Math.round(p.cloud * 100),
      Math.round(p.clear * 100),
      f(p.ndvi),
      f(p.p10),
      f(p.p50),
      f(p.p90),
      f(p.ndmi),
      p.valid ? "yes" : "no",
    ]);
  }
  return rows.map((r) => r.join(",")).join("\n");
}
