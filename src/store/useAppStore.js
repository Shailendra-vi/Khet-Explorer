import { create } from "zustand";
import { safeStorage } from "@/lib/utils";

const WELCOMED_KEY = "khet.welcomed";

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
    set({ tourStep: 0, activeTool: null });
  },
  setTourStep: (tourStep) => set({ tourStep }),

  // Tools
  activeTool: null, // "imagery" | "indices" | "draw" | "measure" | "inspect" | null
  toggleTool: (id) =>
    set((s) => {
      const activeTool = s.activeTool === id ? null : id;
      return { activeTool, timelineOpen: activeTool === "scenes" ? true : s.timelineOpen };
    }),
  setTool: (activeTool) => set((s) => ({ activeTool, timelineOpen: activeTool === "scenes" ? true : s.timelineOpen })),

  // Sentinel-2 rendering
  presetId: "natural",
  setPreset: (presetId) => set({ presetId }),
  opacity: 1,
  setOpacity: (opacity) => set({ opacity }),
  // Choosing a season returns to the automatic mosaic (unlocks any selected scene).
  seasonId: "latest",
  setSeason: (seasonId) => set({ seasonId, scene: null }),

  // Show/hide the Sentinel-2 layer (basemap-only mode)
  imageryVisible: true,
  toggleImagery: () => set((s) => ({ imageryVisible: !s.imageryVisible })),

  // A single locked Sentinel-2 scene (null = automatic mosaic).
  // { oid, name, date, cloud, tile, satellite } — never persist oid (it changes daily).
  scene: null,
  selectScene: (scene) => set({ scene, imageryVisible: true }),
  clearScene: () => set({ scene: null }),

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
