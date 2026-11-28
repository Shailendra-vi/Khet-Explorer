import { useMemo, useRef } from "react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceArea,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useTranslation } from "react-i18next";
import { getSeasonBands, SEASON_COLORS } from "@/config/seasons";
import { sclName } from "@/config/planetary";
import { formatDate } from "@/lib/format";
import { ndviLabel } from "./summarize";

const NDVI_COLOR = "#6ee7b7";
const NDMI_COLOR = "#38bdf8";
const CLOUD_Y = -0.14;

function monthTicks(from, to) {
  const out = [];
  const d = new Date(from.getFullYear(), from.getMonth() + 1, 1);
  const step = to - from > 400 * 86_400_000 ? 3 : 2; // fewer ticks on long ranges
  while (d <= to) {
    if (d.getMonth() % step === 0) out.push(d.getTime());
    d.setMonth(d.getMonth() + 1);
  }
  return out;
}

function TooltipCard({ active, payload, hoverRef, pickHint, overlays, mainLabel }) {
  const { t } = useTranslation();
  const row = active ? payload?.[0]?.payload : null;
  const p = row?.raw ?? null;
  // Remembered for click-to-select: the main series' pass, or an overlay's pass on that day
  hoverRef.current = p ?? overlays.map((o, i) => row?.[`ovRaw${i}`]).find(Boolean) ?? null;
  if (!row || !hoverRef.current) return null;
  return (
    <div className="rounded-xl bg-ink-950/95 px-3 py-2 text-[11px] text-white shadow-panel ring-1 ring-white/10">
      <p className="font-semibold">{formatDate(hoverRef.current.date)}</p>
      {p && p.valid ? (
        <>
          <p className="mt-1 flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: NDVI_COLOR }} /> {overlays.length ? (mainLabel ?? "NDVI") : "NDVI"}{" "}
            <span className="font-mono font-semibold">{p.ndvi.toFixed(2)}</span>
            <span className="text-white/45">· {ndviLabel(p.ndvi)}</span>
          </p>
          {!overlays.length && (
            <p className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: NDMI_COLOR }} /> NDMI{" "}
              <span className="font-mono">{p.ndmi?.toFixed(2)}</span>
            </p>
          )}
          {p.p10 != null && (
            <p className="text-white/55">
              {t("chart.fieldRange")} <span className="font-mono">{p.p10.toFixed(2)}–{p.p90.toFixed(2)}</span> · {t("chart.clearPct", { pct: Math.round(p.clear * 100) })}
            </p>
          )}
        </>
      ) : p ? (
        <p className="mt-1 text-white/55">
          {p.clear != null && p.scl == null
            ? t("chart.hiddenField", { pct: Math.round(p.clear * 100) })
            : t("chart.hiddenSpot", { what: sclName(p.scl).toLowerCase() })}
        </p>
      ) : null}
      {overlays.map((o, i) => {
        const op = row[`ovRaw${i}`];
        if (!op) return null;
        return (
          <p key={o.key} className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: o.color }} /> {o.name}{" "}
            {op.valid ? <span className="font-mono font-semibold">{op.ndvi.toFixed(2)}</span> : <span className="text-white/45">{t("chart.cloudy")}</span>}
          </p>
        );
      })}
      {p && <p className="mt-1 text-white/35">{t("chart.sceneCloud", { pct: Math.round(p.cloud * 100) })}</p>}
      {pickHint && <p className="mt-0.5 font-medium text-teal-glow">{pickHint}</p>}
    </div>
  );
}

/**
 * marks: dates shown on the map → [{ date, color, label }] (vertical lines)
 * pickHint: tooltip footer telling what a click does
 * overlays: extra series drawn as thin lines (field comparison) → [{ key, name, color, points }]
 */
