import { AnimatePresence, motion } from "motion/react";
import { MapPin, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useAppStore } from "@/store/useAppStore";
import { REGIONS } from "@/config/regions";

/** Small caption card describing the quick-start region the user flew to. */
export function RegionCard() {
  const { t } = useTranslation();
  const regionId = useAppStore((s) => s.regionId);
  const setRegion = useAppStore((s) => s.setRegion);
  const presetId = useAppStore((s) => s.presetId);
  const activeTool = useAppStore((s) => s.activeTool);
  const timelineOpen = useAppStore((s) => s.timelineOpen);
  const region = REGIONS.find((r) => r.id === regionId);

  return (
    <AnimatePresence>
      {region && !activeTool && !timelineOpen && (
        <motion.div
          key={region.id}
          initial={{ opacity: 0, y: 20, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1, transition: { delay: 1.4, type: "spring", stiffness: 300, damping: 28 } }}
          exit={{ opacity: 0, y: 12, transition: { duration: 0.2 } }}
          className="glass absolute bottom-[108px] left-1/2 z-20 w-[min(440px,calc(100vw-24px))] -translate-x-1/2 rounded-2xl p-4 md:bottom-16"
        >
          <button
            onClick={() => setRegion(null)}
            aria-label={t("common.dismiss")}
            className="absolute right-3 top-3 grid h-7 w-7 place-items-center rounded-lg text-white/45 outline-none transition hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-teal-glow"
          >
            <X className="h-3.5 w-3.5" />
          </button>
          <div className="flex items-start gap-3 pr-6">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/[0.06] text-xl">{region.emoji}</span>
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-[11px] text-white/50">
                <MapPin className="h-3 w-3" /> {region.state}
              </p>
              <h3 className="text-sm font-semibold text-white">{region.name}</h3>
              <p className="mt-1 text-xs leading-relaxed text-white/60">{region.note}</p>
              <p className="mt-2 text-[11px] text-leaf-300">{t("regionCard.showing", { preset: t(`presets.${presetId}.label`) })}</p>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
