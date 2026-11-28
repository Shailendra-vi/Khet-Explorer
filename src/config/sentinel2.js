/**
 * Sentinel-2 service configuration.
 * MVP uses Esri "Sentinel-2 Views" (public, L1C, rolling ~14 months).
 * Switching to L2A later should only change this file (see docs/PLAN.md).
 */
import { t } from "@/i18n";

/** Text fields that follow the current language: getters reading `<prefix>.<field>` from the locales. */
function localized(obj, prefix, fields) {
  for (const [field, key] of Object.entries(fields)) {
    Object.defineProperty(obj, field, { get: () => t(`${prefix}.${key}`), enumerable: true });
  }
  return obj;
}

export const SENTINEL2 = {
  id: "s2-views",
  title: "Sentinel-2 (Esri Views)",
  url: "https://sentinel.arcgis.com/arcgis/rest/services/Sentinel2/ImageServer",
  processingLevel: "L1C",
  /** cloudcover field is a 0–1 fraction on Views (0–100 on L2A). */
  cloudCoverScale: 1,
  /** DN → reflectance. Views keeps the +1000 offset of processing baseline ≥ 04.00. */
  toReflectance: (dn) => (dn - 1000) / 10000,
  /** 1-based band positions in the service (Views: position 11 is B10 cirrus). */
  bands: [
    { id: "B1", nm: 443 },
    { id: "B2", nm: 490 },
    { id: "B3", nm: 560 },
    { id: "B4", nm: 665 },
    { id: "B5", nm: 705 },
    { id: "B6", nm: 740 },
    { id: "B7", nm: 783 },
    { id: "B8", nm: 842 },
    { id: "B8A", nm: 865 },
    { id: "B9", nm: 945 },
    { id: "B10", nm: 1375 },
    { id: "B11", nm: 1610 },
    { id: "B12", nm: 2190 },
  ],
  attribution: "Sentinel-2 imagery: Copernicus / ESA, served by Esri",
};

/**
 * Visual presets → server raster function template names (exact names from the live service).
 * `swatch` is a CSS gradient hinting at how the rendering looks.
 */
export const IMAGERY_PRESETS = [
  {
    id: "natural",
    bands: "B4 · B3 · B2",
    rasterFunction: "Natural Color with DRA",
    swatch: "linear-gradient(135deg,#5b7a3a 0%,#a8a07a 45%,#6b8fa8 100%)",
  },
  {
    id: "agriculture",
    bands: "B11 · B8 · B2",
    rasterFunction: "Agriculture with DRA",
    swatch: "linear-gradient(135deg,#1f9d55 0%,#7ee08a 40%,#b37fa8 100%)",
  },
  {
    id: "cir",
    bands: "B8 · B4 · B3",
    rasterFunction: "Color Infrared with DRA",
    swatch: "linear-gradient(135deg,#b3122e 0%,#e2557a 45%,#5fa3b8 100%)",
  },
  {
    id: "swir",
    bands: "B12 · B8A · B4",
    rasterFunction: "Short-wave Infrared with DRA",
    swatch: "linear-gradient(135deg,#2c7a3f 0%,#c9a25c 50%,#3d5a80 100%)",
  },
];

export const INDEX_PRESETS = [
  {
    id: "ndvi",
    formula: "(B8 − B4) / (B8 + B4)",
    rasterFunction: "NDVI Colormap",
    legend: {
      gradient: "linear-gradient(90deg,#8c510a,#d8b365,#f6e8c3,#c7eae5,#5ab4ac,#1a9850,#006837)",
    },
  },
  {
    id: "ndmi",
    formula: "(B8 − B11) / (B8 + B11)",
    rasterFunction: "NDMI Colorized",
    legend: {
      gradient: "linear-gradient(90deg,#b2182b,#ef8a62,#fddbc7,#d1e5f0,#67a9cf,#2166ac)",
    },
  },
];

for (const b of SENTINEL2.bands) localized(b, "bands", { name: b.id });
for (const p of IMAGERY_PRESETS) localized(p, `presets.${p.id}`, { label: "label", blurb: "blurb" });
for (const p of INDEX_PRESETS) {
  localized(p, `presets.${p.id}`, { label: "label", long: "long", blurb: "blurb" });
  localized(p.legend, `presets.${p.id}`, { min: "legendMin", max: "legendMax" });
}

export const ALL_PRESETS = [...IMAGERY_PRESETS, ...INDEX_PRESETS];
export const getPreset = (id) => ALL_PRESETS.find((p) => p.id === id) ?? IMAGERY_PRESETS[0];

/**
 * Sentinel-2 is only requested from this zoom in (~300 m per screen pixel, a few districts across).
 * Further out the layers are out of scale range, so the SDK makes no imagery requests at all.
 */
export const MIN_IMAGERY_ZOOM = 9;
/** Web Mercator map scale at a zoom level (96 dpi, 256 px tiles). */
export const scaleAtZoom = (zoom) => 591657527.591555 / 2 ** zoom;
/** Layer minScale for MIN_IMAGERY_ZOOM (tiny tolerance so zoom 9.0 exactly still draws). */
export const IMAGERY_MIN_SCALE = scaleAtZoom(MIN_IMAGERY_ZOOM) * 1.001;
