/**
 * Maps inside a field: vigour zones (one date) and NDVI change (two dates).
 *
 * Planetary Computer's `/item/feature/{w}x{h}.npy` returns the NDVI grid clipped to the field polygon
 * (plus a 0/255 inside-polygon mask band), resampled to exactly the field's Web Mercator bounding box,
 * so the grid can be placed on the map without any georeferencing guesswork. Cloud masking uses the
 * same multiply trick as the statistics: band = (NDVI + 2) × clear → 0 means "masked".
 * Pixels are coloured on a canvas in the browser and shown with a MediaLayer (no new tiles).
 * ~2 s per date once the tiler is warm; grids are cached in memory.
 */
import MediaLayer from "@arcgis/core/layers/MediaLayer.js";
import ImageElement from "@arcgis/core/layers/support/ImageElement.js";
import ExtentAndRotationGeoreference from "@arcgis/core/layers/support/ExtentAndRotationGeoreference.js";
import { PC } from "@/config/planetary";
import { createLRU } from "@/lib/lru";
import { map, sketchLayer } from "@/map/engine";

const FEATURE_URL = "https://planetarycomputer.microsoft.com/api/data/v1/item/feature";
const MAX_SIDE = 256; // px; large areas are resampled (≈10 m pixels for fields up to ~2.5 km across)
const grids = createLRU(16);

/** Grid size for a Web Mercator extent at ~10 m ground resolution. */
export function gridSize(extent) {
  const lat = (Math.atan(Math.sinh(extent.center.y / 6378137)) * 180) / Math.PI;
  const k = Math.cos((lat * Math.PI) / 180); // mercator metres → ground metres
  let w = Math.max(4, Math.round((extent.width * k) / 10));
  let h = Math.max(4, Math.round((extent.height * k) / 10));
  const s = Math.min(1, MAX_SIDE / Math.max(w, h));
  return { w: Math.max(4, Math.round(w * s)), h: Math.max(4, Math.round(h * s)) };
}

/** Minimal .npy reader (little-endian float64/float32/uint8, C order). */
function parseNpy(buf) {
  const u8 = new Uint8Array(buf);
  const dv = new DataView(buf);
  const v1 = u8[6] === 1;
  const hl = v1 ? dv.getUint16(8, true) : dv.getUint32(8, true);
  const off = (v1 ? 10 : 12) + hl;
  const header = new TextDecoder().decode(u8.subarray(v1 ? 10 : 12, off));
  const shape = header.match(/\(([^)]*)\)/)[1].split(",").map((s) => s.trim()).filter(Boolean).map(Number);
  const descr = header.match(/'descr':\s*'([^']+)'/)[1];
  const body = buf.slice(off);
  const data = descr === "<f8" ? new Float64Array(body) : descr === "<f4" ? new Float32Array(body) : new Uint8Array(body);
  return { shape, data };
}

