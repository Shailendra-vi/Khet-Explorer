/**
 * Planetary Computer passes on the map: the date picked on the crop timeline, or two dates in
 * split compare. Each pass is a WebTileLayer of PC's tiler for that one item (any date since 2015,
 * unlike Esri's ~14-month archive), rendered with the current preset.
 *
 * Swaps crossfade: the new layer loads invisibly on top of the old one, fades in, then the old one
 * is removed. Split compare clips the two slots with the SDK's headless SwipeViewModel; the divider
 * itself is our own React control (CompareDivider.jsx).
 */
import { useEffect } from "react";
import { when } from "@arcgis/core/core/reactiveUtils.js";
import WebTileLayer from "@arcgis/core/layers/WebTileLayer.js";
import TileInfo from "@arcgis/core/layers/support/TileInfo.js";
import Extent from "@arcgis/core/geometry/Extent.js";
import { geographicToWebMercator } from "@arcgis/core/geometry/support/webMercatorUtils.js";
import SwipeViewModel from "@arcgis/core/widgets/Swipe/SwipeViewModel.js";
import { fadeLayer, map, s2Layer } from "./engine";
import { pcTileTemplate } from "@/config/planetary";
import { IMAGERY_MIN_SCALE } from "@/config/sentinel2";
import { useAppStore } from "@/store/useAppStore";

// Tiles down to z14 (~10 m, Sentinel-2's native resolution); closer zooms upsample instead of re-requesting.
const tileInfo = TileInfo.create({ size: 256, numLODs: 15 });

const slots = {
  a: { key: null, layer: null, outgoing: [] }, // single date, or the left side of compare
  b: { key: null, layer: null, outgoing: [] }, // right side of compare
};
const ready = new WeakSet();
let swipe = null;
let swipePosition = 50;

const targetOpacity = () => useAppStore.getState().opacity;

/** Does the store ask for a Planetary Computer pass (picked date or compare), whether or not imagery is on? */
const pcWanted = (s) => !!(s.compare?.left || s.compare?.right || s.scene?.source === "pc");

function makeLayer(item, presetId) {
  const [xmin, ymin, xmax, ymax] = item.bbox ?? [];
  return new WebTileLayer({
    id: `pc-${item.id}-${presetId}`,
    title: `Sentinel-2 L2A ${new Date(item.date).toISOString().slice(0, 10)}`,
    urlTemplate: pcTileTemplate(item, presetId),
    tileInfo,
    // Only request tiles inside the scene's footprint (outside it the tiler returns 404s)
    ...(item.bbox && { fullExtent: geographicToWebMercator(new Extent({ xmin, ymin, xmax, ymax, spatialReference: { wkid: 4326 } })) }),
    copyright: "Sentinel-2 L2A · Microsoft Planetary Computer",
    minScale: IMAGERY_MIN_SCALE, // no tile requests while zoomed out
    opacity: 0,
  });
}

/** Resolves once the layer has drawn its first tiles (or after a timeout). */
async function whenDrawn(view, layer, timeout = 10_000) {
  const lv = await view.whenLayerView(layer);
  await Promise.race([
    when(() => !lv.updating, () => {}, { once: true }),
    new Promise((r) => setTimeout(r, timeout)),
  ]);
}

function syncSwipe(view) {
  const on = slots.a.layer && slots.b.layer;
  if (!on) {
    swipe?.destroy();
    swipe = null;
    return;
  }
  swipe ??= new SwipeViewModel({ view, direction: "horizontal", position: swipePosition });
  swipe.leadingLayers = [slots.a.layer, ...slots.a.outgoing];
  swipe.trailingLayers = [slots.b.layer, ...slots.b.outgoing];
}

function removeLayers(layers) {
  for (const l of layers) {
    map.remove(l);
    l.destroy();
  }
}

function refreshPcOnMap() {
  const shown = [slots.a.layer, slots.b.layer].some((l) => l && ready.has(l));
  // Esri comes back as soon as no PC pass is wanted; it leaves only once a PC pass has loaded.
  // (Imagery switched off keeps the flag, so switching it back on doesn't briefly re-add Esri.)
  if (!pcWanted(useAppStore.getState())) useAppStore.setState({ pcOnMap: false });
  else if (shown) useAppStore.setState({ pcOnMap: true });
}

async function setSlot(view, name, item, presetId) {
  const slot = slots[name];
  const key = item ? `${item.id}|${presetId}` : null;
  if (slot.key === key) return;
  slot.key = key;
  const old = slot.layer;

  if (!item) {
    slot.layer = null;
    const gone = [...slot.outgoing, ...(old ? [old] : [])];
    slot.outgoing = [];
    syncSwipe(view);
    refreshPcOnMap();
    if (!slots.a.layer && !slots.b.layer) useAppStore.getState().setImageryLoading(false);
    // The right side vanishes at once (it would otherwise flash full-width); a single date fades out.
    if (name === "b") removeLayers(gone);
    else Promise.all(gone.map((l) => fadeLayer(l, 0, 350))).then(() => removeLayers(gone));
    return;
  }

  const layer = makeLayer(item, presetId);
  slot.layer = layer;
  if (old) slot.outgoing.push(old);
  // On top of the previous pass of this slot (or just above the Esri layer)
  const below = old ?? s2Layer;
  map.add(layer, map.layers.indexOf(below) + 1);
  syncSwipe(view);

  useAppStore.getState().setImageryLoading(true);
  await whenDrawn(view, layer).catch(() => {});
  if (slot.layer !== layer) return; // superseded; a newer swap will clean this one up
  useAppStore.getState().setImageryLoading(false);
  ready.add(layer);
  refreshPcOnMap();
  await fadeLayer(layer, targetOpacity(), 450);
  if (slot.layer !== layer) return;
  const gone = slot.outgoing;
  slot.outgoing = [];
  syncSwipe(view); // drop the old layers from the clip lists before destroying them
  removeLayers(gone);
}

/** Move the split (0–100 % of the map width). */
export function setSwipePosition(pct) {
  swipePosition = Math.min(100, Math.max(0, pct));
  if (swipe) swipe.position = swipePosition;
}
export const getSwipePosition = () => swipePosition;

/** Keeps the Planetary Computer layers in sync with the store (chart pick / compare / preset / opacity / on-off). */
export function usePcImagery(view) {
  const presetId = useAppStore((s) => s.presetId);
  const opacity = useAppStore((s) => s.opacity);
  const imageryVisible = useAppStore((s) => s.imageryVisible);
  const aId = useAppStore((s) => (s.compare ? (s.compare.left ?? s.compare.right)?.id : s.scene?.source === "pc" ? s.scene.id : null));
  const bId = useAppStore((s) => (s.compare?.left && s.compare?.right ? s.compare.right.id : null));

  // Imagery switched off (basemap only) removes the PC layers from the map; switching on re-adds them.
  useEffect(() => {
    if (!view) return;
    const { compare, scene } = useAppStore.getState();
    const a = !imageryVisible ? null : compare ? (compare.left ?? compare.right) : scene?.source === "pc" ? scene : null;
    const b = imageryVisible && compare?.left && compare?.right ? compare.right : null;
    setSlot(view, "b", b, presetId);
    setSlot(view, "a", a, presetId);
    refreshPcOnMap();
  }, [view, aId, bId, presetId, imageryVisible]);

  // Opacity slider applies to loaded PC layers too
  useEffect(() => {
    for (const slot of Object.values(slots)) if (slot.layer && ready.has(slot.layer)) slot.layer.opacity = opacity;
  }, [opacity]);
}
