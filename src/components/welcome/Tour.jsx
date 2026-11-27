import { useEffect, useLayoutEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";

const STEPS = [
  {
    target: "rail",
    title: "Your toolbox",
    body: "Switch imagery, browse real satellite passes by date, colour fields by crop health, draw your farm, measure land, inspect a field over time, or analyse a whole field. Keys 1–7 work too.",
  },
  {
    target: "layer-chip",
    title: "What you're looking at",
    body: "Live Sentinel-2 imagery at 10 m per pixel, loaded once you zoom in to district level. The dot pulses while imagery streams in. The eye button (or V) removes it to show the plain basemap.",
  },
  {
    target: "status",
    title: "Pick a crop season",
    body: "Jump between Kharif, Rabi and Zaid: we show the clearest scene nearest each season's peak growth.",
  },
  {
    target: "controls",
    title: "Get around",
    body: "Zoom, fly back to India, or find your own location. Drag to pan; right-drag to rotate.",
  },
];

function useTargetRect(target) {
  const [rect, setRect] = useState(null);
  useLayoutEffect(() => {
    if (!target) return;
    const measure = () => {
      const el = document.querySelector(`[data-tour="${target}"]`);
      const r = el?.getBoundingClientRect();
      setRect(r && r.width > 0 ? r : null);
    };
    measure();
    window.addEventListener("resize", measure);
    const t = setTimeout(measure, 350); // after entry animations settle
    return () => {
      window.removeEventListener("resize", measure);
      clearTimeout(t);
    };
  }, [target]);
  return rect;
}

export function Tour() {
  const stepIndex = useAppStore((s) => s.tourStep);
  const setTourStep = useAppStore((s) => s.setTourStep);
  // Steps whose targets are hidden (e.g. on mobile) are skipped.
  const steps = STEPS.filter((s) => typeof document === "undefined" || document.querySelector(`[data-tour="${s.target}"]`)?.offsetParent !== null);
  const step = stepIndex != null ? steps[stepIndex] : null;
  const rect = useTargetRect(step?.target);

  useEffect(() => {
    if (stepIndex == null) return;
    const onKey = (e) => {
      if (e.key === "Escape") setTourStep(null);
      if (e.key === "ArrowRight") setTourStep(stepIndex + 1 < steps.length ? stepIndex + 1 : null);
      if (e.key === "ArrowLeft" && stepIndex > 0) setTourStep(stepIndex - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [stepIndex, steps.length, setTourStep]);

  if (!step) return null;

  const pad = 8;
  const hole = rect && { x: rect.left - pad, y: rect.top - pad, w: rect.width + pad * 2, h: rect.height + pad * 2 };

  // Place the card beside the target, clamped to the viewport.
  const cardW = 300;
  let left = 16;
  let top = 96;
  if (hole) {
    const spaceRight = window.innerWidth - (hole.x + hole.w);
    if (spaceRight > cardW + 24) left = hole.x + hole.w + 14;
    else left = Math.max(16, hole.x - cardW - 14);
    top = Math.min(Math.max(16, hole.y), window.innerHeight - 220);
    if (hole.y + hole.h > window.innerHeight - 120) top = Math.max(16, hole.y - 190);
  }
  const last = stepIndex === steps.length - 1;

  return (
    <div className="absolute inset-0 z-[70]" role="dialog" aria-modal="true" aria-label="Quick tour">
      <svg className="absolute inset-0 h-full w-full" onClick={() => setTourStep(null)}>
        <defs>
          <mask id="tour-mask">
            <rect width="100%" height="100%" fill="white" />
            {hole && (
              <motion.rect
                initial={false}
                animate={{ x: hole.x, y: hole.y, width: hole.w, height: hole.h }}
                transition={{ type: "spring", stiffness: 260, damping: 30 }}
                rx="18"
                fill="black"
              />
            )}
          </mask>
        </defs>
        <rect width="100%" height="100%" fill="rgba(4,6,9,0.62)" mask="url(#tour-mask)" />
        {hole && (
          <motion.rect
            initial={false}
            animate={{ x: hole.x, y: hole.y, width: hole.w, height: hole.h }}
            transition={{ type: "spring", stiffness: 260, damping: 30 }}
            rx="18"
            fill="none"
            stroke="#6ee7b7"
            strokeOpacity="0.8"
            strokeWidth="1.5"
          />
        )}
      </svg>

      <AnimatePresence mode="wait">
        <motion.div
          key={stepIndex}
          initial={{ opacity: 0, y: 8, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.22 }}
          style={{ left, top, width: cardW }}
          className="glass absolute rounded-2xl p-4"
        >
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-leaf-300">
            Step {stepIndex + 1} of {steps.length}
          </p>
          <h3 className="mt-1 text-[15px] font-semibold text-white">{step.title}</h3>
          <p className="mt-1.5 text-[13px] leading-relaxed text-white/65">{step.body}</p>
          <div className="mt-4 flex items-center justify-between">
            <button onClick={() => setTourStep(null)} className="text-xs text-white/45 outline-none hover:text-white focus-visible:text-white">
              Skip tour
            </button>
            <div className="flex gap-1.5">
              {stepIndex > 0 && (
                <button
                  onClick={() => setTourStep(stepIndex - 1)}
                  aria-label="Previous"
                  className="grid h-8 w-8 place-items-center rounded-lg text-white/70 ring-1 ring-white/15 outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-teal-glow"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
              )}
              <button
                onClick={() => setTourStep(last ? null : stepIndex + 1)}
                className="flex h-8 items-center gap-1.5 rounded-lg bg-leaf-300 px-3 text-xs font-semibold text-ink-950 outline-none hover:brightness-110 focus-visible:ring-2 focus-visible:ring-white"
              >
                {last ? "Let's go" : "Next"} {!last && <ArrowRight className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