/** NDVI grid for one pass over the field → { w, h, ndvi: Float32Array (NaN = outside field or cloudy), inside, cloudy }. */
export async function fetchNdviGrid(item, field, size, signal) {
  const key = `${item.id}|${field.key}|${size.w}x${size.h}`;
  const hit = grids.get(key);
  if (hit) return hit;
  const off = Number(item.baseline) >= 4 ? 1000 : 0;
  const clear = `(((SCL>=4)&(SCL<=6)&(B02<${2500 + off}))|((SCL==7)&(B02<${1500 + off})))`;
  const q = new URLSearchParams({
    collection: PC.collection,
    item: item.id,
    dst_crs: "EPSG:3857",
    asset_as_band: "true",
    expression: `((B08-B04)/(B08+B04-${2 * off})+2)*${clear}`,
  });
  const res = await fetch(`${FEATURE_URL}/${size.w}x${size.h}.npy?${q}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(field.geojson),
    signal,
  });
  if (!res.ok) throw new Error(`feature ${res.status}`);
  const { shape, data } = parseNpy(await res.arrayBuffer());
  const [bands, h, w] = shape;
  const n = w * h;
  const ndvi = new Float32Array(n).fill(NaN);
  let inside = 0;
  let cloudy = 0;
  for (let i = 0; i < n; i++) {
    if (!data[(bands - 1) * n + i]) continue; // outside the polygon
    inside++;
    const v = data[i];
    if (v === 0) cloudy++;
    else ndvi[i] = v - 2;
  }
  const grid = { w, h, ndvi, inside, cloudy };
  grids.set(key, grid);
  return grid;
}

const quantile = (sorted, q) => sorted[Math.min(sorted.length - 1, Math.max(0, Math.floor(q * (sorted.length - 1))))];
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

export const ZONE_CLASSES = [
  { id: "low", label: "Weaker", color: "#e0892b" },
  { id: "mid", label: "Average", color: "#c5d94a" },
  { id: "high", label: "Stronger", color: "#1f9a4c" },
];

export const CHANGE_CLASSES = [
  { id: "loss2", label: "Big drop", range: "< −0.15", color: "#dc2626", test: (d) => d < -0.15 },
  { id: "loss", label: "Drop", range: "−0.15 to −0.05", color: "#f59e8b", test: (d) => d < -0.05 },
  { id: "same", label: "Little change", range: "±0.05", color: "#d6d3c4", test: (d) => d <= 0.05 },
  { id: "gain", label: "Gain", range: "+0.05 to +0.15", color: "#86efac", test: (d) => d <= 0.15 },
  { id: "gain2", label: "Big gain", range: "> +0.15", color: "#15803d", test: () => true },
];

/** Paint a class index per pixel onto a canvas (upscaled with crisp pixels). */
function paint(w, h, classOf, colors) {
  const scale = Math.max(1, Math.floor(512 / Math.max(w, h)));
  const small = document.createElement("canvas");
  small.width = w;
  small.height = h;
  const ctx = small.getContext("2d");
  const img = ctx.createImageData(w, h);
  const rgb = colors.map(hex);
  for (let i = 0; i < w * h; i++) {
    const c = classOf(i);
    if (c < 0) continue;
    img.data.set([...rgb[c], 235], i * 4);
  }
  ctx.putImageData(img, 0, 0);
  const big = document.createElement("canvas");
  big.width = w * scale;
  big.height = h * scale;
  const bctx = big.getContext("2d");
  bctx.imageSmoothingEnabled = false;
  bctx.drawImage(small, 0, 0, big.width, big.height);
  return big;
}

/** Vigour zones: the field's own NDVI split into thirds (weaker / average / stronger). */
export function zonesImage(grid) {
  const vals = [...grid.ndvi].filter((v) => !Number.isNaN(v)).sort((a, b) => a - b);
  if (vals.length < 6) return null;
  const t1 = quantile(vals, 1 / 3);
  const t2 = quantile(vals, 2 / 3);
  const counts = [0, 0, 0];
  const classOf = (i) => {
    const v = grid.ndvi[i];
    if (Number.isNaN(v)) return -1;
    const c = v < t1 ? 0 : v < t2 ? 1 : 2;
    counts[c]++;
    return c;
  };
  const canvas = paint(grid.w, grid.h, classOf, ZONE_CLASSES.map((z) => z.color));
  const total = counts.reduce((a, b) => a + b, 0);
  return {
    canvas,
    classes: ZONE_CLASSES.map((z, i) => ({
      ...z,
      share: counts[i] / total,
      range: i === 0 ? `< ${t1.toFixed(2)}` : i === 1 ? `${t1.toFixed(2)}–${t2.toFixed(2)}` : `> ${t2.toFixed(2)}`,
    })),
    mean: vals.reduce((a, b) => a + b, 0) / vals.length,
    cloudyShare: grid.cloudy / grid.inside,
  };
}

/** NDVI change b − a per pixel (both grids must be the same size). */
export function changeImage(a, b) {
  const counts = new Array(CHANGE_CLASSES.length).fill(0);
  let sum = 0;
  let n = 0;
  const classOf = (i) => {
    const va = a.ndvi[i];
    const vb = b.ndvi[i];
    if (Number.isNaN(va) || Number.isNaN(vb)) return -1;
    const d = vb - va;
    const c = CHANGE_CLASSES.findIndex((k) => k.test(d));
    counts[c]++;
    sum += d;
    n++;
    return c;
  };
  const canvas = paint(a.w, a.h, classOf, CHANGE_CLASSES.map((k) => k.color));
  if (n < 6) return null;
  return {
    canvas,
    classes: CHANGE_CLASSES.map((k, i) => ({ ...k, share: counts[i] / n })),
    meanDelta: sum / n,
    comparedShare: n / Math.max(1, a.inside),
  };
}

// ── Map overlay (one MediaLayer, just under the drawings) ───────────────────
let layer = null;

export function showFieldImage(canvas, extent) {
  const element = new ImageElement({ image: canvas, georeference: new ExtentAndRotationGeoreference({ extent }) });
  if (!layer) {
    layer = new MediaLayer({ id: "field-map", title: "Field map", source: [element], opacity: 1 });
    map.add(layer, Math.max(0, map.layers.indexOf(sketchLayer)));
  } else {
    layer.source.elements.removeAll();
    layer.source.elements.add(element);
  }
}

export function clearFieldImage() {
  if (!layer) return;
  map.remove(layer);
  layer.destroy();
  layer = null;
}
