import { motion } from "motion/react";
import { CircleHelp, Compass, Eye, EyeOff, Satellite } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDate } from "@/lib/format";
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
  const imageryVisible = useAppStore((s) => s.imageryVisible);
  const toggleImagery = useAppStore((s) => s.toggleImagery);
  const scene = useAppStore((s) => s.scene);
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
        className="glass pointer-events-auto hidden h-10 items-center gap-2 rounded-full pl-4 pr-1 text-xs text-white/75 md:flex"
      >
        <span className="relative flex h-2 w-2">
          {imageryLoading && imageryVisible && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-leaf-400 opacity-60" />}
          <span className={cn("relative inline-flex h-2 w-2 rounded-full transition-colors", imageryVisible ? "bg-leaf-400" : "bg-white/25")} />
        </span>
        <Satellite className={cn("h-3.5 w-3.5 transition-colors", imageryVisible ? "text-teal-glow" : "text-white/35")} />
        <span className={cn("font-medium transition-colors", imageryVisible ? "text-white" : "text-white/45 line-through decoration-white/30")}>Sentinel-2</span>
        <span className="text-white/30">·</span>
        <span className={cn(!imageryVisible && "text-white/40")}>{imageryVisible ? getPreset(presetId).label : "Basemap only"}</span>
        {scene && imageryVisible && (
          <>
            <span className="text-white/30">·</span>
            <span className="rounded-full bg-sun-400/15 px-2 py-0.5 font-medium text-sun-400">{formatDate(scene.date)}</span>
          </>
        )}
        <Tooltip label={imageryVisible ? "Hide imagery (basemap only)" : "Show imagery"} shortcut="V" side="bottom">
          <button
            onClick={toggleImagery}
            aria-pressed={!imageryVisible}
            aria-label={imageryVisible ? "Hide Sentinel-2 imagery" : "Show Sentinel-2 imagery"}
            className={cn(
              "ml-1 grid h-8 w-8 place-items-center rounded-full outline-none transition focus-visible:ring-2 focus-visible:ring-teal-glow",
              imageryVisible ? "text-white/70 hover:bg-white/10 hover:text-white" : "bg-white/10 text-sun-400 hover:bg-white/15",
            )}
          >
            {imageryVisible ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
          </button>
        </Tooltip>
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
