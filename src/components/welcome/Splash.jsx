import { AnimatePresence, motion } from "motion/react";
import { useTranslation } from "react-i18next";
import { LogoMark, Wordmark } from "@/components/ui/Logo";
import { useAppStore } from "@/store/useAppStore";

/** Dark loading screen shown until the map has drawn its first frame. */
export function Splash() {
  const { t } = useTranslation();
  const phase = useAppStore((s) => s.phase);

  return (
    <AnimatePresence>
      {phase === "loading" && (
        <motion.div
          key="splash"
          className="absolute inset-0 z-[60] grid place-items-center bg-ink-950"
          exit={{ opacity: 0, scale: 1.04, filter: "blur(6px)" }}
          transition={{ duration: 0.9, ease: [0.2, 0.8, 0.2, 1] }}
        >
          {/* soft radial glow */}
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_50%_at_50%_45%,rgba(45,212,191,0.12),transparent_70%)]" />
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: [0.2, 0.8, 0.2, 1] }}
            className="relative flex flex-col items-center gap-5"
          >
            <div className="relative">
              <span className="absolute inset-0 rounded-[10px] bg-teal-glow/40 motion-safe:animate-pulse-ring" />
              <LogoMark className="relative h-14 w-14" />
            </div>
            <div className="text-center">
              <Wordmark className="text-2xl" />
              <p className="mt-1.5 text-sm text-white/50">{t("splash.loading")}</p>
            </div>
            <div className="h-1 w-48 overflow-hidden rounded-full bg-white/10">
              <div className="h-full w-full bg-[linear-gradient(90deg,transparent,rgba(110,231,183,0.9),transparent)] bg-[length:200%_100%] motion-safe:animate-shimmer" />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
