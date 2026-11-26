import { motion } from "motion/react";
import { CircleHelp, Compass, Satellite } from "lucide-react";
import { LogoMark, Wordmark } from "@/components/ui/Logo";
import { Tooltip } from "@/components/ui/Tooltip";
import { useAppStore } from "@/store/useAppStore";
import { getPreset } from "@/config/sentinel2";

export function TopBar() {
  const phase = useAppStore((s) => s.phase);
  const presetId = useAppStore((s) => s.presetId);
  const openWelcome = useAppStore((s) => s.openWelcome);
  const startTour = useAppStore((s) => s.startTour);
  const imageryLoading = useAppStore((s) => s.imageryLoading);
  const visible = phase !== "loading";

  return (
    <motion.header
      initial={{ opacity: 0, y: -16 }}
      animate={visible ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.6, delay: 0.4, ease: [0.2, 0.8, 0.2, 1] }}
      className="pointer-events-none absolute inset-x-3 top-3 z-30 flex items-center justify-between gap-3"
    >
      <div className="glass pointer-events-auto flex h-12 items-center gap-3 rounded-2xl pl-2 pr-4">
        <LogoMark className="h-8 w-8" />
        <div className="leading-tight">
          <Wordmark className="text-[15px]" />
          <p className="hidden text-[11px] text-white/45 sm:block">India's farmland, from space</p>
        </div>
      </div>

      <div
        data-tour="layer-chip"
        className="glass pointer-events-auto hidden h-10 items-center gap-2 rounded-full px-4 text-xs text-white/75 md:flex"
      >
        <span className="relative flex h-2 w-2">
          {imageryLoading && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-leaf-400 opacity-60" />}
          <span className="relative inline-flex h-2 w-2 rounded-full bg-leaf-400" />
        </span>
        <Satellite className="h-3.5 w-3.5 text-teal-glow" />
        <span className="font-medium text-white">Sentinel-2</span>
        <span className="text-white/30">·</span>
        <span>{getPreset(presetId).label}</span>
        <span className="text-white/30">·</span>
        <span className="text-white/50">10 m</span>
      </div>

      <div className="glass pointer-events-auto flex h-12 items-center gap-1 rounded-2xl px-1.5">
        <Tooltip label="Quick tour" side="bottom">
          <button
            onClick={startTour}
            className="grid h-9 w-9 place-items-center rounded-xl text-white/70 transition hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-teal-glow outline-none"
            aria-label="Start quick tour"
          >
            <Compass className="h-[18px] w-[18px]" />
          </button>
        </Tooltip>
        <Tooltip label="About Khet Explorer" side="bottom">
          <button
            onClick={openWelcome}
            className="grid h-9 w-9 place-items-center rounded-xl text-white/70 transition hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-teal-glow outline-none"
            aria-label="About"
          >
            <CircleHelp className="h-[18px] w-[18px]" />
          </button>
        </Tooltip>
      </div>
    </motion.header>
  );
}
