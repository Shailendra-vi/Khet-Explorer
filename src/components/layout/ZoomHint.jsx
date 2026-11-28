import { AnimatePresence, motion } from "motion/react";
import { ZoomIn } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useMapView } from "@/map/MapContext";
import { flyTo } from "@/map/engine";
import { useAppStore } from "@/store/useAppStore";
import { MIN_IMAGERY_ZOOM } from "@/config/sentinel2";

/** Sentinel-2 isn't requested when zoomed far out; say so, and offer a one-click zoom in. */
export function ZoomHint() {
  const { t } = useTranslation();
  const view = useMapView();
  const show = useAppStore((s) => s.phase === "ready" && s.imageryVisible && s.zoom != null && s.zoom < MIN_IMAGERY_ZOOM - 0.01);
  const welcomeOpen = useAppStore((s) => s.welcomeOpen);

  return (
    <AnimatePresence>
      {show && !welcomeOpen && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.25 }}
          className="pointer-events-none absolute inset-x-0 top-[72px] z-20 flex justify-center px-3"
        >
          <div className="glass pointer-events-auto flex items-center gap-3 rounded-full py-1.5 pl-4 pr-1.5 text-xs text-white/75">
            <span>{t("zoomHint.message")}</span>
            <button
              onClick={() => flyTo(view, { center: view.center, zoom: MIN_IMAGERY_ZOOM + 2 }, { duration: 1200 })}
              className="flex items-center gap-1.5 rounded-full bg-leaf-400/15 px-3 py-1.5 font-medium text-leaf-300 outline-none ring-1 ring-leaf-400/30 transition hover:bg-leaf-400/25 focus-visible:ring-2 focus-visible:ring-teal-glow"
            >
              <ZoomIn className="h-3.5 w-3.5" /> {t("zoomHint.button")}
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
