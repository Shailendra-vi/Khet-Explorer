import { lazy, Suspense, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeftRight, CloudOff, Columns2, Expand, Loader2, MousePointerClick, RefreshCw, RotateCcw, Sparkles, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Segmented } from "@/components/ui/Segmented";
import { PanelSection } from "@/components/ui/PanelSection";
import { useAppStore } from "@/store/useAppStore";
import { formatDate, formatLatLon } from "@/lib/format";
import { cn } from "@/lib/utils";
import { SEASON_COLORS } from "@/config/seasons";
import { COMPARE_COLORS } from "@/components/layout/CompareDivider";
import { loadTimeseries, RANGES, useTimeseriesStore } from "./timeseries";
import { seasonMetrics, summarize } from "./summarize";
import { SeasonScorecard } from "./SeasonScorecard";

const TimelineChart = lazy(() => import("./TimelineChart"));

export function ChartSkeleton({ height }) {
  return (
    <div style={{ height }} className="relative overflow-hidden rounded-xl bg-white/[0.03]">
      <div className="absolute inset-0 bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.05),transparent)] bg-[length:200%_100%] motion-safe:animate-shimmer" />
    </div>
  );
}

export function useRangeStart(years) {
  return useMemo(() => {
    const d = new Date();
    d.setFullYear(d.getFullYear() - years);
    return d;
  }, [years]);
}

