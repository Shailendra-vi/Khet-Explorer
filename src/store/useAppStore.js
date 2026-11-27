import { create } from "zustand";
import { safeStorage } from "@/lib/utils";
import { initialUrl } from "@/lib/urlState";
import { ALL_PRESETS } from "@/config/sentinel2";
import { getAvailableSeasons } from "@/config/seasons";

const WELCOMED_KEY = "khet.welcomed";

// Starting values from a shared link (validated; anything unknown falls back to the default)
const urlPreset = ALL_PRESETS.some((p) => p.id === initialUrl.preset) ? initialUrl.preset : "natural";
const urlSeason = getAvailableSeasons().some((s) => s.id === initialUrl.season) ? initialUrl.season : "latest";

/**
 * App state that React renders from. Only serialisable values live here —
 * the MapView and layers stay in src/map (refs/modules), never in the store.
 */
export const useAppStore = create((set, get) => ({
  // "loading" → splash visible · "intro" → camera flying · "ready" → explorer UI live
  phase: "loading",
  setPhase: (phase) => set({ phase }),

  // Welcome card + tour
  welcomeOpen: false,
  returningVisitor: safeStorage(WELCOMED_KEY) === "1",
  openWelcome: () => set({ welcomeOpen: true }),
  closeWelcome: () => {
    safeStorage(WELCOMED_KEY, "1");
    set({ welcomeOpen: false, returningVisitor: true });
  },
  tourStep: null,
  startTour: () => {
    get().closeWelcome();
    set({ tourStep: 0, activeTool: null, inspectAt: null });
  },
  setTourStep: (tourStep) => set({ tourStep }),

  // Tools
  activeTool: null, // "imagery" | "indices" | "draw" | "measure" | "inspect" | null
  // Leaving the Inspect tool forgets the inspected spot.
  toggleTool: (id) =>
    set((s) => {
      const activeTool = s.activeTool === id ? null : id;
      return { activeTool, timelineOpen: activeTool === "scenes" ? true : s.timelineOpen, ...(activeTool !== "inspect" && { inspectAt: null }) };
    }),
  setTool: (activeTool) =>
    set((s) => ({ activeTool, timelineOpen: activeTool === "scenes" ? true : s.timelineOpen, ...(activeTool !== "inspect" && { inspectAt: null }) })),

  // Sentinel-2 rendering
  presetId: urlPreset,
  setPreset: (presetId) => set({ presetId }),
  opacity: 1,
  setOpacity: (opacity) => set({ opacity }),
  // Choosing a season returns to the automatic mosaic (unlocks any selected scene).
  seasonId: urlSeason,
  setSeason: (seasonId) => set({ seasonId, scene: null, compare: null }),

  // Show/hide the Sentinel-2 layer (basemap-only mode)
  imageryVisible: initialUrl.imagery,
  toggleImagery: () => set((s) => ({ imageryVisible: !s.imageryVisible })),

  // A single locked Sentinel-2 pass (null = automatic season mosaic, i.e. "current imagery").
  //  source "esri": from the scene list → { oid, name, date, cloud, tile, satellite } (never persist oid; it changes daily)
  //  source "pc":   from the crop timeline → a Planetary Computer item { id, date, cloud, baseline, bbox }
  scene: null,
  selectScene: (scene) => set({ scene: { source: "esri", ...scene }, compare: null, imageryVisible: true }),
  showPcImage: (item) => set({ scene: { source: "pc", ...item }, compare: null, imageryVisible: true }),
  clearScene: () => set({ scene: null, compare: null }),
  // True once a Planetary Computer image has loaded on the map (the Esri layer then fades out).
  pcOnMap: false,

  // Split compare of two Planetary Computer passes. `target` = the side the next chart click fills.
  // { left: item | null, right: item | null, target: "left" | "right" }
  compare: null,
  startCompare: () =>
    set((s) => {
      const left = s.scene?.source === "pc" ? s.scene : null;
      return { compare: { left, right: null, target: left ? "right" : "left" }, imageryVisible: true };
    }),
  setCompareSide: (item) =>
    set((s) => {
      if (!s.compare) return {};
      const { target } = s.compare;
      const other = target === "left" ? "right" : "left";
      const next = { ...s.compare, [target]: item };
      if (!next[other]) next.target = other; // fill the empty side next
      return { compare: next, imageryVisible: true };
    }),
  setCompareTarget: (target) => set((s) => (s.compare ? { compare: { ...s.compare, target } } : {})),
  swapCompare: () => set((s) => (s.compare ? { compare: { ...s.compare, left: s.compare.right, right: s.compare.left } } : {})),
  // Leave split view but keep showing one of the two dates
  exitCompare: () =>
    set((s) => {
      const keep = s.compare?.left ?? s.compare?.right;
      return { compare: null, scene: keep ? { ...keep, source: "pc" } : s.scene };
    }),

  // Spot being inspected (Inspect tool) → { lon, lat } | null. In the store so it can be shared by URL.
  inspectAt: null,
  setInspectAt: (inspectAt) => set({ inspectAt }),

  // Scene timeline
  timelineOpen: false,
  setTimelineOpen: (timelineOpen) => set({ timelineOpen }),
  timelineView: safeStorage("khet.timelineView") === "list" ? "list" : "strip",
  setTimelineView: (timelineView) => {
    safeStorage("khet.timelineView", timelineView);
    set({ timelineView, timelineOpen: true });
  },
  sceneFilter: { maxCloud: 0.3, season: "all" },
  setSceneFilter: (patch) => set((s) => ({ sceneFilter: { ...s.sceneFilter, ...patch } })),
  imageryLoading: false,
  setImageryLoading: (imageryLoading) => set({ imageryLoading }),

  // Units shared by Draw and Measure
  areaUnit: "ha",
  setAreaUnit: (areaUnit) => set({ areaUnit }),
  lengthUnit: "km",
  setLengthUnit: (lengthUnit) => set({ lengthUnit }),

  // Map readouts
  cursor: null, // { lat, lon }
  setCursor: (cursor) => set({ cursor }),
  zoom: null,
  setZoom: (zoom) => set({ zoom }),

  // Current quick-start region (shows an info chip)
  regionId: null,
  setRegion: (regionId) => set({ regionId }),

  // Lightweight toasts
  toast: null,
  showToast: (message, tone = "info") => set({ toast: { id: Date.now(), message, tone } }),
  clearToast: () => set({ toast: null }),
}));
