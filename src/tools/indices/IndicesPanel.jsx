import { motion } from "motion/react";
import { Droplets, Leaf, Lightbulb, RotateCcw } from "lucide-react";
import { INDEX_PRESETS } from "@/config/sentinel2";
import { useAppStore } from "@/store/useAppStore";
import { Hint, PanelSection } from "@/components/ui/PanelSection";
import { cn } from "@/lib/utils";

const ICONS = { ndvi: Leaf, ndmi: Droplets };

export function IndexLegend({ legend }) {
  return (
    <div>
      <div className="h-2.5 w-full rounded-full ring-1 ring-white/10" style={{ backgroundImage: legend.gradient }} />
      <div className="mt-1.5 flex justify-between text-[10px] text-white/50">
        <span>{legend.min}</span>
        <span>{legend.max}</span>
      </div>
    </div>
  );
}

export function IndicesPanel() {
  const presetId = useAppStore((s) => s.presetId);
  const setPreset = useAppStore((s) => s.setPreset);
  const isIndex = INDEX_PRESETS.some((p) => p.id === presetId);

  return (
    <div className="space-y-6">
      <PanelSection title="Choose an index">
        <div className="grid gap-2.5">
          {INDEX_PRESETS.map((p) => {
            const Icon = ICONS[p.id] ?? Leaf;
            const active = p.id === presetId;
            return (
              <motion.button
                key={p.id}
                layout
                onClick={() => setPreset(p.id)}
                aria-pressed={active}
                className={cn(
                  "rounded-2xl p-4 text-left outline-none ring-1 transition-colors focus-visible:ring-2 focus-visible:ring-teal-glow",
                  active ? "bg-leaf-300/[0.08] ring-leaf-300/50" : "ring-white/[0.08] hover:bg-white/[0.04]",
                )}
              >
                <div className="flex items-center gap-3">
                  <span className={cn("grid h-9 w-9 place-items-center rounded-xl", active ? "bg-leaf-300 text-ink-950" : "bg-white/[0.06] text-leaf-300")}>
                    <Icon className="h-[18px] w-[18px]" />
                  </span>
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-white">
                      {p.label} <span className="font-normal text-white/50">· {p.long}</span>
                    </p>
                    <p className="font-mono text-[11px] text-white/45">{p.formula}</p>
                  </div>
                </div>
                <p className="mt-3 text-xs leading-relaxed text-white/60">{p.blurb}</p>
                <div className="mt-3">
                  <IndexLegend legend={p.legend} />
                </div>
              </motion.button>
            );
          })}
        </div>
      </PanelSection>

      {isIndex && (
        <button
          onClick={() => setPreset("natural")}
          className="flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-medium text-white/70 ring-1 ring-white/10 outline-none transition hover:bg-white/[0.05] hover:text-white focus-visible:ring-2 focus-visible:ring-teal-glow"
        >
          <RotateCcw className="h-3.5 w-3.5" /> Back to natural colour
        </button>
      )}

      <Hint icon={Lightbulb}>
        Compare the same field across seasons: pick an index, then switch between Rabi and Kharif in the status bar. Green-up
        and harvest show clearly.
      </Hint>
    </div>
  );
}
