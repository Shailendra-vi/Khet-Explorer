import { useEffect } from "react";
import { watch, when } from "@arcgis/core/core/reactiveUtils.js";
import RasterFunction from "@arcgis/core/layers/support/RasterFunction.js";
import Theme from "@arcgis/core/views/Theme.js";
import { fadeLayer, s2Layer } from "./engine";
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
  const imageryVisible = useAppStore((s) => s.imageryVisible);
  const sceneOid = useAppStore((s) => s.scene?.oid ?? null);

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
    if (phase === "ready" && useAppStore.getState().imageryVisible) s2Layer.opacity = opacity;
  }, [opacity, phase]);

  // Imagery on/off (basemap-only mode), faded
  useEffect(() => {
    if (phase !== "ready") return;
    if (imageryVisible) {
      s2Layer.visible = true;
      fadeLayer(s2Layer, useAppStore.getState().opacity, 350);
    } else {
      fadeLayer(s2Layer, 0, 350).then(() => {
        if (!useAppStore.getState().imageryVisible) s2Layer.visible = false;
      });
    }
  }, [imageryVisible, phase]);

  // Mosaic rule: a locked scene wins; otherwise the season's best-scene rule
  useEffect(() => {
    if (sceneOid != null) {
      s2Layer.mosaicRule = { method: "lock-raster", lockRasterIds: [sceneOid], where: `objectid in (${sceneOid})`, ascending: false };
      return;
    }
    const season = getAvailableSeasons().find((s) => s.id === seasonId);
    s2Layer.mosaicRule = seasonMosaicRule(season);
  }, [seasonId, sceneOid]);

  // Keep the visual centre honest when the side panel covers part of the map
  useEffect(() => {
    if (!view) return;
    const desktop = window.matchMedia("(min-width: 768px)").matches;
    const left = desktop ? RAIL_WIDTH + (activeTool ? PANEL_WIDTH + 12 : 0) : 0;
    view.padding = { left, top: desktop ? 64 : 56, right: 0, bottom: desktop ? 36 : 0 };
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

    let updatingHandle;
    view.whenLayerView(s2Layer).then((lv) => {
      updatingHandle = watch(() => lv.updating, (u) => setImageryLoading(u), { initial: true });
    });

    return () => {
      cancelAnimationFrame(frame);
      move.remove();
      leave.remove();
      zoomHandle.remove();
      updatingHandle?.remove();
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
