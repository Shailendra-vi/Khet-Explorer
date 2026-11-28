import { useMemo, useState } from "react";
import { AnimatePresence, animate, motion, useDragControls, useMotionValue } from "motion/react";
import { ChevronLeft, ChevronRight, GripVertical, List, Loader2, X, ZoomIn } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { useTranslation } from "react-i18next";
import { useMapView } from "@/map/MapContext";
import { flyTo } from "@/map/engine";
import { getSeasonBands, SEASON_COLORS } from "@/config/seasons";
import { formatDate } from "@/lib/format";
import { cn, safeStorage } from "@/lib/utils";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { Tooltip } from "@/components/ui/Tooltip";
import { filterScenes, pickScene, queryScenesAt, stepScene, useScenesStore } from "./scenes";
import { cloudColor } from "./SceneCard";
import { CloudFilter, SeasonChips } from "./SceneFilters";

const POS_KEY = "khet.timelinePos";
const readPos = () => {
  try {
    return JSON.parse(safeStorage(POS_KEY)) ?? { x: 0, y: 0 };
  } catch {
    return { x: 0, y: 0 };
  }
};

function useRange(scenes) {
  return useMemo(() => {
    const to = new Date();
    const from = new Date();
    from.setMonth(from.getMonth() - 14);
    const oldest = scenes.at(-1)?.date;
    if (oldest && oldest < from.getTime()) from.setTime(oldest - 3 * 86_400_000);
    return { from, to, span: to - from };
  }, [scenes]);
}

function Track({ scenes, filter, selected, onHover }) {
  const { t, i18n } = useTranslation();
  const { from, to, span } = useRange(scenes);
  const pos = (ms) => `${((ms - from) / span) * 100}%`;
  const bands = useMemo(() => getSeasonBands(from, to), [from, to, i18n.resolvedLanguage]); // eslint-disable-line react-hooks/exhaustive-deps
  const months = useMemo(() => {
    const out = [];
    const d = new Date(from.getFullYear(), from.getMonth() + 1, 1);
    while (d <= to) {
      out.push(new Date(d));
      d.setMonth(d.getMonth() + 1);
    }
    return out;
  }, [from, to]);
  const items = useMemo(() => filterScenes(scenes, filter), [scenes, filter]);

  return (
    <div className="relative h-[72px] select-none">
      {/* season bands */}
      {bands.map((b) => (
        <div
          key={b.label}
          className="absolute top-0 h-[54px] rounded-md"
          style={{
            left: pos(b.start),
            width: `${((b.end - b.start) / span) * 100}%`,
            background: `linear-gradient(180deg, ${SEASON_COLORS[b.key]}24, ${SEASON_COLORS[b.key]}08)`,
            boxShadow: `inset 0 1px 0 ${SEASON_COLORS[b.key]}55`,
          }}
        >
          <span className="absolute left-1.5 top-1 truncate text-[9px] font-semibold uppercase tracking-wider" style={{ color: `${SEASON_COLORS[b.key]}cc` }}>
            {b.label}
          </span>
        </div>
      ))}

      {/* baseline + month ticks */}
      <div className="absolute inset-x-0 top-[54px] h-px bg-white/15" />
      {months.map((m) => (
        <div key={m.toISOString()} className="absolute top-[54px]" style={{ left: pos(m) }}>
          <div className="h-1.5 w-px bg-white/25" />
          <span className="absolute left-0 top-2 -translate-x-1/2 whitespace-nowrap text-[9px] text-white/40">
            {m.getMonth() === 0 ? m.getFullYear() : formatDate(m, { month: "short" })}
          </span>
        </div>
      ))}

      {/* scene marks */}
      {items.map((s) => {
        const isSel = s.name === selected;
        const h = 8 + (1 - s.cloud) * 28;
        return (
          <button
            key={s.name}
            onClick={() => pickScene(s)}
            onPointerEnter={() => onHover(s)}
            onPointerLeave={() => onHover(null)}
            onFocus={() => onHover(s)}
            onBlur={() => onHover(null)}
            aria-label={`${formatDate(s.date)}, ${t("common.cloudPct", { pct: Math.round(s.cloud * 100) })}`}
            aria-pressed={isSel}
            tabIndex={-1}
            className="group absolute bottom-[18px] flex h-[40px] w-3 -translate-x-1/2 items-end justify-center outline-none"
            style={{ left: pos(s.date) }}
          >
            <motion.span
              layout
              className={cn("block w-[3px] rounded-full transition-[filter,opacity]", isSel ? "w-[5px]" : "group-hover:brightness-150")}
              animate={{ height: isSel ? 40 : h, opacity: s.matches || isSel ? 1 : 0.18 }}
              transition={{ type: "spring", stiffness: 420, damping: 30 }}
              style={{
                background: isSel ? "#fbbf24" : cloudColor(s.cloud),
                boxShadow: isSel ? "0 0 12px 2px rgba(251,191,36,0.55)" : undefined,
              }}
            />
          </button>
        );
      })}
    </div>
  );
}

