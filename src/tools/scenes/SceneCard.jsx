import { useState } from "react";
import { motion } from "motion/react";
import { Check, Cloud, Copy, Grid3x3, Satellite, Undo2 } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { useTranslation } from "react-i18next";
import { intlLocale } from "@/i18n";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

export const cloudColor = (c) => (c <= 0.1 ? "#6ee7b7" : c <= 0.3 ? "#2dd4bf" : c <= 0.6 ? "#94a3b8" : "#64748b");

/** "today", "3 days ago", "2 months ago" in the current language. */
export function daysAgo(ms) {
  const d = Math.max(0, Math.round((Date.now() - ms) / 86_400_000));
  const rtf = new Intl.RelativeTimeFormat(intlLocale(), { numeric: "auto" });
  return d < 60 ? rtf.format(-d, "day") : rtf.format(-Math.round(d / 30), "month");
}

export function SatBadge({ satellite, className }) {
  return (
    <span className={cn("rounded-md bg-white/[0.07] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white/70 ring-1 ring-white/10", className)}>
      {satellite}
    </span>
  );
}

/** Details of the locked scene + a way back to the automatic mosaic. */
export function SceneCard() {
  const { t } = useTranslation();
  const scene = useAppStore((s) => s.scene);
  const clearScene = useAppStore((s) => s.clearScene);
  const [copied, setCopied] = useState(false);

  if (!scene) {
    return (
      <div className="flex items-center gap-3 rounded-2xl bg-white/[0.04] p-3.5 ring-1 ring-white/[0.06]">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-leaf-300/10 text-leaf-300">
          <Satellite className="h-[18px] w-[18px]" />
        </span>
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-white">{t("sceneCard.mosaic")}</p>
          <p className="text-[11px] text-white/50">{t("sceneCard.mosaicHint")}</p>
        </div>
      </div>
    );
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(scene.name);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked */
    }
  };

  return (
    <motion.div
      key={scene.name}
      initial={{ opacity: 0, y: 6, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: "spring", stiffness: 380, damping: 30 }}
      className="relative overflow-hidden rounded-2xl p-4 ring-1 ring-leaf-300/30"
      style={{ background: "linear-gradient(135deg, rgba(110,231,183,0.12), rgba(34,211,238,0.04) 60%, transparent)" }}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-leaf-300">{t("sceneCard.onePass")}</p>
          <p className="mt-0.5 text-xl font-semibold tracking-tight text-white">{formatDate(scene.date)}</p>
          <p className="text-xs text-white/50">
            {formatDate(scene.date, { weekday: "long" })} · {daysAgo(scene.date)}
          </p>
        </div>
        <SatBadge satellite={scene.satellite} className="mt-1" />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
        <div className="flex items-center gap-2 rounded-xl bg-ink-950/40 px-3 py-2">
          <Cloud className="h-3.5 w-3.5" style={{ color: cloudColor(scene.cloud) }} />
          <span className="text-white/80">{t("common.cloudPct", { pct: Math.round(scene.cloud * 100) })}</span>
        </div>
        <div className="flex items-center gap-2 rounded-xl bg-ink-950/40 px-3 py-2">
          <Grid3x3 className="h-3.5 w-3.5 text-white/50" />
          <span className="font-mono text-white/80">{t("sceneCard.tile", { tile: scene.tile })}</span>
        </div>
      </div>

      <button
        onClick={copy}
        className="mt-2 flex w-full items-center gap-2 rounded-xl px-3 py-1.5 text-left font-mono text-[10px] text-white/45 outline-none transition hover:bg-white/[0.05] hover:text-white/70 focus-visible:ring-2 focus-visible:ring-teal-glow"
        title={t("sceneCard.copyId")}
      >
        <span className="min-w-0 flex-1 truncate">{scene.name}</span>
        {copied ? <Check className="h-3 w-3 text-leaf-300" /> : <Copy className="h-3 w-3" />}
      </button>

      <button
        onClick={clearScene}
        className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl py-2 text-xs font-medium text-white/75 ring-1 ring-white/15 outline-none transition hover:bg-white/[0.07] hover:text-white focus-visible:ring-2 focus-visible:ring-teal-glow"
      >
        <Undo2 className="h-3.5 w-3.5" /> {t("sceneCard.backToMosaic")}
      </button>
    </motion.div>
  );
}
