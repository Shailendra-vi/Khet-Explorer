import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronsLeftRight, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useMapView } from "@/map/MapContext";
import { getSwipePosition, setSwipePosition } from "@/map/pcImagery";
import { useAppStore } from "@/store/useAppStore";
import { formatDate } from "@/lib/format";

export const COMPARE_COLORS = { left: "#fbbf24", right: "#a78bfa" };

function DatePill({ item, side, style }) {
  const { t } = useTranslation();
  return (
    <div
      style={style}
      className="glass absolute flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-[11px] font-medium text-white"
    >
      <span className="h-2 w-2 rounded-full" style={{ background: COMPARE_COLORS[side] }} />
      {formatDate(item.date)}
      <span className="text-white/45">· {t("common.cloudPct", { pct: Math.round(item.cloud * 100) })}</span>
    </div>
  );
}

/** Draggable split line for comparing two dates (drives the SwipeViewModel in pcImagery.js). */
export function CompareDivider() {
  const { t } = useTranslation();
  const view = useMapView();
  const compare = useAppStore((s) => s.compare);
  const exitCompare = useAppStore((s) => s.exitCompare);
  const active = !!(compare?.left && compare?.right);
  const [pos, setPos] = useState(getSwipePosition);
  const ref = useRef(null);

  // Start in the middle of the visible map (right of the side panel)
  useEffect(() => {
    if (!active || !view?.width) return;
    const left = view.padding?.left ?? 0;
    const p = ((left + (view.width - left) / 2) / view.width) * 100;
    setSwipePosition(p);
    setPos(p);
  }, [active, view]);

  const move = (p) => {
    setSwipePosition(p);
    setPos(getSwipePosition());
  };

  const onPointerDown = (e) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const rect = ref.current.getBoundingClientRect();
    move(((e.clientX - rect.left) / rect.width) * 100);
  };
  const onKeyDown = (e) => {
    const step = e.shiftKey ? 10 : 2;
    if (e.key === "ArrowLeft") move(pos - step);
    else if (e.key === "ArrowRight") move(pos + step);
    else if (e.key === "Home") move(0);
    else if (e.key === "End") move(100);
    else return;
    e.preventDefault();
  };

  return (
    <div ref={ref} className="pointer-events-none absolute inset-0 z-[15]">
      <AnimatePresence>
        {active && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0">
            {/* the line (wide invisible hit area) */}
            <div
              className="pointer-events-auto absolute inset-y-0 w-5 -translate-x-1/2 cursor-ew-resize touch-none"
              style={{ left: `${pos}%` }}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
            >
              <div className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-white/90 shadow-[0_0_12px_rgba(0,0,0,0.6)]" />
              <button
                role="slider"
                aria-label={t("compare.splitPosition")}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(pos)}
                onKeyDown={onKeyDown}
                className="absolute left-1/2 top-1/2 grid h-10 w-10 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white text-ink-950 shadow-panel outline-none ring-4 ring-black/20 transition-transform hover:scale-105 focus-visible:ring-teal-glow"
              >
                <ChevronsLeftRight className="h-5 w-5" />
              </button>
            </div>

            {/* dates on each side of the line */}
            <div className="absolute top-[76px] h-8" style={{ left: `${pos}%` }}>
              <DatePill item={compare.left} side="left" style={{ right: 22 }} />
              <button
                onClick={exitCompare}
                aria-label={t("compare.exit")}
                className="glass pointer-events-auto absolute left-0 -translate-x-1/2 grid h-8 w-8 place-items-center rounded-full text-white/75 outline-none hover:text-white focus-visible:ring-2 focus-visible:ring-teal-glow"
              >
                <X className="h-3.5 w-3.5" />
              </button>
              <DatePill item={compare.right} side="right" style={{ left: 22 }} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
