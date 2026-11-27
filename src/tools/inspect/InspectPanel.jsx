import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CalendarDays, ChartSpline as LineChart, Cloud, Crosshair, Loader2, MousePointerClick } from "lucide-react";
import { Segmented } from "@/components/ui/Segmented";
import { CropTimeline } from "./CropTimeline";
import { cancelTimeseries, loadTimeseries, useTimeseriesStore } from "./timeseries";
import Graphic from "@arcgis/core/Graphic.js";
import Point from "@arcgis/core/geometry/Point.js";
import { useMapView } from "@/map/MapContext";
import { markerLayer } from "@/map/engine";
import { useAppStore } from "@/store/useAppStore";
import { Hint, PanelSection } from "@/components/ui/PanelSection";
import { formatDate, formatLatLon } from "@/lib/format";
import { readPixel } from "./pixel";

const NDVI_CLASSES = [
  { max: 0, label: "Water / built-up", color: "#64748b" },
  { max: 0.2, label: "Bare soil or harvested", color: "#d8b365" },
  { max: 0.35, label: "Sparse or stressed crop", color: "#e9d66b" },
  { max: 0.55, label: "Moderate vegetation", color: "#7fc97f" },
  { max: Infinity, label: "Dense, healthy crop", color: "#1a9850" },
];
const classify = (v) => NDVI_CLASSES.find((c) => v <= c.max);

function Gauge({ label, value, gradient }) {
  const pct = value == null ? 0 : ((Math.max(-1, Math.min(1, value)) + 1) / 2) * 100;
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between">
        <span className="text-xs font-medium text-white/70">{label}</span>
        <span className="font-mono text-lg font-semibold tabular-nums text-white">{value == null ? "—" : value.toFixed(2)}</span>
      </div>
      <div className="relative h-2 rounded-full" style={{ backgroundImage: gradient }}>
        <motion.span
          initial={{ left: "50%" }}
          animate={{ left: `${pct}%` }}
          transition={{ type: "spring", stiffness: 200, damping: 24 }}
          className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-ink-900 shadow"
        />
      </div>
      <div className="mt-1 flex justify-between text-[10px] text-white/35">
        <span>−1</span>
        <span>0</span>
        <span>+1</span>
      </div>
    </div>
  );
}

const TABS = [
  { value: "timeline", label: <><LineChart className="h-3.5 w-3.5" /> Crop timeline</> },
  { value: "pixel", label: <><Crosshair className="h-3.5 w-3.5" /> Pixel</> },
];

const sameSpot = (a, b) => a && b && Math.abs(a.lon - b.lon) < 1e-7 && Math.abs(a.lat - b.lat) < 1e-7;

/** Inspect a clicked spot: crop-health timeline or a single pixel (both from Planetary Computer L2A). */
export function InspectPanel() {
  const view = useMapView();
  const [tab, setTab] = useState("timeline");
  const point = useAppStore((s) => s.inspectAt); // { lon, lat } of the last click (in the store so links can share it)
  const [state, setState] = useState({ status: "idle" });
  const abortRef = useRef(null);

  // Map click → remember the spot
  useEffect(() => {
    if (!view) return;
    const container = view.container;
    if (container) container.style.cursor = "crosshair";
    const handle = view.on("click", (e) => {
      e.stopPropagation();
      useAppStore.getState().setInspectAt({ lon: e.mapPoint.longitude, lat: e.mapPoint.latitude });
    });
    return () => {
      handle.remove();
      abortRef.current?.abort();
      cancelTimeseries();
      if (container) container.style.cursor = "";
    };
  }, [view]);

  // Marker on the inspected spot
  useEffect(() => {
    const clear = () => markerLayer.graphics.removeMany(markerLayer.graphics.filter((g) => g.attributes?.kind === "inspect"));
    clear();
    if (!point) return;
    markerLayer.add(
      new Graphic({
        geometry: new Point({ longitude: point.lon, latitude: point.lat }),
        attributes: { kind: "inspect" },
        symbol: { type: "simple-marker", style: "circle", size: 14, color: [0, 0, 0, 0], outline: { color: [110, 231, 183, 1], width: 2.5 } },
      }),
    );
    return clear;
  }, [point]);

  // Pixel tab: one light Planetary Computer read for the date the map is showing (cached; no Esri identify)
  const scene = useAppStore((s) => s.scene);
  const seasonId = useAppStore((s) => s.seasonId);
  useEffect(() => {
    if (tab !== "pixel" || !point) return;
    abortRef.current?.abort();
    const ctrl = (abortRef.current = new AbortController());
    setState({ status: "loading", point });
    readPixel(point, { scene, seasonId }, ctrl.signal)
      .then((data) => !ctrl.signal.aborted && setState({ status: data.empty ? "empty" : "done", point, data }))
      .catch((err) => !ctrl.signal.aborted && err?.name !== "AbortError" && setState({ status: "error", point }));
    return () => ctrl.abort();
  }, [tab, point, scene, seasonId]);

  // Timeline tab: load the series for a new spot
  useEffect(() => {
    if (tab !== "timeline" || !point) return;
    if (!sameSpot(useTimeseriesStore.getState().location, point)) loadTimeseries(point);
  }, [tab, point]);

  return (
    <div className="space-y-5">
      <Segmented options={TABS} value={tab} onChange={setTab} size="md" className="w-full [&>button]:flex-1" />
      {tab === "timeline" ? <CropTimeline point={point} /> : <PixelView state={state} />}
    </div>
  );
}

