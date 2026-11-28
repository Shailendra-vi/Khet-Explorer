import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CalendarRange, Check, ChevronUp, MousePointer2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useAppStore } from "@/store/useAppStore";
import { formatDate, formatLatLon } from "@/lib/format";
import { getAvailableSeasons, LATEST } from "@/config/seasons";
import { cn } from "@/lib/utils";

/** Approximate ground resolution of one screen pixel at the current zoom (Web Mercator, ~20°N). */
const metersPerPixel = (zoom, lat = 20) => (156543.03 * Math.cos((lat * Math.PI) / 180)) / Math.pow(2, zoom);

function Coordinates() {
  const { t } = useTranslation();
  const cursor = useAppStore((s) => s.cursor);
  const zoom = useAppStore((s) => s.zoom);
  const mpp = zoom != null ? metersPerPixel(zoom, cursor?.lat ?? 20) : null;
  return (
    <div className="flex items-center gap-3 font-mono text-[11px] tabular-nums text-white/70">
      <MousePointer2 className="h-3 w-3 text-white/40" />
      <span className="min-w-[170px]">{cursor ? formatLatLon(cursor.lat, cursor.lon) : t("status.moveOverMap")}</span>
      <span className="text-white/25">|</span>
      <span className="min-w-[64px]">{mpp == null ? "—" : mpp >= 1000 ? `${(mpp / 1000).toFixed(1)} km/px` : `${mpp.toFixed(mpp < 10 ? 1 : 0)} m/px`}</span>
    </div>
  );
}

export function SeasonPicker({ placement = "up", className }) {
  const { t } = useTranslation();
  const seasonId = useAppStore((s) => s.seasonId);
  const setSeason = useAppStore((s) => s.setSeason);
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const scene = useAppStore((s) => s.scene);
  const seasons = [LATEST, ...getAvailableSeasons()];
  const found = seasons.find((s) => s.id === seasonId) ?? LATEST;
  // A locked scene overrides the season mosaic; picking a season unlocks it.
  const current = scene ? { ...found, id: "__scene", label: t("status.pass", { date: formatDate(scene.date) }) } : found;

  useEffect(() => {
    if (!open) return;
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
    window.addEventListener("pointerdown", close);
    return () => window.removeEventListener("pointerdown", close);
  }, [open]);

  return (
    <div ref={ref} className={cn("relative", className)}>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex items-center gap-2 rounded-full px-2.5 py-1 text-[11px] font-medium text-white outline-none transition hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-teal-glow"
      >
        <CalendarRange className="h-3.5 w-3.5 text-sun-400" />
        {current.label}
        <ChevronUp className={cn("h-3 w-3 text-white/50 transition-transform", open ? "rotate-0" : "rotate-180", placement === "down" && "rotate-180")} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.ul
            role="listbox"
            initial={{ opacity: 0, y: placement === "up" ? 8 : -8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: placement === "up" ? 8 : -8, scale: 0.97 }}
            transition={{ duration: 0.16 }}
            className={cn(
              "glass absolute right-0 z-50 w-72 overflow-hidden rounded-xl p-1.5",
              placement === "up" ? "bottom-full mb-2" : "top-full mt-2",
            )}
          >
            {seasons.map((s) => (
              <li key={s.id}>
                <button
                  role="option"
                  aria-selected={s.id === seasonId}
                  onClick={() => {
                    setSeason(s.id);
                    setOpen(false);
                  }}
                  className="flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left outline-none transition hover:bg-white/[0.07] focus-visible:bg-white/[0.07]"
                >
                  <Check className={cn("mt-0.5 h-3.5 w-3.5 shrink-0 text-leaf-400", s.id !== seasonId && "invisible")} />
                  <span className="min-w-0">
                    <span className="flex items-center gap-2 text-xs font-medium text-white">
                      {s.label}
                      {s.ongoing && <span className="rounded-full bg-leaf-400/15 px-1.5 text-[9px] font-semibold uppercase text-leaf-300">{t("seasons.ongoing")}</span>}
                    </span>
                    <span className="block text-[11px] text-white/45">{s.hint}</span>
                  </span>
                </button>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}

export function StatusBar() {
  const phase = useAppStore((s) => s.phase);
  return (
    <motion.div
      data-tour="status"
      initial={{ opacity: 0, y: 16 }}
      animate={phase !== "loading" ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.6, delay: 0.75, ease: [0.2, 0.8, 0.2, 1] }}
      className="glass-soft absolute bottom-7 right-3 z-20 hidden items-center gap-3 rounded-full py-1 pl-4 pr-1 md:flex"
    >
      <Coordinates />
      <span className="h-4 w-px bg-white/15" />
      <SeasonPicker />
    </motion.div>
  );
}