/** Full-screen version of the chart for a closer look. */
export function ExpandedChart({ open, onClose, children, title }) {
  const { t } = useTranslation();
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[80] grid place-items-center bg-ink-950/70 p-4 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label={title}
        >
          <motion.div
            initial={{ scale: 0.94, y: 12 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.96, opacity: 0 }}
            transition={{ type: "spring", stiffness: 320, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
            className="glass w-[min(1000px,100%)] rounded-[22px] p-6"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-[15px] font-semibold text-white">{title}</h2>
              <button onClick={onClose} aria-label={t("common.close")} className="grid h-8 w-8 place-items-center rounded-lg text-white/55 outline-none hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-teal-glow">
                <X className="h-4 w-4" />
              </button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Chart ↔ map: clicking a pass shows it on the map (or fills a side in split compare); marks show what's on the map. */
export function usePassPicking() {
  const { t, i18n } = useTranslation();
  const scene = useAppStore((s) => s.scene);
  const compare = useAppStore((s) => s.compare);
  const pick = (p) => {
    const item = { id: p.id, date: p.date, cloud: p.cloud, baseline: p.baseline, bbox: p.bbox };
    const s = useAppStore.getState();
    if (s.compare) s.setCompareSide(item);
    else s.showPcImage(item);
  };
  const pickHint = compare ? t(`chart.setSide.${compare.target}`) : t("chart.showDay");
  const marks = useMemo(() => {
    if (compare) {
      return [
        compare.left && { date: compare.left.date, color: COMPARE_COLORS.left, label: t("compare.short.left") },
        compare.right && { date: compare.right.date, color: COMPARE_COLORS.right, label: t("compare.short.right") },
      ].filter(Boolean);
    }
    return scene ? [{ date: scene.date, color: COMPARE_COLORS.left, label: t("chart.onMap") }] : [];
  }, [compare, scene, t, i18n.resolvedLanguage]);
  return { pick, pickHint, marks };
}

export function CropTimeline({ point }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.resolvedLanguage;
  const { status, points, total, years, location } = useTimeseriesStore();
  const { pick, pickHint, marks } = usePassPicking();
  const [showNdmi, setShowNdmi] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const rangeStart = useRangeStart(years);
  const summary = useMemo(() => summarize(points), [points, lang]); // eslint-disable-line react-hooks/exhaustive-deps
  const busy = status === "searching" || status === "sampling";
  const metrics = useMemo(() => (busy ? [] : seasonMetrics(points)), [points, busy, lang]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!point && status === "idle") {
    return (
      <div className="grid place-items-center rounded-2xl border border-dashed border-white/10 px-6 py-10 text-center">
        <motion.div animate={{ y: [0, -4, 0] }} transition={{ repeat: Infinity, duration: 2.4 }}>
          <MousePointerClick className="mb-3 h-8 w-8 text-leaf-300" />
        </motion.div>
        <p className="text-sm font-medium text-white">{t("inspect.clickField")}</p>
        <p className="mt-1 text-xs text-white/50">{t("inspect.clickFieldHint")}</p>
      </div>
    );
  }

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
        />
      ) : (
        <ChartSkeleton height={height} />
      )}
    </Suspense>
  );

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <Segmented
          options={RANGES}
          value={years}
          onChange={(y) => location && loadTimeseries(location, y)}
        />
        <div className="flex items-center gap-1">
          <button
            onClick={() => setShowNdmi((v) => !v)}
            aria-pressed={showNdmi}
            className={`rounded-lg px-2 py-1 text-[11px] font-medium outline-none ring-1 transition focus-visible:ring-2 focus-visible:ring-teal-glow ${
              showNdmi ? "bg-sky-400/15 text-sky-300 ring-sky-400/40" : "text-white/55 ring-white/10 hover:text-white"
            }`}
          >
            + NDMI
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
        <div className="mt-2 flex items-center justify-between text-[10px] text-white/40">
          <span className="flex items-center gap-3">
            <span className="flex items-center gap-1"><span className="h-0.5 w-3 rounded bg-leaf-300" /> NDVI</span>
            {showNdmi && <span className="flex items-center gap-1"><span className="h-0.5 w-3 rounded bg-sky-400" /> NDMI</span>}
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full border border-slate-400" /> {t("chart.legendCloud")}</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full border border-sun-400" /> {t("chart.legendPeak")}</span>
          </span>
          {points.length > 0 && <span className="tabular-nums">{t("chart.passes", { count: points.length })}</span>}
        </div>
      </div>

      <MapDateBar hasPoints={points.length > 0} />

      {/* progress */}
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
              {status === "searching" ? t("inspect.searching") : t("inspect.reading", { n: points.length, total })}
            </div>
            {status === "sampling" && total > 0 && (
              <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/10">
                <motion.div className="h-full rounded-full bg-gradient-to-r from-leaf-300 to-teal-glow" animate={{ width: `${(points.length / total) * 100}%` }} />
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {status === "error" && (
        <button
          onClick={() => location && loadTimeseries(location, years)}
          className="flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs text-red-200 ring-1 ring-red-400/30 hover:bg-red-500/10"
        >
          <RefreshCw className="h-3.5 w-3.5" /> {t("inspect.loadFailed")}
        </button>
      )}
      {status === "empty" && <p className="text-xs text-white/55">{t("inspect.empty")}</p>}

      {/* plain-language reading */}
      <SummaryBlock summary={summary} />

      <SeasonScorecard metrics={metrics} />

      {location && (
        <p className="font-mono text-[10px] text-white/35">
          {formatLatLon(location.lat, location.lon)} · {t("inspect.source")}
        </p>
      )}

      <ExpandedChart open={expanded} onClose={() => setExpanded(false)} title={t("inspect.chartTitle")}>
        {chart(420)}
        {summary && <p className="mt-4 text-sm text-white/70">{summary.sentences.join(" ")}</p>}
      </ExpandedChart>
    </div>
  );
}

const btn =
  "flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-medium outline-none ring-1 transition focus-visible:ring-2 focus-visible:ring-teal-glow";

function SideChip({ side, item, active, onClick }) {
  const { t } = useTranslation();
  const color = COMPARE_COLORS[side];
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className="flex min-w-0 flex-1 items-center gap-2 rounded-xl px-2.5 py-2 text-left outline-none transition focus-visible:ring-2 focus-visible:ring-teal-glow"
      style={{ background: active ? `${color}1f` : "rgba(255,255,255,0.04)", boxShadow: `inset 0 0 0 1px ${active ? color : "rgba(255,255,255,0.08)"}` }}
    >
      <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: color }} />
      <span className="min-w-0">
        <span className="block text-[9px] font-semibold uppercase tracking-[0.12em] text-white/45">{t(`compare.side.${side}`)}</span>
        <span className={cn("block truncate text-xs", item ? "font-semibold text-white" : "text-white/45")}>
          {item ? formatDate(item.date) : t("compare.pickDate")}
        </span>
      </span>
    </button>
  );
}

