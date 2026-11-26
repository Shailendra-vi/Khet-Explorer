import * as geodeticArea from "@arcgis/core/geometry/operators/geodeticAreaOperator.js";
import * as geodeticLength from "@arcgis/core/geometry/operators/geodeticLengthOperator.js";
import { webMercatorToGeographic } from "@arcgis/core/geometry/support/webMercatorUtils.js";

let loading;
/** Geodetic operators load their projection engine lazily. */
export function loadGeometryOps() {
  loading ??= Promise.all([
    geodeticArea.isLoaded() ? null : geodeticArea.load(),
    geodeticLength.isLoaded() ? null : geodeticLength.load(),
  ]);
  return loading;
}

const toGeographic = (g) => (g?.spatialReference?.isWebMercator ? webMercatorToGeographic(g) : g);

/** Geodetic metrics in metres / square metres. Operators must be loaded first. */
export function measureGeometry(geometry) {
  if (!geometry || !geodeticArea.isLoaded()) return {};
  try {
    const g = toGeographic(geometry);
    if (geometry.type === "polygon") {
      return { area: Math.abs(geodeticArea.execute(g)), perimeter: geodeticLength.execute(g) };
    }
    if (geometry.type === "polyline") return { length: geodeticLength.execute(g) };
  } catch (err) {
    console.warn("measureGeometry failed", err);
  }
  return {};
}

/** A sensible label anchor for a geometry. */
export function labelPoint(geometry) {
  if (!geometry) return null;
  if (geometry.type === "polygon") return geometry.centroid ?? geometry.extent?.center;
  if (geometry.type === "polyline") {
    const path = geometry.paths?.[0];
    if (!path?.length) return null;
    const [x, y] = path[Math.floor((path.length - 1) / 2)];
    return { type: "point", x, y, spatialReference: geometry.spatialReference };
  }
  return null;
}
