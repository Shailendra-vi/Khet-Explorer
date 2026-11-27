/**
 * Map resources live here, outside React. Components get the view through MapContext.
 */
import ArcGISMap from "@arcgis/core/Map.js";
import Basemap from "@arcgis/core/Basemap.js";
import TileLayer from "@arcgis/core/layers/TileLayer.js";
import ImageryLayer from "@arcgis/core/layers/ImageryLayer.js";
import RasterFunction from "@arcgis/core/layers/support/RasterFunction.js";
import GraphicsLayer from "@arcgis/core/layers/GraphicsLayer.js";
import { IMAGERY_MIN_SCALE, SENTINEL2, getPreset } from "@/config/sentinel2";
import { prefersReducedMotion } from "@/lib/utils";

const basemap = new Basemap({
  id: "khet-dark-imagery",
  title: "Dark imagery",
  baseLayers: [
    new TileLayer({
      url: "https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer",
      // Muted so Sentinel-2 pops and the UI stays readable around the edges.
      effect: "brightness(0.55) saturate(0.6) contrast(1.05)",
    }),
  ],
  referenceLayers: [
    new TileLayer({
      url: "https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer",
      opacity: 0.85,
    }),
  ],
});

export const s2Layer = new ImageryLayer({
  id: "sentinel2",
  title: SENTINEL2.title,
  url: SENTINEL2.url,
  format: "jpgpng",
  opacity: 0, // faded in after the intro flight
  minScale: IMAGERY_MIN_SCALE, // no requests while zoomed out (see MIN_IMAGERY_ZOOM)
  rasterFunction: new RasterFunction({ functionName: getPreset("natural").rasterFunction }),
});

/** Sketches drawn by the user (Draw tool). */
export const sketchLayer = new GraphicsLayer({ id: "sketch", title: "My drawings" });

/** Area / length labels for drawn shapes (kept separate so they aren't editable). */
export const labelLayer = new GraphicsLayer({ id: "sketch-labels", title: "Drawing labels" });

/** Transient markers (inspect pin, locate dot). */
export const markerLayer = new GraphicsLayer({ id: "markers", title: "Markers" });

export const map = new ArcGISMap({
  basemap,
  layers: [s2Layer, sketchLayer, labelLayer, markerLayer],
});

const fadeTokens = new WeakMap();

/** Smoothly animate a layer's opacity. A newer fade on the same layer cancels the older one. */
export function fadeLayer(layer, to, duration = 900) {
  const token = {};
  fadeTokens.set(layer, token);
  if (prefersReducedMotion() || duration <= 0) {
    layer.opacity = to;
    return Promise.resolve();
  }
  const from = layer.opacity;
  const t0 = performance.now();
  return new Promise((resolve) => {
    const step = (t) => {
      if (fadeTokens.get(layer) !== token) return resolve(); // superseded
      const k = Math.min(1, (t - t0) / duration);
      const eased = 1 - Math.pow(1 - k, 3);
      layer.opacity = from + (to - from) * eased;
      if (k < 1) requestAnimationFrame(step);
      else resolve();
    };
    requestAnimationFrame(step);
  });
}

/** Camera move with the app's standard feel. Ignores interruptions (user grabbed the map). */
export function flyTo(view, target, { duration = 1800, easing = "cubic-in-out" } = {}) {
  if (!view) return Promise.resolve();
  const animate = !prefersReducedMotion();
  return view.goTo(target, { animate, duration, easing }).catch((err) => {
    if (err?.name !== "AbortError" && err?.name !== "view:goto-interrupted") console.warn(err);
  });
}
