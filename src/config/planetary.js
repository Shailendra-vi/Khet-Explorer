/**
 * Microsoft Planetary Computer: Sentinel-2 L2A (surface reflectance, 2015–present).
 * Public, no key, CORS "*". Used for point time series (much faster than locking
 * individual scenes on Esri's dynamic image service, which reads cold source files).
 */
export const PC = {
  stacSearch: "https://planetarycomputer.microsoft.com/api/stac/v1/search",
  point: (lon, lat) => `https://planetarycomputer.microsoft.com/api/data/v1/item/point/${lon},${lat}`,
  collection: "sentinel-2-l2a",
  /** Assets sampled per scene for time series: blue, red, NIR, SWIR1 and the scene classification layer. */
  assets: ["B02", "B04", "B08", "B11", "SCL"],
  /** Full L2A band set (no B10 cirrus in L2A) for the single-pixel readout. */
  allBands: [
    { id: "B01", name: "Coastal aerosol", nm: 443 },
    { id: "B02", name: "Blue", nm: 490 },
    { id: "B03", name: "Green", nm: 560 },
    { id: "B04", name: "Red", nm: 665 },
    { id: "B05", name: "Red edge 1", nm: 705 },
    { id: "B06", name: "Red edge 2", nm: 740 },
    { id: "B07", name: "Red edge 3", nm: 783 },
    { id: "B08", name: "NIR", nm: 842 },
    { id: "B8A", name: "Narrow NIR", nm: 865 },
    { id: "B09", name: "Water vapour", nm: 945 },
    { id: "B11", name: "SWIR 1", nm: 1610 },
    { id: "B12", name: "SWIR 2", nm: 2190 },
  ],
  attribution: "Sentinel-2 L2A via Microsoft Planetary Computer",
};

const TILES = "https://planetarycomputer.microsoft.com/api/data/v1/item/tiles/WebMercatorQuad/{level}/{col}/{row}@1x";
const GAMMA = "Gamma RGB 3.7 Saturation 1.5 Sigmoidal RGB 15 0.35";
const GAMMA_NEW = "Gamma RGB 3.2 Saturation 0.8 Sigmoidal RGB 25 0.35"; // natural colour, baseline ≥ 04.00

/**
 * Our presets → Planetary Computer render parameters (mirrors PC's own sentinel-2-l2a renders).
 * Indices subtract the +1000 DN offset on newer baselines so the map matches the chart values.
 */
function renderParams(presetId, baseline) {
  const offset = Number(baseline) >= 4;
  const rgb = (assets, formula = GAMMA) => ({ assets, color_formula: formula });
  const nd = (a, b, rescale, colormap) => ({
    expression: offset ? `(${a}-${b})/(${a}+${b}-2000)` : `(${a}-${b})/(${a}+${b})`,
    asset_as_band: "true",
    rescale,
    colormap_name: colormap,
  });
  switch (presetId) {
    case "agriculture": return rgb(["B11", "B08", "B02"]);
    case "cir": return rgb(["B08", "B04", "B03"]);
    case "swir": return rgb(["B12", "B8A", "B04"]);
    case "ndvi": return nd("B08", "B04", "-0.2,0.9", "rdylgn");
    case "ndmi": return nd("B08", "B11", "-0.4,0.6", "rdbu");
    default: return rgb(["B04", "B03", "B02"], offset ? GAMMA_NEW : GAMMA);
  }
}

/** WebTileLayer URL template showing one L2A item with one of our presets. */
export function pcTileTemplate(item, presetId) {
  const q = new URLSearchParams({ collection: PC.collection, item: item.id, nodata: "0" });
  for (const [k, v] of Object.entries(renderParams(presetId, item.baseline))) {
    if (Array.isArray(v)) v.forEach((x) => q.append(k, x));
    else q.set(k, v);
  }
  // Spaces must be %20, not "+": the ArcGIS SDK re-encodes the template's query and would turn "+" into a
  // literal %2B, which breaks color_formula ("Gamma+RGB…") with a 500. (A real "+" is already %2B here.)
  return `${TILES}?${q.toString().replace(/\+/g, "%20")}`;
}

/**
 * L2A DN → surface reflectance. Processing baseline ≥ 04.00 (from 25 Jan 2022) adds +1000 to DNs
 * (ESA harmonisation offset); Planetary Computer serves the values unmodified.
 */
export const toReflectance = (dn, baseline) => (dn - (Number(baseline) >= 4 ? 1000 : 0)) / 10000;

/** Sentinel-2 Scene Classification Layer (SCL) codes. */
export const SCL = {
  0: { label: "No data", valid: false },
  1: { label: "Saturated / defective", valid: false },
  2: { label: "Dark area / shadow", valid: false },
  3: { label: "Cloud shadow", valid: false },
  4: { label: "Vegetation", valid: true },
  5: { label: "Bare soil", valid: true },
  6: { label: "Water", valid: true },
  7: { label: "Unclassified", valid: true },
  8: { label: "Cloud (medium)", valid: false },
  9: { label: "Cloud (high)", valid: false },
  10: { label: "Thin cirrus", valid: false },
  11: { label: "Snow / ice", valid: false },
};
