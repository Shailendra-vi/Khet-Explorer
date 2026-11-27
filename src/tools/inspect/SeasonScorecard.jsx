import { ArrowDownRight, ArrowUpRight, Minus, Sprout, Wheat } from "lucide-react";
import { PanelSection } from "@/components/ui/PanelSection";
import { SEASON_COLORS } from "@/config/seasons";
import { cn } from "@/lib/utils";

const short = (ms) => new Date(ms).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

function Delta({ prev }) {
  const d = prev.dPeak;
  const Icon = Math.abs(d) < 0.03 ? Minus : d > 0 ? ArrowUpRight : ArrowDownRight;
  const tone = Math.abs(d) < 0.03 ? "text-white/55" : d > 0 ? "text-leaf-300" : "text-sun-400";
  const timing = Math.abs(prev.dDays) < 6 ? "same timing" : `${Math.abs(prev.dDays)} days ${prev.dDays > 0 ? "later" : "earlier"}`;
  return (
    <p className="flex items-center gap-1 text-[11px] text-white/55">
      <Icon className={cn("h-3.5 w-3.5", tone)} />
      <span className={cn("font-mono font-semibold", tone)}>
        {d >= 0 ? "+" : "−"}
        {Math.abs(d).toFixed(2)}
      </span>
      vs {prev.label} · peak {timing}
    </p>
  );
}

function SeasonCard({ m }) {
  const color = SEASON_COLORS[m.key];
  return (
    <div className="space-y-1.5 rounded-xl px-3 py-2.5" style={{ background: `${color}0d`, boxShadow: `inset 0 0 0 1px ${color}33` }}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold" style={{ color }}>
          {m.label}
        </span>
        <span className="text-[10px] text-white/40">{m.ongoing ? "in progress" : m.partial ? "partly before range" : `${m.n} clear passes`}</span>
      </div>

      {m.crop ? (
        <>
          <p className="flex items-baseline gap-2 text-white">
            <span className="text-[10px] uppercase tracking-[0.12em] text-white/45">Peak</span>
            <span className="font-mono text-[15px] font-semibold tabular-nums">{m.peak.toFixed(2)}</span>
            <span className="text-[11px] text-white/55">on {short(m.peakDate)}</span>
          </p>
          <p className="flex flex-wrap items-center gap-x-1.5 text-[11px] text-white/65">
            <Sprout className="h-3.5 w-3.5 text-leaf-300" />
            {m.greenUp ? short(m.greenUp) : "before data"}
            <span className="text-white/30">→</span>
            <Wheat className="h-3.5 w-3.5 text-sun-400" />
            {m.harvest ? short(m.harvest) : m.ongoing ? "still green" : "—"}
            {m.greenDays != null && <span className="text-white/45">· {m.greenDays} days green</span>}
          </p>
          {m.prev && <Delta prev={m.prev} />}
        </>
      ) : (
        <p className="text-[11px] text-white/50">
          {m.carryover ? "Only the tail of the previous crop" : `No clear crop (peak NDVI ${m.peak.toFixed(2)})`}
        </p>
      )}
    </div>
  );
}

/** Season-by-season scorecard: newest first, last 4 seasons. */
export function SeasonScorecard({ metrics }) {
  if (!metrics?.length) return null;
  return (
    <PanelSection title="Season scorecard">
      <div className="space-y-2">
        {[...metrics]
          .reverse()
          .slice(0, 4)
          .map((m) => (
            <SeasonCard key={m.label} m={m} />
          ))}
      </div>
      <p className="text-[10px] leading-relaxed text-white/35">
        Green-up and harvest are when NDVI crosses 0.35 on the way up and down. Peak change compares the same season a year earlier.
      </p>
    </PanelSection>
  );
}