export function TimelineStrip({ boundsRef }) {
  const { t } = useTranslation();
  const view = useMapView();
  const open = useAppStore((s) => s.timelineOpen);
  const timelineView = useAppStore((s) => s.timelineView);
  const setTimelineView = useAppStore((s) => s.setTimelineView);
  const setTimelineOpen = useAppStore((s) => s.setTimelineOpen);
  const setTool = useAppStore((s) => s.setTool);
  const filter = useAppStore((s) => s.sceneFilter);
  const selected = useAppStore((s) => s.scene);
  const { scenes, status } = useScenesStore();
  const [hover, setHover] = useState(null);
  const desktop = useMediaQuery("(min-width: 768px)");
  const panelOpen = useAppStore((s) => s.activeTool != null);

  const controls = useDragControls();
  const saved = readPos();
  const x = useMotionValue(saved.x);
  const y = useMotionValue(saved.y);
  const savePos = () => safeStorage(POS_KEY, JSON.stringify({ x: x.get(), y: y.get() }));
  const resetPos = () => {
    animate(x, 0, { type: "spring", stiffness: 300, damping: 30 });
    animate(y, 0, { type: "spring", stiffness: 300, damping: 30 }).then(savePos);
  };

  const visible = open && timelineView === "strip";
  const matching = scenes.length ? filterScenes(scenes, filter).filter((s) => s.matches).length : 0;
  const tip = hover ?? null;

  return (
    <AnimatePresence>
      {visible && (
        <motion.section
          key="timeline"
          aria-label={t("strip.aria")}
          drag={desktop}
          dragListener={false}
          dragControls={controls}
          dragMomentum={false}
          dragElastic={0.04}
          dragConstraints={boundsRef}
          onDragEnd={savePos}
          style={desktop ? { x, y } : undefined}
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.96 }}
          transition={{ type: "spring", stiffness: 320, damping: 30 }}
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft") (e.preventDefault(), stepScene(-1));
            if (e.key === "ArrowRight") (e.preventDefault(), stepScene(+1));
          }}
          className={cn(
            "glass absolute z-[25] rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-teal-glow",
            desktop
              ? panelOpen
                ? "bottom-[72px] left-[calc(50%+224px)] w-[min(900px,calc(100vw-540px))] -translate-x-1/2"
                : "bottom-[72px] left-1/2 w-[min(980px,calc(100vw-200px))] -translate-x-1/2"
              : "inset-x-2 bottom-[calc(env(safe-area-inset-bottom,0px)+86px)]",
          )}
        >
          {/* header */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-white/[0.06] px-2 py-2">
            {desktop && (
              <Tooltip label={t("strip.dragHint")} side="top">
                <button
                  onPointerDown={(e) => controls.start(e)}
                  onDoubleClick={resetPos}
                  aria-label={t("strip.move")}
                  className="grid h-7 w-6 cursor-grab touch-none place-items-center rounded-md text-white/35 outline-none hover:bg-white/10 hover:text-white active:cursor-grabbing"
                >
                  <GripVertical className="h-4 w-4" />
                </button>
              </Tooltip>
            )}
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white">{t("strip.title")}</p>
              <p className="text-[10px] text-white/45">
                {status === "loading" && t("strip.searching")}
                {status === "done" && t("strip.matching", { n: matching, total: scenes.length })}
                {status === "zoom" && t("strip.zoomToFind")}
                {status === "error" && t("strip.failed")}
                {status === "idle" && "—"}
              </p>
            </div>
            <div className="ml-auto flex flex-wrap items-center gap-3">
              <SeasonChips compact />
              {desktop && <CloudFilter compact />}
              <div className="flex items-center gap-0.5">
                <button onClick={() => stepScene(-1)} aria-label={t("strip.older")} className="grid h-7 w-7 place-items-center rounded-lg text-white/60 outline-none hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-teal-glow">
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button onClick={() => stepScene(+1)} aria-label={t("strip.newer")} className="grid h-7 w-7 place-items-center rounded-lg text-white/60 outline-none hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-teal-glow">
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
              <Tooltip label={t("strip.asList")} side="top">
                <button
                  onClick={() => {
                    setTimelineView("list");
                    setTool("scenes");
                  }}
                  aria-label={t("strip.toList")}
                  className="grid h-7 w-7 place-items-center rounded-lg text-white/60 outline-none hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-teal-glow"
                >
                  <List className="h-4 w-4" />
                </button>
              </Tooltip>
              <button onClick={() => setTimelineOpen(false)} aria-label={t("strip.close")} className="grid h-7 w-7 place-items-center rounded-lg text-white/50 outline-none hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-teal-glow">
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* body */}
          <div className="relative px-4 pb-1 pt-3">
            {status === "zoom" ? (
              <div className="flex h-[72px] items-center justify-center gap-3 text-xs text-white/60">
                {t("strip.zoomMessage")}
                <button
                  onClick={() => flyTo(view, { zoom: 11 }, { duration: 1200 })}
                  className="flex items-center gap-1.5 rounded-lg bg-leaf-300 px-3 py-1.5 font-semibold text-ink-950 outline-none hover:brightness-110 focus-visible:ring-2 focus-visible:ring-white"
                >
                  <ZoomIn className="h-3.5 w-3.5" /> {t("zoomHint.button")}
                </button>
              </div>
            ) : status === "error" ? (
              <div className="flex h-[72px] items-center justify-center gap-3 text-xs text-white/60">
                {t("strip.error")}
                <button onClick={() => view && queryScenesAt(view.center.clone())} className="rounded-lg px-3 py-1.5 ring-1 ring-white/15 hover:bg-white/10">
                  {t("common.retry")}
                </button>
              </div>
            ) : scenes.length === 0 ? (
              <div className="flex h-[72px] items-center justify-center gap-2 text-xs text-white/50">
                <Loader2 className="h-4 w-4 animate-spin text-teal-glow" /> {t("strip.looking")}
              </div>
            ) : (
              <Track scenes={scenes} filter={filter} selected={selected?.name} onHover={setHover} />
            )}

            {/* hover / selected readout: its own row under the track, so it never covers the header */}
            {scenes.length > 0 && status !== "zoom" && status !== "error" && (
              <div className="flex h-6 items-center text-[11px]">
                <AnimatePresence mode="wait" initial={false}>
                  {tip || selected ? (
                    <motion.div
                      key={(tip ?? selected).name ?? (tip ?? selected).id}
                      initial={{ opacity: 0, y: 3 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.12 }}
                      className="flex items-center gap-2 text-white"
                    >
                      <span className={cn("h-1.5 w-1.5 rounded-full", !tip && "bg-sun-400")} style={tip ? { background: cloudColor(tip.cloud) } : undefined} />
                      <span className="font-medium">{formatDate((tip ?? selected).date)}</span>
                      <span className="text-white/50">{t("common.cloudPct", { pct: Math.round((tip ?? selected).cloud * 100) })}</span>
                      {(tip ?? selected).satellite && <span className="font-mono text-white/40">{(tip ?? selected).satellite}</span>}
                      {!tip && <span className="text-sun-400">· {t("strip.onMap")}</span>}
                    </motion.div>
                  ) : (
                    <motion.p key="hint" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="text-white/35">
                      {t("strip.hint")}
                    </motion.p>
                  )}
                </AnimatePresence>
              </div>
            )}
          </div>
        </motion.section>
      )}
    </AnimatePresence>
  );
}
