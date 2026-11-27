/**
 * Sentinel-2 service configuration.
 * MVP uses Esri "Sentinel-2 Views" (public, L1C, rolling ~14 months).
 * Switching to L2A later should only change this file (see docs/PLAN.md).
 */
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
    { id: "B1", name: "Coastal aerosol", nm: 443 },
    { id: "B2", name: "Blue", nm: 490 },
    { id: "B3", name: "Green", nm: 560 },
    { id: "B4", name: "Red", nm: 665 },
    { id: "B5", name: "Red edge 1", nm: 705 },
    { id: "B6", name: "Red edge 2", nm: 740 },
    { id: "B7", name: "Red edge 3", nm: 783 },
    { id: "B8", name: "NIR", nm: 842 },
    { id: "B8A", name: "Narrow NIR", nm: 865 },
    { id: "B9", name: "Water vapour", nm: 945 },
    { id: "B10", name: "Cirrus", nm: 1375 },
    { id: "B11", name: "SWIR 1", nm: 1610 },
    { id: "B12", name: "SWIR 2", nm: 2190 },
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
    label: "Natural colour",
    bands: "B4 · B3 · B2",
    rasterFunction: "Natural Color with DRA",
    blurb: "What your eye would see from orbit.",
    swatch: "linear-gradient(135deg,#5b7a3a 0%,#a8a07a 45%,#6b8fa8 100%)",
  },
  {
    id: "agriculture",
    label: "Agriculture",
    bands: "B11 · B8 · B2",
    rasterFunction: "Agriculture with DRA",
    blurb: "Healthy crops glow bright green; bare soil turns mauve.",
    swatch: "linear-gradient(135deg,#1f9d55 0%,#7ee08a 40%,#b37fa8 100%)",
  },
  {
    id: "cir",
    label: "Colour infrared",
    bands: "B8 · B4 · B3",
    rasterFunction: "Color Infrared with DRA",
    blurb: "Vigorous vegetation shows as vivid red.",
    swatch: "linear-gradient(135deg,#b3122e 0%,#e2557a 45%,#5fa3b8 100%)",
  },
  {
    id: "swir",
    label: "Short-wave IR",
    bands: "B12 · B8A · B4",
    rasterFunction: "Short-wave Infrared with DRA",
    blurb: "Cuts through haze; highlights moisture and burn scars.",
    swatch: "linear-gradient(135deg,#2c7a3f 0%,#c9a25c 50%,#3d5a80 100%)",
  },
];

export const INDEX_PRESETS = [
  {
    id: "ndvi",
    label: "NDVI",
    long: "Vegetation health",
    formula: "(B8 − B4) / (B8 + B4)",
    rasterFunction: "NDVI Colormap",
    blurb: "How green and vigorous the crop canopy is. The go-to crop health index.",
    legend: {
      gradient: "linear-gradient(90deg,#8c510a,#d8b365,#f6e8c3,#c7eae5,#5ab4ac,#1a9850,#006837)",
      min: "Bare / water",
      max: "Dense healthy crop",
    },
  },
  {
    id: "ndmi",
    label: "NDMI",
    long: "Crop moisture",
    formula: "(B8 − B11) / (B8 + B11)",
    rasterFunction: "NDMI Colorized",
    blurb: "Water content in leaves. Spots drought stress before it's visible.",
    legend: {
      gradient: "linear-gradient(90deg,#b2182b,#ef8a62,#fddbc7,#d1e5f0,#67a9cf,#2166ac)",
      min: "Dry / stressed",
      max: "Well watered",
    },
  },
];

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
