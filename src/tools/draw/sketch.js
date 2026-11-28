/**
 * Headless sketching: SketchViewModel (no Calcite UI) + a tiny zustand store for the panel.
 */
import { create } from "zustand";
import SketchViewModel from "@arcgis/core/widgets/Sketch/SketchViewModel.js";
import Graphic from "@arcgis/core/Graphic.js";
import { sketchLayer, labelLayer } from "@/map/engine";
import { labelPoint, loadGeometryOps, measureGeometry } from "@/lib/geometry";
import { formatArea, formatLength } from "@/lib/format";
import { useAppStore } from "@/store/useAppStore";
import { t } from "@/i18n";

export const SYMBOLS = {
  polygon: { type: "simple-fill", color: [52, 211, 153, 0.16], outline: { color: [110, 231, 183, 1], width: 2 } },
  polyline: { type: "simple-line", color: [45, 212, 191, 1], width: 3, cap: "round", join: "round" },
  point: { type: "simple-marker", style: "circle", size: 11, color: [34, 211, 238, 1], outline: { color: [255, 255, 255, 1], width: 2 } },
};

export const useDrawStore = create(() => ({
  creating: null, // active create tool
  live: null, // { area, perimeter, length } while drawing
  shapes: [], // [{ id, name, type, area, perimeter, length }]
  selected: [],
  canUndo: false,
  canRedo: false,
}));

let svm = null;
let counters = { polygon: 0, polyline: 0, point: 0 };
const NAMES = { polygon: "draw.names.field", polyline: "draw.names.line", point: "draw.names.point" }; // translation keys

function labelText(shape) {
  const { areaUnit, lengthUnit } = useAppStore.getState();
  if (shape.type === "polygon") return formatArea(shape.area, areaUnit);
  if (shape.type === "polyline") return formatLength(shape.length, lengthUnit);
  return null;
}

/** Rebuild the shape list + on-map labels from the sketch layer (cheap; handful of graphics). */
export function refreshShapes() {
  const shapes = sketchLayer.graphics.toArray().map((g) => ({
    id: g.uid,
    name: g.attributes?.name ?? t("draw.names.shape"),
    type: g.geometry?.type,
    ...measureGeometry(g.geometry),
  }));
  labelLayer.removeAll();
  for (const shape of shapes) {
    const g = sketchLayer.graphics.find((x) => x.uid === shape.id);
    const text = labelText(shape);
    const at = labelPoint(g?.geometry);
    if (!text || !at) continue;
    labelLayer.add(
      new Graphic({
        geometry: at,
        symbol: {
          type: "text",
          text,
          color: [255, 255, 255, 1],
          haloColor: [7, 9, 13, 0.9],
          haloSize: 1.5,
          font: { size: 11, weight: "bold" },
        },
      }),
    );
  }
  useDrawStore.setState({ shapes, canUndo: svm?.canUndo() ?? false, canRedo: svm?.canRedo() ?? false });
}

export function getSketch(view) {
  if (svm && svm.view === view) return svm;
  loadGeometryOps().then(refreshShapes);

  svm = new SketchViewModel({
    view,
    layer: sketchLayer,
    polygonSymbol: SYMBOLS.polygon,
    polylineSymbol: SYMBOLS.polyline,
    pointSymbol: SYMBOLS.point,
    defaultUpdateOptions: { tool: "reshape", enableRotation: true, toggleToolOnClick: true },
    updateOnGraphicClick: false, // only editable from the panel / while Draw is open
  });

  svm.on("create", (e) => {
    if (e.state === "active" && e.graphic?.geometry) {
      useDrawStore.setState({ live: measureGeometry(e.graphic.geometry) });
    }
    if (e.state === "complete") {
      const type = e.graphic.geometry.type;
      counters[type] = (counters[type] ?? 0) + 1;
      e.graphic.attributes = { name: `${t(NAMES[type] ?? "draw.names.shape")} ${counters[type]}` };
      useDrawStore.setState({ creating: null, live: null });
      refreshShapes();
    }
    if (e.state === "cancel") useDrawStore.setState({ creating: null, live: null });
  });

  svm.on("update", (e) => {
    if (e.state === "active") {
      refreshShapes();
    }
    useDrawStore.setState({ selected: e.state === "complete" ? [] : e.graphics.map((g) => g.uid) });
    if (e.state === "complete") refreshShapes();
  });

  svm.on(["delete", "undo", "redo"], refreshShapes);

  // Relabel when units change
  useAppStore.subscribe((s, prev) => {
    if (s.areaUnit !== prev.areaUnit || s.lengthUnit !== prev.lengthUnit) refreshShapes();
  });

  return svm;
}

export function startCreate(view, tool) {
  const vm = getSketch(view);
  vm.cancel();
  useDrawStore.setState({ creating: tool, live: null });
  vm.create(tool).catch(() => {});
}

export function selectShape(view, id) {
  const vm = getSketch(view);
  const g = sketchLayer.graphics.find((x) => x.uid === id);
  if (!g) return;
  view.goTo({ target: g, zoom: Math.min(view.zoom, 16) }, { duration: 900, easing: "cubic-in-out" }).catch(() => {});
  vm.update(g, { tool: "reshape" });
}

export function deleteShape(id) {
  const g = sketchLayer.graphics.find((x) => x.uid === id);
  if (!g) return;
  svm?.cancel();
  sketchLayer.remove(g);
  refreshShapes();
}

export function clearAll() {
  svm?.cancel();
  sketchLayer.removeAll();
  counters = { polygon: 0, polyline: 0, point: 0 };
  refreshShapes();
}

export const undo = () => svm?.undo();
export const redo = () => svm?.redo();
export const cancelSketch = () => svm?.cancel();
