import { ArrowDownRight, ArrowUpRight, Minus, Sprout, Wheat } from "lucide-react";
import { useTranslation } from "react-i18next";
import { formatDate } from "@/lib/format";
import { PanelSection } from "@/components/ui/PanelSection";
import { SEASON_COLORS } from "@/config/seasons";
import { cn } from "@/lib/utils";

const short = (ms) => formatDate(ms, { day: "numeric", month: "short" });

function Delta({ prev }) {
  const { t } = useTranslation();
  const d = prev.dPeak;
  const Icon = Math.abs(d) < 0.03 ? Minus : d > 0 ? ArrowUpRight : ArrowDownRight;
  const tone = Math.abs(d) < 0.03 ? "text-white/55" : d > 0 ? "text-leaf-300" : "text-sun-400";
  const timing = Math.abs(prev.dDays) < 6 ? t("scorecard.sameTiming") : t(prev.dDays > 0 ? "scorecard.daysLater" : "scorecard.daysEarlier", { count: Math.abs(prev.dDays) });
  return (
    <p className="flex items-center gap-1 text-[11px] text-white/55">
      <Icon className={cn("h-3.5 w-3.5", tone)} />
      <span className={cn("font-mono font-semibold", tone)}>
        {d >= 0 ? "+" : "−"}
        {Math.abs(d).toFixed(2)}
      </span>
      {t("scorecard.vs", { season: prev.label, timing })}
    </p>
  );
}

function SeasonCard({ m }) {
  const { t } = useTranslation();
  const color = SEASON_COLORS[m.key];
  return (
    <div className="space-y-1.5 rounded-xl px-3 py-2.5" style={{ background: `${color}0d`, boxShadow: `inset 0 0 0 1px ${color}33` }}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold" style={{ color }}>
          {m.label}
        </span>
        <span className="text-[10px] text-white/40">{m.ongoing ? t("scorecard.inProgress") : m.partial ? t("scorecard.partial") : t("scorecard.clearPasses", { count: m.n })}</span>
      </div>

      {m.crop ? (
        <>
          <p className="flex items-baseline gap-2 text-white">
            <span className="text-[10px] uppercase tracking-[0.12em] text-white/45">{t("scorecard.peak")}</span>
            <span className="font-mono text-[15px] font-semibold tabular-nums">{m.peak.toFixed(2)}</span>
            <span className="text-[11px] text-white/55">{t("scorecard.on", { date: short(m.peakDate) })}</span>
          </p>
          <p className="flex flex-wrap items-center gap-x-1.5 text-[11px] text-white/65">
            <Sprout className="h-3.5 w-3.5 text-leaf-300" />
            {m.greenUp ? short(m.greenUp) : t("scorecard.beforeData")}
            <span className="text-white/30">→</span>
            <Wheat className="h-3.5 w-3.5 text-sun-400" />
            {m.harvest ? short(m.harvest) : m.ongoing ? t("scorecard.stillGreen") : "—"}
            {m.greenDays != null && <span className="text-white/45">· {t("scorecard.daysGreen", { count: m.greenDays })}</span>}
          </p>
          {m.prev && <Delta prev={m.prev} />}
        </>
      ) : (
        <p className="text-[11px] text-white/50">
          {m.carryover ? t("scorecard.carryover") : t("scorecard.noCrop", { peak: m.peak.toFixed(2) })}
        </p>
      )}
    </div>
  );
}

/** Season-by-season scorecard: newest first, last 4 seasons. */
export function SeasonScorecard({ metrics }) {
  const { t } = useTranslation();
  if (!metrics?.length) return null;
  return (
    <PanelSection title={t("scorecard.title")}>
      <div className="space-y-2">
        {[...metrics]
          .reverse()
          .slice(0, 4)
          .map((m) => (
            <SeasonCard key={m.label} m={m} />
          ))}
      </div>
      <p className="text-[10px] leading-relaxed text-white/35">
        {t("scorecard.note")}
      </p>
    </PanelSection>
  );
}