function PixelView({ state }) {
  const { status, point, data } = state;
  const cls = data?.ndvi != null ? classify(data.ndvi) : null;

  return (
    <div className="space-y-6">
      {status === "idle" && (
        <div className="grid place-items-center rounded-2xl border border-dashed border-white/10 px-6 py-10 text-center">
          <motion.div animate={{ scale: [1, 1.12, 1] }} transition={{ repeat: Infinity, duration: 2.2 }}>
            <Crosshair className="mb-3 h-8 w-8 text-leaf-300" />
          </motion.div>
          <p className="text-sm font-medium text-white">Click anywhere on the map</p>
          <p className="mt-1 text-xs text-white/50">We'll read the Sentinel-2 pixel there and estimate crop health.</p>
        </div>
      )}

      {status !== "idle" && (
        <PanelSection title="Location">
          <p className="font-mono text-xs tabular-nums text-white/80">{formatLatLon(point?.lat, point?.lon)}</p>
        </PanelSection>
      )}

      <AnimatePresence mode="wait">
        {status === "loading" && (
          <motion.div key="loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex items-center gap-2 text-xs text-white/60">
            <Loader2 className="h-4 w-4 animate-spin text-teal-glow" /> Reading pixel values…
          </motion.div>
        )}
        {status === "empty" && (
          <motion.p key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-xs text-white/60">
            No clear Sentinel-2 pass found here for this period. Try another spot or switch to "Latest clear view".
          </motion.p>
        )}
        {status === "error" && (
          <motion.p key="error" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-xs text-red-300">
            Couldn't read this pixel. The data service may be busy, so try again.
          </motion.p>
        )}
        {status === "done" && data && (
          <motion.div key={`${point?.lon}-${point?.lat}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
            {cls && (
              <div className="flex items-center gap-3 rounded-2xl p-4 ring-1 ring-white/10" style={{ background: `linear-gradient(135deg, ${cls.color}33, transparent)` }}>
                <span className="h-10 w-10 shrink-0 rounded-xl" style={{ background: cls.color }} />
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-white/45">Looks like</p>
                  <p className="text-[15px] font-semibold text-white">{cls.label}</p>
                </div>
              </div>
            )}

            <div className="space-y-4">
              <Gauge label="NDVI · vegetation" value={data.ndvi} gradient="linear-gradient(90deg,#64748b,#d8b365 50%,#7fc97f 70%,#1a9850)" />
              <Gauge label="NDMI · moisture" value={data.ndmi} gradient="linear-gradient(90deg,#b2182b,#fddbc7 50%,#67a9cf 75%,#2166ac)" />
            </div>

            <PanelSection title="Spectral signature">
              <div className="flex h-24 items-end gap-1">
                {data.bands.map((band, i) => {
                  const v = Math.max(0, data.reflectance[i] ?? 0);
                  return (
                    <div key={band.id} className="group relative flex h-full flex-1 flex-col items-center justify-end">
                      <motion.div
                        initial={{ height: 0 }}
                        animate={{ height: `${Math.min(100, v * 160)}%` }}
                        transition={{ type: "spring", stiffness: 160, damping: 20, delay: i * 0.02 }}
                        className="w-full rounded-t bg-gradient-to-t from-teal-glow/60 to-leaf-300"
                        style={{ minHeight: 2 }}
                        title={`${band.id} ${band.name} (${band.nm} nm): ${v.toFixed(3)}`}
                      />
                    </div>
                  );
                })}
              </div>
              <div className="flex gap-1">
                {data.bands.map((band) => (
                  <span key={band.id} className="flex-1 text-center font-mono text-[8px] text-white/40">
                    {band.id.replace(/^B0?/, "")}
                  </span>
                ))}
              </div>
              <p className="text-[10px] text-white/40">Surface reflectance per band (hover a bar for details).</p>
            </PanelSection>

            <PanelSection title="Scene">
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="flex items-center gap-2 rounded-xl bg-white/[0.04] px-3 py-2.5">
                  <CalendarDays className="h-3.5 w-3.5 text-sun-400" />
                  <span className="text-white/80">{formatDate(data.date)}</span>
                </div>
                <div className="flex items-center gap-2 rounded-xl bg-white/[0.04] px-3 py-2.5">
                  <Cloud className="h-3.5 w-3.5 text-sky-glow" />
                  <span className="text-white/80">{data.cloud == null ? "—" : `${Math.round(data.cloud * 100)}% cloud`}</span>
                </div>
              </div>
              <p className={`text-[11px] ${data.clear ? "text-leaf-300/80" : "text-sun-400"}`}>
                Pixel classified as: {data.sclLabel.toLowerCase()}
                {!data.clear && " (values may be unreliable)"}
              </p>
            </PanelSection>
          </motion.div>
        )}
      </AnimatePresence>

      <Hint icon={MousePointerClick}>
        Reads the pass the map is showing: the locked date, the selected season's clearest pass, or the latest clear one.
        Values are Level-2A surface reflectance from Planetary Computer, and repeat clicks on the same spot are instant.
      </Hint>
    </div>
  );
}