/** What's on the map: the picked date with Compare / Reset, or the split-compare controls. */
export function MapDateBar({ hasPoints }) {
  const { t } = useTranslation();
  const scene = useAppStore((s) => s.scene);
  const compare = useAppStore((s) => s.compare);
  const { startCompare, clearScene, exitCompare, setCompareTarget, swapCompare } = useAppStore.getState();

  const reset = (
    <button onClick={clearScene} className={cn(btn, "text-white/70 ring-white/10 hover:bg-white/10 hover:text-white")}>
      <RotateCcw className="h-3.5 w-3.5" /> {t("imagery.current")}
    </button>
  );

  if (compare) {
    const both = compare.left && compare.right;
    return (
      <div className="space-y-2.5 rounded-2xl bg-white/[0.03] p-3 ring-1 ring-white/10">
        <div className="flex items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-white">
            <Columns2 className="h-3.5 w-3.5 text-teal-glow" /> {t("compare.title")}
          </p>
          <div className="flex items-center gap-1">
            <button onClick={exitCompare} className={cn(btn, "text-white/70 ring-white/10 hover:bg-white/10 hover:text-white")}>
              <X className="h-3.5 w-3.5" /> {t("compare.exitShort")}
            </button>
            {reset}
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <SideChip side="left" item={compare.left} active={compare.target === "left"} onClick={() => setCompareTarget("left")} />
          <button
            onClick={swapCompare}
            disabled={!both}
            aria-label={t("compare.swap")}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-white/60 outline-none hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-teal-glow disabled:opacity-30"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
          </button>
          <SideChip side="right" item={compare.right} active={compare.target === "right"} onClick={() => setCompareTarget("right")} />
        </div>
        <p className="text-[11px] leading-relaxed text-white/50">
          {both
            ? t("compare.dragHint")
            : t(`compare.nowPick.${compare.target}`)}
        </p>
      </div>
    );
  }

  if (scene) {
    return (
      <div className="flex items-center gap-2 rounded-2xl bg-white/[0.03] py-2 pl-3 pr-2 ring-1 ring-white/10">
        <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: COMPARE_COLORS.left }} />
        <div className="min-w-0 flex-1">
          <p className="text-[9px] font-semibold uppercase tracking-[0.12em] text-white/45">{t("compare.onTheMap")}</p>
          <p className="truncate text-xs font-semibold text-white">
            {formatDate(scene.date)} <span className="font-normal text-white/45">· {t("common.cloudPct", { pct: Math.round(scene.cloud * 100) })}</span>
          </p>
        </div>
        <button onClick={startCompare} className={cn(btn, "text-teal-glow ring-teal-glow/30 hover:bg-teal-glow/10")}>
          <Columns2 className="h-3.5 w-3.5" /> {t("compare.button")}
        </button>
        {reset}
      </div>
    );
  }

  return (
    <div className="flex items-center justify-between gap-2">
      <p className="flex items-center gap-1.5 text-[11px] text-white/45">
        <MousePointerClick className="h-3.5 w-3.5" /> {t("chart.clickHint")}
      </p>
      <button
        onClick={startCompare}
        disabled={!hasPoints}
        className={cn(btn, "shrink-0 text-teal-glow ring-teal-glow/30 hover:bg-teal-glow/10 disabled:opacity-30")}
      >
        <Columns2 className="h-3.5 w-3.5" /> {t("compare.dates")}
      </button>
    </div>
  );
}

/** Plain-language reading: season peaks as chips, sentences, and how many cloudy dates were hidden. */
export function SummaryBlock({ summary }) {
  const { t } = useTranslation();
  if (!summary) return null;
  return (
    <PanelSection title={t("summary.title")} aside={<Sparkles className="h-3.5 w-3.5 text-sun-400" />}>
      <div className="flex flex-wrap gap-1.5">
        {summary.seasons.slice(-4).map((s) => (
          <span
            key={s.label}
            className="rounded-full px-2.5 py-1 text-[11px] font-medium"
            style={{ color: SEASON_COLORS[s.key], background: `${SEASON_COLORS[s.key]}14`, boxShadow: `inset 0 0 0 1px ${SEASON_COLORS[s.key]}55` }}
          >
            {t("summary.chip", { season: s.label, peak: s.peak.toFixed(2) })}
          </span>
        ))}
      </div>
      <ul className="space-y-1.5 text-xs leading-relaxed text-white/70">
        {summary.sentences.map((line) => (
          <li key={line} className="flex gap-2">
            <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-leaf-300" />
            {line}
          </li>
        ))}
      </ul>
      {summary.skipped > 0 && (
        <p className="flex items-center gap-1.5 text-[11px] text-white/40">
          <CloudOff className="h-3 w-3" /> {t("summary.skipped", { count: summary.skipped })}
        </p>
      )}
    </PanelSection>
  );
}
