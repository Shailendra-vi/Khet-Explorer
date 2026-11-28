import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import { CircleHelp, Compass, Eye, EyeOff, Satellite, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDate } from "@/lib/format";
import { LogoMark, Wordmark } from "@/components/ui/Logo";
import { Tooltip } from "@/components/ui/Tooltip";
import { ShareActions } from "./ShareActions";
import { LanguageMenu } from "./LanguageMenu";
import { useAppStore } from "@/store/useAppStore";
import { MIN_IMAGERY_ZOOM } from "@/config/sentinel2";

export function TopBar() {
  const { t } = useTranslation();
  const phase = useAppStore((s) => s.phase);
  const presetId = useAppStore((s) => s.presetId);
  const openWelcome = useAppStore((s) => s.openWelcome);
  const startTour = useAppStore((s) => s.startTour);
  const imageryLoading = useAppStore((s) => s.imageryLoading);
  const imageryVisible = useAppStore((s) => s.imageryVisible);
  const toggleImagery = useAppStore((s) => s.toggleImagery);
  const compare = useAppStore((s) => s.compare);
  const scene = useAppStore((s) => s.scene ?? s.compare?.left);
  const clearScene = useAppStore((s) => s.clearScene);
  const zoomedOut = useAppStore((s) => s.zoom != null && s.zoom < MIN_IMAGERY_ZOOM - 0.01);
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
          <p className="hidden text-[11px] text-white/45 sm:block">{t("app.tagline")}</p>
        </div>
      </div>

      <div
        data-tour="layer-chip"
        className="glass pointer-events-auto hidden h-10 items-center gap-2 rounded-full pl-4 pr-1 text-xs text-white/75 md:flex"
      >
        <span className="relative flex h-2 w-2">
          {imageryLoading && imageryVisible && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-leaf-400 opacity-60" />}
          <span className={cn("relative inline-flex h-2 w-2 rounded-full transition-colors", !imageryVisible ? "bg-white/25" : zoomedOut ? "bg-sun-400" : "bg-leaf-400")} />
        </span>
        <Satellite className={cn("h-3.5 w-3.5 transition-colors", imageryVisible ? "text-teal-glow" : "text-white/35")} />
        <span className={cn("font-medium transition-colors", imageryVisible ? "text-white" : "text-white/45 line-through decoration-white/30")}>Sentinel-2</span>
        <span className="text-white/30">·</span>
        <span className={cn((!imageryVisible || zoomedOut) && "text-white/40")}>
          {!imageryVisible ? t("topbar.basemapOnly") : zoomedOut ? t("topbar.zoomInToLoad") : t(`presets.${presetId}.label`)}
        </span>
        {(scene || compare?.left) && imageryVisible && (
          <>
            <span className="text-white/30">·</span>
            <span className="flex items-center gap-1 rounded-full bg-sun-400/15 py-0.5 pl-2 pr-0.5 font-medium text-sun-400">
              {compare?.left && compare?.right ? `${formatDate(compare.left.date)} ↔ ${formatDate(compare.right.date)}` : formatDate(scene.date)}
              <Tooltip label={t("imagery.backToCurrent")} side="bottom">
                <button
                  onClick={clearScene}
                  aria-label={t("imagery.backToCurrent")}
                  className="grid h-4 w-4 place-items-center rounded-full outline-none hover:bg-sun-400/25 focus-visible:ring-2 focus-visible:ring-teal-glow"
                >
                  <X className="h-3 w-3" />
                </button>
              </Tooltip>
            </span>
          </>
        )}
        <Tooltip label={imageryVisible ? t("topbar.removeImagery") : t("topbar.showImagery")} shortcut="V" side="bottom">
          <button
            onClick={toggleImagery}
            aria-pressed={!imageryVisible}
            aria-label={imageryVisible ? t("topbar.removeImageryAria") : t("topbar.showImageryAria")}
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
        <ShareActions />
        <div className="mx-0.5 h-5 w-px bg-white/10" />
        <LanguageMenu />
        <Tooltip label={t("topbar.tour")} side="bottom">
          <button
            onClick={startTour}
            className="grid h-9 w-9 place-items-center rounded-xl text-white/70 transition hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-teal-glow outline-none"
            aria-label={t("topbar.tourAria")}
          >
            <Compass className="h-[18px] w-[18px]" />
          </button>
        </Tooltip>
        <Tooltip label={t("topbar.about")} side="bottom">
          <button
            onClick={openWelcome}
            className="grid h-9 w-9 place-items-center rounded-xl text-white/70 transition hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-teal-glow outline-none"
            aria-label={t("topbar.aboutAria")}
          >
            <CircleHelp className="h-[18px] w-[18px]" />
          </button>
        </Tooltip>
      </div>
    </motion.header>
  );
}
