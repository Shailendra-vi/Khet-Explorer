import { motion } from "motion/react";
import { Check, CloudSun, Info } from "lucide-react";
import { useTranslation } from "react-i18next";
import { IMAGERY_PRESETS } from "@/config/sentinel2";
import { getAvailableSeasons, LATEST } from "@/config/seasons";
import { useAppStore } from "@/store/useAppStore";
import { Slider } from "@/components/ui/Slider";
import { Hint, PanelSection } from "@/components/ui/PanelSection";
import { cn } from "@/lib/utils";

export function PresetCard({ preset, active, onClick }) {
  return (
    <motion.button
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.97 }}
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "group relative overflow-hidden rounded-xl text-left outline-none ring-1 transition-shadow focus-visible:ring-2 focus-visible:ring-teal-glow",
        active ? "ring-leaf-300/70 shadow-glow" : "ring-white/10 hover:ring-white/25",
      )}
    >
      <div className="h-16 w-full transition-transform duration-500 group-hover:scale-105" style={{ backgroundImage: preset.swatch }} />
      <div className="bg-ink-850/95 px-3 py-2">
        <p className="text-[13px] font-medium text-white">{preset.label}</p>
        <p className="font-mono text-[10px] text-white/45">{preset.bands}</p>
      </div>
      {active && (
        <motion.span
          layoutId="preset-check"
          className="absolute right-2 top-2 grid h-5 w-5 place-items-center rounded-full bg-leaf-300 text-ink-950"
          transition={{ type: "spring", stiffness: 500, damping: 34 }}
        >
          <Check className="h-3 w-3" strokeWidth={3} />
        </motion.span>
      )}
    </motion.button>
  );
}

export function ImageryPanel() {
  const { t } = useTranslation();
  const presetId = useAppStore((s) => s.presetId);
  const setPreset = useAppStore((s) => s.setPreset);
  const opacity = useAppStore((s) => s.opacity);
  const setOpacity = useAppStore((s) => s.setOpacity);
  const imageryVisible = useAppStore((s) => s.imageryVisible);
  const toggleImagery = useAppStore((s) => s.toggleImagery);
  const seasonId = useAppStore((s) => s.seasonId);
  const setSeason = useAppStore((s) => s.setSeason);
  const active = IMAGERY_PRESETS.find((p) => p.id === presetId);
  const seasons = [LATEST, ...getAvailableSeasons()];

  return (
    <div className="space-y-7">
      <PanelSection title={t("imageryPanel.bands")}>
        <div className="grid grid-cols-2 gap-2.5">
          {IMAGERY_PRESETS.map((p) => (
            <PresetCard key={p.id} preset={p} active={p.id === presetId} onClick={() => setPreset(p.id)} />
          ))}
        </div>
        {active && <p className="text-xs leading-relaxed text-white/55">{active.blurb}</p>}
      </PanelSection>

      <PanelSection title={t("imageryPanel.season")} aside={<CloudSun className="h-3.5 w-3.5 text-sun-400" />}>
        <div className="grid gap-1.5">
          {seasons.map((s) => {
            const selected = s.id === seasonId;
            return (
              <button
                key={s.id}
                onClick={() => setSeason(s.id)}
                aria-pressed={selected}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-left outline-none ring-1 transition focus-visible:ring-2 focus-visible:ring-teal-glow",
                  selected ? "bg-leaf-300/10 ring-leaf-300/40" : "ring-white/[0.07] hover:bg-white/[0.05]",
                )}
              >
                <span className={cn("h-2 w-2 shrink-0 rounded-full", selected ? "bg-leaf-300" : "bg-white/20")} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2 text-[13px] font-medium text-white">
                    {s.label}
                    {s.ongoing && <span className="rounded-full bg-leaf-400/15 px-1.5 text-[9px] font-semibold uppercase text-leaf-300">{t("seasons.ongoing")}</span>}
                  </span>
                  <span className="block truncate text-[11px] text-white/45">{s.hint}</span>
                </span>
              </button>
            );
          })}
        </div>
      </PanelSection>

      <PanelSection title={t("imageryPanel.display")}>
        <button
          role="switch"
          aria-checked={imageryVisible}
          onClick={toggleImagery}
          className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left outline-none ring-1 ring-white/[0.08] transition hover:bg-white/[0.04] focus-visible:ring-2 focus-visible:ring-teal-glow"
        >
          <span>
            <span className="block text-[13px] font-medium text-white">{t("imageryPanel.showImagery")}</span>
            <span className="block text-[11px] text-white/45">{t("imageryPanel.showImageryHint")}</span>
          </span>
          <span className={cn("relative h-6 w-11 rounded-full transition-colors", imageryVisible ? "bg-leaf-400" : "bg-white/15")}>
            <motion.span
              className="absolute top-1 h-4 w-4 rounded-full bg-white shadow"
              animate={{ left: imageryVisible ? 24 : 4 }}
              transition={{ type: "spring", stiffness: 500, damping: 32 }}
            />
          </span>
        </button>
        <Slider label={t("imageryPanel.opacity")} value={opacity} onChange={setOpacity} format={(v) => `${Math.round(v * 100)}%`} />
      </PanelSection>

      <Hint icon={Info}>
        {t("imageryPanel.hint")}
      </Hint>
    </div>
  );
}
