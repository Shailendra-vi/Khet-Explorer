import { Cloud } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { SEASON_COLORS } from "@/config/seasons";
import { cn } from "@/lib/utils";

const SEASONS = [
  { value: "all", label: "All" },
  { value: "rabi", label: "Rabi" },
  { value: "zaid", label: "Zaid" },
  { value: "kharif", label: "Kharif" },
];

export function SeasonChips({ compact }) {
  const season = useAppStore((s) => s.sceneFilter.season);
  const setSceneFilter = useAppStore((s) => s.setSceneFilter);
  return (
    <div className="flex gap-1" role="radiogroup" aria-label="Season filter">
      {SEASONS.map((s) => {
        const active = season === s.value;
        return (
          <button
            key={s.value}
            role="radio"
            aria-checked={active}
            onClick={() => setSceneFilter({ season: s.value })}
            className={cn(
              "flex items-center gap-1.5 rounded-full font-medium outline-none ring-1 transition focus-visible:ring-2 focus-visible:ring-teal-glow",
              compact ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-[11px]",
              active ? "bg-white text-ink-950 ring-white" : "text-white/65 ring-white/10 hover:text-white hover:ring-white/25",
            )}
          >
            {s.value !== "all" && <span className="h-1.5 w-1.5 rounded-full" style={{ background: SEASON_COLORS[s.value] }} />}
            {s.label}
          </button>
        );
      })}
    </div>
  );
}

export function CloudFilter({ compact }) {
  const maxCloud = useAppStore((s) => s.sceneFilter.maxCloud);
  const setSceneFilter = useAppStore((s) => s.setSceneFilter);
  const pct = Math.round(maxCloud * 100);
  return (
    <label className={cn("flex items-center gap-2", compact ? "text-[10px]" : "text-[11px]")} title="Maximum cloud cover">
      <Cloud className="h-3.5 w-3.5 shrink-0 text-sky-glow" />
      <input
        type="range"
        className={cn("range", compact ? "w-20" : "w-full")}
        min={0}
        max={100}
        step={5}
        value={pct}
        style={{ "--fill": `${pct}%` }}
        onChange={(e) => setSceneFilter({ maxCloud: Number(e.target.value) / 100 })}
        aria-label="Maximum cloud cover"
      />
      <span className="w-9 shrink-0 text-right font-mono tabular-nums text-white/75">≤{pct}%</span>
    </label>
  );
}
