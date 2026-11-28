import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Eraser, MoveHorizontal, Pentagon, Play } from "lucide-react";
import { useTranslation } from "react-i18next";
import AreaMeasurementAnalysis from "@arcgis/core/analysis/AreaMeasurementAnalysis.js";
import DistanceMeasurementAnalysis from "@arcgis/core/analysis/DistanceMeasurementAnalysis.js";
import { watch } from "@arcgis/core/core/reactiveUtils.js";
import { useMapView } from "@/map/MapContext";
import { useAppStore } from "@/store/useAppStore";
import { Segmented } from "@/components/ui/Segmented";
import { Hint, PanelSection } from "@/components/ui/PanelSection";
import { loadGeometryOps, measureGeometry } from "@/lib/geometry";
import { formatArea, formatLength } from "@/lib/format";
import { areaOptions } from "@/tools/draw/DrawPanel";
import { cn } from "@/lib/utils";

const lengthOptions = (t) => ["km", "m", "mi"].map((u) => ({ value: u, label: t(`units.${u}.short`) }));

/** Big animated number for results. */
function Readout({ label, value, accent }) {
  return (
    <div className="rounded-xl bg-white/[0.04] p-3 ring-1 ring-white/5">
      <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-white/40">{label}</p>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.p
          key={value}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.15 }}
          className={cn("mt-1 font-mono text-xl font-semibold tabular-nums", accent ? "text-leaf-300" : "text-white")}
        >
          {value}
        </motion.p>
      </AnimatePresence>
    </div>
  );
}

export function MeasurePanel() {
  const { t } = useTranslation();
  const MODES = [
    { value: "distance", label: <><MoveHorizontal className="h-3.5 w-3.5" /> {t("measure.distance")}</> },
    { value: "area", label: <><Pentagon className="h-3.5 w-3.5" /> {t("measure.area")}</> },
  ];
  const view = useMapView();
  const [mode, setMode] = useState("distance");
  const [result, setResult] = useState(null);
  const [placing, setPlacing] = useState(false);
  const areaUnit = useAppStore((s) => s.areaUnit);
  const setAreaUnit = useAppStore((s) => s.setAreaUnit);
  const lengthUnit = useAppStore((s) => s.lengthUnit);
  const setLengthUnit = useAppStore((s) => s.setLengthUnit);
  const session = useRef(null);
  const runId = useRef(0);

  const stop = () => {
    runId.current++;
    const s = session.current;
    if (!s) return;
    s.abort.abort();
    s.watcher.remove();
    view?.analyses.remove(s.analysis);
    session.current = null;
    setPlacing(false);
  };

  const start = async (m = mode) => {
    if (!view) return;
    stop();
    const id = runId.current;
    setResult(null);
    await loadGeometryOps();
    if (id !== runId.current) return; // superseded while loading
    const analysis = m === "area" ? new AreaMeasurementAnalysis() : new DistanceMeasurementAnalysis();
    view.analyses.add(analysis);
    const watcher = watch(
      () => analysis.geometry,
      (g) => setResult(g ? measureGeometry(g) : null),
    );
    const abort = new AbortController();
    session.current = { analysis, watcher, abort };
    setPlacing(true);
    try {
      const av = await view.whenAnalysisView(analysis);
      await av.place({ signal: abort.signal });
    } catch (err) {
      if (err?.name !== "AbortError") console.warn(err);
    } finally {
      if (session.current?.analysis === analysis) setPlacing(false);
    }
  };

  // Start measuring straight away; clean up on leave.
  useEffect(() => {
    if (view) start("distance");
    return stop;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);

  const switchMode = (m) => {
    setMode(m);
    start(m);
  };

  const clear = () => {
    stop();
    setResult(null);
  };

  return (
    <div className="space-y-7">
      <PanelSection>
        <Segmented options={MODES} value={mode} onChange={switchMode} size="md" className="w-full [&>button]:flex-1" />
        <p className="text-xs text-white/55">
          {placing
            ? mode === "area"
              ? t("measure.placingArea")
              : t("measure.placingDistance")
            : t("measure.finished")}
        </p>
      </PanelSection>

      <PanelSection
        title={t("measure.result")}
        aside={
          mode === "area" ? (
            <Segmented
              options={areaOptions(t)}
              value={areaUnit}
              onChange={setAreaUnit}
            />
          ) : (
            <Segmented options={lengthOptions(t)} value={lengthUnit} onChange={setLengthUnit} />
          )
        }
      >
        {mode === "area" ? (
          <div className="grid grid-cols-2 gap-2">
            <Readout label={t("measure.area")} value={formatArea(result?.area, areaUnit)} accent />
            <Readout label={t("measure.perimeter")} value={formatLength(result?.perimeter, lengthUnit)} />
          </div>
        ) : (
          <Readout label={t("measure.distance")} value={formatLength(result?.length, lengthUnit)} accent />
        )}

        <div className="flex gap-2">
          <button
            onClick={() => start()}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-leaf-300 to-teal-glow py-2.5 text-xs font-semibold text-ink-950 outline-none transition hover:brightness-110 focus-visible:ring-2 focus-visible:ring-white active:scale-[0.98]"
          >
            <Play className="h-3.5 w-3.5" /> {t("measure.new")}
          </button>
          <button
            onClick={clear}
            className="flex items-center gap-2 rounded-xl px-4 text-xs text-white/70 ring-1 ring-white/10 outline-none transition hover:bg-white/[0.06] hover:text-white focus-visible:ring-2 focus-visible:ring-teal-glow"
          >
            <Eraser className="h-3.5 w-3.5" /> {t("measure.clear")}
          </button>
        </div>
      </PanelSection>

      <Hint icon={Pentagon}>
        {t("measure.hint")}
      </Hint>
    </div>
  );
}
