import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Download, Expand, Loader2, Pentagon, Plus, RefreshCw, Square, Trash2, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import Graphic from "@arcgis/core/Graphic.js";
import { useMapView } from "@/map/MapContext";
import { flyTo, markerLayer, sketchLayer } from "@/map/engine";
import { useAppStore } from "@/store/useAppStore";
import { Segmented } from "@/components/ui/Segmented";
import { Hint, PanelSection } from "@/components/ui/PanelSection";
import { formatArea, formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { cancelSketch, deleteShape, getSketch, startCreate, useDrawStore } from "@/tools/draw/sketch";
import { RANGES } from "@/tools/inspect/timeseries";
import { ndviLabel, seasonMetrics, summarize } from "@/tools/inspect/summarize";
import { SeasonScorecard } from "@/tools/inspect/SeasonScorecard";
import { FieldMaps } from "./FieldMaps.jsx";
import { ChartSkeleton, ExpandedChart, MapDateBar, SummaryBlock, usePassPicking, useRangeStart } from "@/tools/inspect/CropTimeline";
import {
  addOverlay,
  cancelAreaSeries,
  fieldFromGraphic,
  loadAreaSeries,
  MAX_AREA_M2,
  OVERLAY_COLORS,
  refreshOverlay,
  removeOverlay,
  resetAreaSeries,
  resumeAreaSeries,
  seriesCsv,
  useAreaStore,
} from "./areaSeries";

const TimelineChart = lazy(() => import("@/tools/inspect/TimelineChart"));

const MAIN_COLOR = "#6ee7b7"; // same as the chart's NDVI line
const hexToRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const chipBtn =
  "flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-medium outline-none ring-1 transition focus-visible:ring-2 focus-visible:ring-teal-glow";

function uniformity(p) {
  if (!p || p.p10 == null) return null;
  const spread = p.p90 - p.p10;
  return { spread, level: spread < 0.15 ? "even" : spread < 0.3 ? "some" : "patchy" }; // area.uniformity.<level>
}

function Stat({ label, value, sub, accent }) {
  return (
    <div className="rounded-xl bg-white/[0.04] px-3 py-2.5 ring-1 ring-white/[0.06]">
      <p className="text-[9px] font-semibold uppercase tracking-[0.12em] text-white/45">{label}</p>
      <p className={cn("mt-0.5 text-[15px] font-semibold tabular-nums text-white", accent)}>{value}</p>
      {sub && <p className="truncate text-[10px] text-white/45">{sub}</p>}
    </div>
  );
}

/** Field analytics: pick or draw a polygon → crop health over every pass, computed server-side over the whole field. */
export function AreaPanel() {
  const { t, i18n } = useTranslation();
  const lang = i18n.resolvedLanguage;
  const view = useMapView();
  const shapes = useDrawStore((s) => s.shapes);
  const creating = useDrawStore((s) => s.creating);
  const areaUnit = useAppStore((s) => s.areaUnit);
  const showToast = useAppStore((s) => s.showToast);
  const { status, field, years, total, points, overlays } = useAreaStore();
  const [showNdmi, setShowNdmi] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const rangeStart = useRangeStart(years);
  const summary = useMemo(() => summarize(points), [points, lang]); // eslint-disable-line react-hooks/exhaustive-deps
  const { pick, pickHint, marks } = usePassPicking();
  const polygons = shapes.filter((s) => s.type === "polygon");
  const busy = status === "searching" || status === "sampling";
  const metrics = useMemo(() => (busy ? [] : seasonMetrics(points)), [points, busy, lang]); // eslint-disable-line react-hooks/exhaustive-deps
  const chartOverlays = useMemo(
    () => overlays.map((o) => ({ key: o.field.id, name: o.field.name, color: o.color, points: o.points })),
    [overlays],
  );
  const awaitingNew = useRef(false);
  const knownIds = useRef(new Set(polygons.map((p) => p.id)));

  /** Drawn polygon id → field descriptor (or null, with a message, if it's too big). */
  const fieldFor = (id) => {
    const g = sketchLayer.graphics.find((x) => x.uid === id);
    const shape = useDrawStore.getState().shapes.find((s) => s.id === id);
    if (!g || g.geometry?.type !== "polygon") return null;
    if (shape?.area > MAX_AREA_M2) {
      showToast(t("area.tooBig", { area: formatArea(shape.area, "km2") }), "warn");
      return null;
    }
    return { f: fieldFromGraphic(g, shape?.area), g };
  };

  const analyse = (id, { fly = false } = {}) => {
    const r = fieldFor(id);
    if (!r) return;
    if (fly) flyTo(view, r.g.geometry.extent.clone().expand(2), { duration: 900 });
    loadAreaSeries(r.f);
  };

  const toggleOverlay = (id) => {
    if (useAreaStore.getState().overlays.some((o) => o.field.id === id)) return removeOverlay(id);
    const r = fieldFor(id);
    if (r) addOverlay(r.f);
  };

  // Sketch engine (labels + drawing) while the panel is open
  useEffect(() => {
    if (!view) return;
    getSketch(view);
    resumeAreaSeries(); // runs interrupted by closing the panel
    return () => {
      cancelSketch();
      cancelAreaSeries();
    };
  }, [view]);

  // A polygon drawn from this panel is analysed right away. A reshaped field is re-analysed; a deleted one is dropped.
  useEffect(() => {
    const ids = polygons.map((p) => p.id);
    const added = ids.find((id) => !knownIds.current.has(id));
    knownIds.current = new Set(ids);
    if (added && awaitingNew.current) {
      awaitingNew.current = false;
      return analyse(added);
    }
    const { field: current, overlays: ovs } = useAreaStore.getState();
    for (const o of ovs) {
      const og = sketchLayer.graphics.find((x) => x.uid === o.field.id);
      if (!og) removeOverlay(o.field.id);
      else if (fieldFromGraphic(og).key !== o.field.key) refreshOverlay(fieldFromGraphic(og, shapes.find((x) => x.id === o.field.id)?.area));
    }
    if (!current) return;
    const g = sketchLayer.graphics.find((x) => x.uid === current.id);
    if (!g) return resetAreaSeries();
    if (fieldFromGraphic(g).key !== current.key) analyse(current.id);
  }, [shapes]);

  // Click a drawn field on the map to analyse it
  useEffect(() => {
    if (!view) return;
    const h = view.on("click", async (e) => {
      if (useDrawStore.getState().creating) return;
      const hit = await view.hitTest(e, { include: [sketchLayer] });
      const g = hit.results.find((r) => r.graphic?.geometry?.type === "polygon")?.graphic;
      if (g) analyse(g.uid);
    });
    return () => h.remove();
  }, [view]);

  // Outline the analysed field (and comparison fields) in their chart colours
  const outlineKey = [field?.id, field?.key, ...overlays.map((o) => `${o.field.id}${o.field.key}${o.color}`)].join("|");
  useEffect(() => {
    const clear = () => markerLayer.graphics.removeMany(markerLayer.graphics.filter((g) => g.attributes?.kind === "area-field"));
    clear();
    const { field: f, overlays: ovs } = useAreaStore.getState();
    const items = [f && { id: f.id, color: MAIN_COLOR }, ...ovs.map((o) => ({ id: o.field.id, color: o.color }))].filter(Boolean);
    for (const { id, color } of items) {
      const g = sketchLayer.graphics.find((x) => x.uid === id);
      if (!g) continue;
      markerLayer.add(
        new Graphic({
          geometry: g.geometry.clone(),
          attributes: { kind: "area-field" },
          symbol: { type: "simple-fill", color: [0, 0, 0, 0], outline: { color: [...hexToRgb(color), 1], width: 3 } },
        }),
      );
    }
    return clear;
  }, [outlineKey]);

  const draw = (tool) => {
    awaitingNew.current = true;
    startCreate(view, tool);
  };

  const downloadCsv = () => {
    const blob = new Blob([seriesCsv(points)], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `khet-${field.name.toLowerCase().replace(/\s+/g, "-")}-${years}y.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  const used = points.filter((p) => p.valid);
  const latest = used.at(-1);
  const uni = uniformity(latest);

  const chart = (height) => (
    <Suspense fallback={<ChartSkeleton height={height} />}>
      {points.length ? (
        <TimelineChart
          points={points}
          seasons={summary?.seasons}
          showNdmi={showNdmi}
          height={height}
          onPick={pick}
          pickHint={pickHint}
          marks={marks}
          rangeStart={rangeStart}
          overlays={chartOverlays}
          mainLabel={field?.name}
        />
      ) : (
        <ChartSkeleton height={height} />
      )}
    </Suspense>
  );

  return (
    <div className="space-y-6">
      {/* field picker */}
      <PanelSection title={t("area.field")}>
        {polygons.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {polygons.map((p) => {
              const active = field?.id === p.id;
              const ov = overlays.find((o) => o.field.id === p.id);
              const canAdd = field && !active && (ov || overlays.length < OVERLAY_COLORS.length);
              return (
                <div
                  key={p.id}
                  className={cn(
                    "flex items-center rounded-lg ring-1 transition",
                    active ? "bg-leaf-300/15 ring-leaf-300/50" : ov ? "ring-white/20" : "ring-white/10",
                  )}
                  style={ov ? { boxShadow: `inset 0 0 0 1px ${ov.color}88`, background: `${ov.color}14` } : undefined}
                >
                  <button
                    onClick={() => analyse(p.id, { fly: true })}
                    aria-pressed={active}
                    title={active ? t("area.analysed") : t("area.analyseThis")}
                    className={cn(
                      "flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-teal-glow",
                      active ? "text-leaf-300" : "text-white/75 hover:text-white",
                    )}
                  >
                    {ov ? <span className="h-2 w-2 rounded-full" style={{ background: ov.color }} /> : <Pentagon className="h-3.5 w-3.5" />}
                    {p.name}
                    <span className="font-normal opacity-60">{formatArea(p.area, areaUnit)}</span>
                  </button>
                  {canAdd && (
                    <button
                      onClick={() => toggleOverlay(p.id)}
                      aria-label={ov ? t("area.removeFromChart", { name: p.name }) : t("area.compareOnChart", { name: p.name })}
                      title={ov ? t("area.removeComparison") : t("area.compareChart")}
                      className="mr-1 grid h-5 w-5 place-items-center rounded-md text-white/50 outline-none hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-teal-glow"
                    >
                      {ov ? <X className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
                    </button>
                  )}
                  {active && (
                    <button
                      onClick={() => deleteShape(p.id)}
                      aria-label={t("area.deleteAria", { name: p.name })}
                      title={t("area.deleteTitle")}
                      className="mr-1 grid h-5 w-5 place-items-center rounded-md text-white/50 outline-none hover:bg-red-500/15 hover:text-red-300 focus-visible:ring-2 focus-visible:ring-teal-glow"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {creating ? (
          <div className="flex items-center justify-between gap-2 rounded-xl bg-teal-glow/10 px-3 py-2 text-[11px] text-teal-glow ring-1 ring-teal-glow/30">
            {creating === "rectangle" ? t("draw.tools.rectangle.hint") : t("draw.tools.polygon.hint")}
            <button onClick={cancelSketch} aria-label={t("area.cancelDrawing")} className="grid h-6 w-6 place-items-center rounded-md hover:bg-white/10">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <div className={cn("flex gap-2", !polygons.length && "rounded-2xl border border-dashed border-white/10 p-4")}>
            {!polygons.length && <p className="flex-1 text-xs text-white/55">{t("area.empty")}</p>}
            <div className={cn("flex gap-1.5", !polygons.length && "flex-col")}>
              <button onClick={() => draw("polygon")} className={cn(chipBtn, "text-teal-glow ring-teal-glow/30 hover:bg-teal-glow/10")}>
                <Pentagon className="h-3.5 w-3.5" /> {t("area.drawField")}
              </button>
              <button onClick={() => draw("rectangle")} className={cn(chipBtn, "text-white/70 ring-white/10 hover:bg-white/10 hover:text-white")}>
                <Square className="h-3.5 w-3.5" /> {t("draw.tools.rectangle.label")}
              </button>
            </div>
          </div>
        )}
        {polygons.length > 0 && !field && !creating && <p className="text-[11px] text-white/45">{t("area.pickField")}</p>}
        {field && polygons.length > 1 && !overlays.length && !creating && (
          <p className="text-[11px] text-white/45">{t("area.tipCompare")}</p>
        )}
      </PanelSection>

      {field && (
        <>
          <div className="flex items-center justify-between gap-2">
            <Segmented options={RANGES} value={years} onChange={(y) => loadAreaSeries(field, y)} />
            <div className="flex items-center gap-1">
              <button
                onClick={() => setShowNdmi((v) => !v)}
                aria-pressed={showNdmi}
                className={cn(
                  "rounded-lg px-2 py-1 text-[11px] font-medium outline-none ring-1 transition focus-visible:ring-2 focus-visible:ring-teal-glow",
                  showNdmi ? "bg-sky-400/15 text-sky-300 ring-sky-400/40" : "text-white/55 ring-white/10 hover:text-white",
                )}
              >
                + NDMI
              </button>
              <button
                onClick={downloadCsv}
                disabled={!points.length || busy}
                aria-label={t("area.downloadCsv")}
                title={t("area.downloadCsv")}
                className="grid h-7 w-7 place-items-center rounded-lg text-white/55 outline-none ring-1 ring-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-teal-glow disabled:opacity-30"
              >
                <Download className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => setExpanded(true)}
                disabled={!points.length}
                aria-label={t("chart.expand")}
                className="grid h-7 w-7 place-items-center rounded-lg text-white/55 outline-none ring-1 ring-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-teal-glow disabled:opacity-30"
              >
                <Expand className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div>
            {chart(210)}
            <div className="mt-2 flex items-center justify-between gap-2 text-[10px] text-white/40">
              <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="flex items-center gap-1"><span className="h-0.5 w-3 rounded bg-leaf-300" /> {overlays.length ? field.name : t("area.fieldNdvi")}</span>
                {overlays.map((o) => (
                  <span key={o.field.id} className="flex items-center gap-1">
                    <span className="h-0.5 w-3 rounded" style={{ background: o.color }} /> {o.field.name}
                    {(o.status === "searching" || o.status === "sampling") && <Loader2 className="h-2.5 w-2.5 animate-spin" />}
                  </span>
                ))}
                <span className="flex items-center gap-1"><span className="h-2 w-3 rounded-sm bg-leaf-300/20" /> p10–p90</span>
                {showNdmi && <span className="flex items-center gap-1"><span className="h-0.5 w-3 rounded bg-sky-400" /> NDMI</span>}
                <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full border border-slate-400" /> {t("chart.cloudy")}</span>
              </span>
              {points.length > 0 && <span className="shrink-0 tabular-nums">{t("chart.passes", { count: points.length })}</span>}
            </div>
          </div>

          <MapDateBar hasPoints={points.length > 0} />

          <AnimatePresence>
            {status === "checking" && (
              <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex items-center gap-2 text-[11px] text-white/45">
                <Loader2 className="h-3 w-3 animate-spin" /> {t("inspect.checking")}
              </motion.p>
            )}
            {busy && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                <div className="flex items-center gap-2 text-xs text-white/60">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-teal-glow" />
                  {status === "searching" ? t("area.searching") : t("area.analysing", { n: points.length, total })}
                </div>
                {status === "sampling" && total > 0 && (
                  <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/10">
                    <motion.div className="h-full rounded-full bg-gradient-to-r from-sun-400 to-leaf-300" animate={{ width: `${(points.length / total) * 100}%` }} />
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {status === "error" && (
            <button
              onClick={() => loadAreaSeries(field, years)}
              className="flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs text-red-200 ring-1 ring-red-400/30 hover:bg-red-500/10"
            >
              <RefreshCw className="h-3.5 w-3.5" /> {t("area.failed")}
            </button>
          )}
          {status === "empty" && <p className="text-xs text-white/55">{t("area.none")}</p>}

          {points.length > 0 && (
            <div className="grid grid-cols-2 gap-2">
              <Stat label={t("measure.area")} value={formatArea(field.area, areaUnit)} sub={field.name} />
              <Stat
                label={t("area.latestNdvi")}
                value={latest ? latest.ndvi.toFixed(2) : "—"}
                sub={latest ? `${formatDate(latest.date)} · ${ndviLabel(latest.ndvi)}` : t("area.noClearYet")}
                accent="text-leaf-300"
              />
              <Stat
                label={t("area.uniformity.label")}
                value={uni ? t(`area.uniformity.${uni.level}`) : "—"}
                sub={uni ? `p10–p90 ${latest.p10.toFixed(2)}–${latest.p90.toFixed(2)}` : undefined}
                accent={uni?.level === "patchy" ? "text-sun-400" : undefined}
              />
              <Stat label={t("area.clearPasses")} value={t("area.nOfTotal", { n: used.length, total: points.length })} sub={t("area.clearRule")} />
            </div>
          )}

          {points.length > 0 && <FieldMaps field={field} points={points} busy={busy} />}

          {overlays.length > 0 && <FieldComparison main={{ field, color: MAIN_COLOR, points }} overlays={overlays} metrics={metrics} />}

          <SummaryBlock summary={summary} />

          <SeasonScorecard metrics={metrics} />

          <Hint>
            {t("area.hint")}
          </Hint>

          <ExpandedChart open={expanded} onClose={() => setExpanded(false)} title={t("area.chartTitle", { name: field.name })}>
            {chart(420)}
            {summary && <p className="mt-4 text-sm text-white/70">{summary.sentences.join(" ")}</p>}
          </ExpandedChart>
        </>
      )}
    </div>
  );
}

/** Side-by-side numbers for the compared fields: latest NDVI and each recent season's peak. */
function FieldComparison({ main, overlays, metrics }) {
  const { t } = useTranslation();
  const rows = [main, ...overlays].map((r) => {
    const m = r === main ? metrics : seasonMetrics(r.points);
    const latest = r.points.filter((p) => p.valid).at(-1);
    return { ...r, m, latest };
  });
  // The last 3 seasons the main field has data for
  const seasons = metrics.slice(-3).map((m) => m.label);
  return (
    <PanelSection title={t("area.compared")}>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-[11px]">
          <thead className="text-[9px] uppercase tracking-[0.1em] text-white/40">
            <tr>
              <th className="pb-1.5 font-semibold">{t("area.field")}</th>
              <th className="pb-1.5 text-right font-semibold">{t("area.now")}</th>
              {seasons.map((l) => (
                <th key={l} className="pb-1.5 text-right font-semibold">
                  {l}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="tabular-nums text-white/80">
            {rows.map((r) => (
              <tr key={r.field.id} className="border-t border-white/[0.06]">
                <td className="py-1.5">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full" style={{ background: r.color }} />
                    {r.field.name}
                  </span>
                </td>
                <td className="py-1.5 text-right font-mono">{r.latest ? r.latest.ndvi.toFixed(2) : "—"}</td>
                {seasons.map((l) => {
                  const sm = r.m.find((x) => x.label === l);
                  return (
                    <td key={l} className="py-1.5 text-right font-mono">
                      {sm?.crop ? sm.peak.toFixed(2) : "—"}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-[10px] text-white/35">{t("area.comparedNote", { now: t("area.now") })}</p>
    </PanelSection>
  );
}