export default function TimelineChart({ points, seasons = [], showNdmi, height = 200, onPick, pickHint, rangeStart, marks = [], overlays = [], mainLabel }) {
  const { i18n } = useTranslation();
  const lang = i18n.resolvedLanguage;
  const hoverRef = useRef(null);

  const { data, from, to, bands, ticks } = useMemo(() => {
    const to = new Date();
    const from = rangeStart ?? new Date(points[0]?.date ?? to.getTime() - 365 * 86_400_000);
    // One row per day: the main series plus any overlay series on the same pass date
    const rows = new Map();
    const rowAt = (t) => {
      const day = Math.floor(t / 86_400_000);
      if (!rows.has(day)) rows.set(day, { t, raw: null });
      return rows.get(day);
    };
    for (const p of points) {
      Object.assign(rowAt(p.date), {
        t: p.date,
        ndvi: p.valid ? p.ndvi : null,
        ndmi: p.valid ? p.ndmi : null,
        cloudY: p.valid ? null : CLOUD_Y,
        band: p.valid && p.p10 != null ? [p.p10, p.p90] : null, // field spread (area analytics)
        raw: p,
      });
    }
    overlays.forEach((o, i) => {
      for (const p of o.points) Object.assign(rowAt(p.date), { [`ov${i}`]: p.valid ? p.ndvi : null, [`ovRaw${i}`]: p });
    });
    return {
      data: [...rows.values()].sort((a, b) => a.t - b.t),
      from,
      to,
      bands: getSeasonBands(from, to),
      ticks: monthTicks(from, to),
    };
  }, [points, rangeStart, overlays, lang]); // eslint-disable-line react-hooks/exhaustive-deps
  const showBand = data.some((d) => d.band);

  return (
    <div style={{ height }} className="w-full [&_.recharts-surface]:overflow-visible">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart
          data={data}
          margin={{ top: 14, right: 6, bottom: 0, left: -22 }}
          onClick={() => hoverRef.current && onPick?.(hoverRef.current)}
          style={{ cursor: onPick ? "pointer" : undefined }}
        >
          {bands.map((b) => (
            <ReferenceArea
              key={b.label}
              x1={b.start.getTime()}
              x2={b.end.getTime()}
              y1={-0.2}
              y2={1}
              fill={SEASON_COLORS[b.key]}
              fillOpacity={0.07}
              stroke="none"
              ifOverflow="hidden"
              label={{ value: b.name, position: "insideTopLeft", fill: SEASON_COLORS[b.key], fontSize: 9, opacity: 0.8 }}
            />
          ))}
          <CartesianGrid vertical={false} stroke="rgba(255,255,255,0.06)" />
          <XAxis
            dataKey="t"
            type="number"
            scale="time"
            domain={[from.getTime(), to.getTime()]}
            ticks={ticks}
            tickFormatter={(t) => {
              const d = new Date(t);
              return d.getMonth() === 0 ? String(d.getFullYear()) : formatDate(t, { month: "short" });
            }}
            tick={{ fill: "rgba(255,255,255,0.45)", fontSize: 10 }}
            axisLine={{ stroke: "rgba(255,255,255,0.15)" }}
            tickLine={false}
          />
          <YAxis
            domain={[-0.2, 1]}
            ticks={[0, 0.25, 0.5, 0.75, 1]}
            tick={{ fill: "rgba(255,255,255,0.4)", fontSize: 10 }}
            axisLine={false}
            tickLine={false}
          />
          <ReferenceLine y={0} stroke="rgba(255,255,255,0.12)" />
          <Tooltip
            content={(props) => <TooltipCard {...props} hoverRef={hoverRef} pickHint={pickHint} overlays={overlays} mainLabel={mainLabel} />}
            cursor={{ stroke: "rgba(255,255,255,0.25)", strokeDasharray: "3 3" }}
            isAnimationActive={false}
          />
          {showBand && (
            <Area
              dataKey="band"
              stroke="none"
              fill={NDVI_COLOR}
              fillOpacity={0.14}
              connectNulls
              isAnimationActive={false}
              activeDot={false}
            />
          )}
          {overlays.map((o, i) => (
            <Line
              key={o.key}
              type="monotone"
              dataKey={`ov${i}`}
              stroke={o.color}
              strokeWidth={1.75}
              dot={{ r: 1.6, fill: o.color, strokeWidth: 0 }}
              activeDot={{ r: 4, fill: "#0b0f14", stroke: o.color, strokeWidth: 2 }}
              connectNulls
              isAnimationActive={false}
            />
          ))}
          {showNdmi && (
            <Line
              type="monotone"
              dataKey="ndmi"
              stroke={NDMI_COLOR}
              strokeWidth={1.5}
              strokeOpacity={0.8}
              dot={false}
              activeDot={{ r: 3 }}
              connectNulls
              isAnimationActive={false}
            />
          )}
          <Line
            type="monotone"
            dataKey="ndvi"
            stroke={NDVI_COLOR}
            strokeWidth={2.25}
            dot={{ r: 2.2, fill: NDVI_COLOR, strokeWidth: 0 }}
            activeDot={{ r: 5, fill: "#0b0f14", stroke: NDVI_COLOR, strokeWidth: 2 }}
            connectNulls
            isAnimationActive={false}
          />
          {/* cloud-masked dates: hollow grey markers along the bottom */}
          <Line
            dataKey="cloudY"
            stroke="none"
            dot={{ r: 2.5, fill: "transparent", stroke: "rgba(148,163,184,0.7)", strokeWidth: 1 }}
            activeDot={{ r: 4, fill: "#0b0f14", stroke: "#94a3b8" }}
            isAnimationActive={false}
          />
          {marks.map((m) => (
            <ReferenceLine
              key={`${m.label}-${m.date}`}
              x={m.date}
              stroke={m.color}
              strokeWidth={1.5}
              strokeDasharray="4 3"
              ifOverflow="discard"
              label={{ value: m.label, position: "top", fill: m.color, fontSize: 9, fontWeight: 700 }}
            />
          ))}
          {seasons.map((s) => (
            <ReferenceDot
              key={s.label}
              x={s.peakDate}
              y={s.peak}
              r={5}
              fill="transparent"
              stroke="#fbbf24"
              strokeWidth={1.5}
              label={{ value: s.peak.toFixed(2), position: "top", fill: "#fbbf24", fontSize: 9, fontWeight: 600 }}
            />
          ))}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
