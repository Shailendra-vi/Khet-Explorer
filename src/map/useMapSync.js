import { useEffect } from "react";
import { watch, when } from "@arcgis/core/core/reactiveUtils.js";
import RasterFunction from "@arcgis/core/layers/support/RasterFunction.js";
import Theme from "@arcgis/core/views/Theme.js";
import { fadeLayer, map, s2Layer } from "./engine";
import { useAppStore } from "@/store/useAppStore";
import { getPreset } from "@/config/sentinel2";
import { getAvailableSeasons, seasonMosaicRule } from "@/config/seasons";

export const RAIL_WIDTH = 76; // px: 12 gap + 52 rail + 12 gap (panel starts at left-[76px])
export const PANEL_WIDTH = 360;

/** Keeps the MapView and Sentinel-2 layer in sync with the app store. */
export function useMapSync(view) {
  const presetId = useAppStore((s) => s.presetId);
  const opacity = useAppStore((s) => s.opacity);
  const seasonId = useAppStore((s) => s.seasonId);
  const activeTool = useAppStore((s) => s.activeTool);
  const phase = useAppStore((s) => s.phase);
  const sceneOid = useAppStore((s) => (s.scene?.source === "esri" ? s.scene.oid : null));
  // A Planetary Computer pass (chart pick / compare) replaces the Esri layer while it's on the map
  const esriOn = useAppStore((s) => s.imageryVisible && !s.pcOnMap);

  // One-time view setup
  useEffect(() => {
    if (!view) return;
    view.constraints = { minZoom: 2, maxZoom: 18, snapToZoom: false };
    view.theme = new Theme({ accentColor: "#34d399", textColor: "#ffffff" });
    view.background = { color: "#07090d" };
  }, [view]);

  // Raster function preset
  useEffect(() => {
    s2Layer.rasterFunction = new RasterFunction({ functionName: getPreset(presetId).rasterFunction });
  }, [presetId]);

  // Opacity (only once the intro has faded the layer in, and while visible)
  useEffect(() => {
    if (phase === "ready" && esriOn) s2Layer.opacity = opacity;
  }, [opacity, phase]);

  // Imagery on/off (basemap-only mode, or a Planetary Computer pass on top).
  // Off = the layer is removed from the map after a short fade (not just hidden), so it makes no requests.
  useEffect(() => {
    if (phase !== "ready") return;
    if (esriOn) {
      if (!map.layers.includes(s2Layer)) {
        s2Layer.opacity = 0;
        map.add(s2Layer, 0); // bottom of the operational layers, under any Planetary Computer pass
      }
      fadeLayer(s2Layer, useAppStore.getState().opacity, 350);
    } else {
      fadeLayer(s2Layer, 0, 350).then(() => {
        const s = useAppStore.getState();
        if (!s.imageryVisible || s.pcOnMap) map.remove(s2Layer);
      });
    }
  }, [esriOn, phase]);

  // Mosaic rule: a locked scene wins; otherwise the season's best-scene rule
  useEffect(() => {
    if (sceneOid != null) {
      s2Layer.mosaicRule = { method: "lock-raster", lockRasterIds: [sceneOid], where: `objectid in (${sceneOid})`, ascending: false };
      return;
    }
    const season = getAvailableSeasons().find((s) => s.id === seasonId);
    s2Layer.mosaicRule = seasonMosaicRule(season);
  }, [seasonId, sceneOid]);

  // Padding keeps goTo/zoom targets centred in the part of the map the side panel doesn't cover.
  // Changing padding normally re-centres the map (it jumps sideways when the panel opens/closes),
  // so we re-centre on whatever is already under the new padded centre: the imagery stays put.
  useEffect(() => {
    if (!view) return;
    const desktop = window.matchMedia("(min-width: 768px)").matches;
    const left = desktop ? RAIL_WIDTH + (activeTool ? PANEL_WIDTH + 12 : 0) : 0;
    const padding = { left, top: desktop ? 64 : 56, right: 0, bottom: desktop ? 36 : 0 };
    const keepStill = view.ready && view.width > 0 && !view.animation;
    const center = keepStill
      ? view.toMap({
          x: padding.left + (view.width - padding.left - padding.right) / 2,
          y: padding.top + (view.height - padding.top - padding.bottom) / 2,
        })
      : null;
    view.padding = padding;
    if (center) view.center = center;
  }, [view, activeTool]);

  // Cursor readout (throttled to animation frames) + zoom + imagery loading state
  useEffect(() => {
    if (!view) return;
    const { setCursor, setZoom, setImageryLoading } = useAppStore.getState();
    let frame = 0;
    let last = null;
    const move = view.on("pointer-move", (e) => {
      last = e;
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const p = view.toMap({ x: last.x, y: last.y });
        if (p) setCursor({ lat: p.latitude, lon: p.longitude });
      });
    });
    const leave = view.on("pointer-leave", () => setCursor(null));
    const zoomHandle = watch(() => view.zoom, (z) => setZoom(z), { initial: true });

    // The layer view is recreated each time the layer is added back, so follow create/destroy
    let updatingHandle;
    const track = (lv) => {
      updatingHandle?.remove();
      updatingHandle = watch(() => lv.updating, (u) => setImageryLoading(u), { initial: true });
    };
    view.whenLayerView(s2Layer).then(track, () => {});
    const created = view.on("layerview-create", (e) => e.layer === s2Layer && track(e.layerView));
    const destroyed = view.on("layerview-destroy", (e) => {
      if (e.layer !== s2Layer) return;
      updatingHandle?.remove();
      updatingHandle = null;
      setImageryLoading(false);
    });

    return () => {
      cancelAnimationFrame(frame);
      move.remove();
      leave.remove();
      zoomHandle.remove();
      updatingHandle?.remove();
      created.remove();
      destroyed.remove();
    };
  }, [view]);
}

/** Resolves when the view has finished its first draw (or after a timeout). */
export function whenViewSettled(view, timeout = 4000) {
  return Promise.race([
    when(() => view.ready && !view.updating, () => {}, { once: true }),
    new Promise((r) => setTimeout(r, timeout)),
  ]);
}
