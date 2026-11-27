import { Info, List, Loader2, MapPin, RefreshCw, Rows3, ZoomIn } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { useMapView } from "@/map/MapContext";
import { flyTo } from "@/map/engine";
import { Segmented } from "@/components/ui/Segmented";
import { Hint, PanelSection } from "@/components/ui/PanelSection";
import { formatLatLon } from "@/lib/format";
import { filterScenes, queryScenesAt, useScenesStore } from "./scenes";
import { SceneCard } from "./SceneCard";
import { SceneList } from "./SceneList";
import { CloudFilter, SeasonChips } from "./SceneFilters";

const VIEW_OPTIONS = [
  { value: "strip", label: <><Rows3 className="h-3.5 w-3.5" /> On map</> },
  { value: "list", label: <><List className="h-3.5 w-3.5" /> List</> },
];

export function ScenesPanel() {
  const view = useMapView();
  const { scenes, status, at } = useScenesStore();
  const filter = useAppStore((s) => s.sceneFilter);
  const timelineView = useAppStore((s) => s.timelineView);
  const setTimelineView = useAppStore((s) => s.setTimelineView);
  const timelineOpen = useAppStore((s) => s.timelineOpen);
  const setTimelineOpen = useAppStore((s) => s.setTimelineOpen);
  const matching = filterScenes(scenes, filter).filter((s) => s.matches).length;
  const clearest = scenes.length ? scenes.reduce((a, b) => (b.cloud < a.cloud ? b : a)) : null;

  return (
    <div className="space-y-6">
      <SceneCard />

      <PanelSection
        title="Passes over this spot"
        aside={
          status === "loading" ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-teal-glow" />
          ) : (
            <button
              onClick={() => view && queryScenesAt(view.center.clone())}
              disabled={!view || status === "zoom"}
              aria-label="Search again at map centre"
              className="grid h-6 w-6 place-items-center rounded-md text-white/45 outline-none hover:bg-white/10 hover:text-white disabled:opacity-30"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          )
        }
      >
        {status === "zoom" ? (
          <div className="rounded-2xl border border-dashed border-white/10 p-5 text-center">
            <p className="text-xs text-white/55">Zoom in to field level to list the satellite passes over the map centre.</p>
            <button
              onClick={() => flyTo(view, { zoom: 11 }, { duration: 1200 })}
              className="mx-auto mt-3 flex items-center gap-1.5 rounded-lg bg-leaf-300 px-3 py-1.5 text-xs font-semibold text-ink-950 outline-none hover:brightness-110 focus-visible:ring-2 focus-visible:ring-white"
            >
              <ZoomIn className="h-3.5 w-3.5" /> Zoom in
            </button>
          </div>
        ) : (
          <>
            {at && (
              <p className="flex items-center gap-1.5 font-mono text-[11px] text-white/45">
                <MapPin className="h-3 w-3" /> {formatLatLon(at.lat, at.lon)}
              </p>
            )}
            {status === "done" && (
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-white/[0.04] py-2.5">
                  <p className="text-lg font-semibold tabular-nums text-white">{scenes.length}</p>
                  <p className="text-[10px] uppercase tracking-wider text-white/40">Passes</p>
                </div>
                <div className="rounded-xl bg-white/[0.04] py-2.5">
                  <p className="text-lg font-semibold tabular-nums text-leaf-300">{matching}</p>
                  <p className="text-[10px] uppercase tracking-wider text-white/40">Match</p>
                </div>
                <div className="rounded-xl bg-white/[0.04] py-2.5">
                  <p className="text-lg font-semibold tabular-nums text-white">{clearest ? `${Math.round(clearest.cloud * 100)}%` : "—"}</p>
                  <p className="text-[10px] uppercase tracking-wider text-white/40">Clearest</p>
                </div>
              </div>
            )}
            {status === "error" && <p className="text-xs text-red-300">Couldn't reach the Sentinel-2 catalogue. Try the refresh button.</p>}
          </>
        )}
      </PanelSection>

      <PanelSection title="Filter">
        <SeasonChips />
        <CloudFilter />
      </PanelSection>

      <PanelSection title="Timeline" aside={<Segmented options={VIEW_OPTIONS} value={timelineView} onChange={setTimelineView} />}>
        {timelineView === "list" ? (
          <SceneList />
        ) : timelineOpen ? (
          <Hint icon={Info}>
            The timeline floats over the map. Drag it by its handle to move it, and double-click the handle to snap it back. Use ← → to
            step between passes.
          </Hint>
        ) : (
          <button
            onClick={() => setTimelineOpen(true)}
            className="w-full rounded-xl py-2.5 text-xs font-medium text-white/75 ring-1 ring-white/15 outline-none hover:bg-white/[0.06] focus-visible:ring-2 focus-visible:ring-teal-glow"
          >
            Show timeline on map
          </button>
        )}
      </PanelSection>

      <Hint icon={Info}>
        A new pass arrives every few days. Bar height and colour show how clear each one is: tall and green means cloud-free.
        Passes only cover the last ~14 months.
      </Hint>
    </div>
  );
}
