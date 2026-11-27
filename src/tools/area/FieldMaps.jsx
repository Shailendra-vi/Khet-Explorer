import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Loader2 } from "lucide-react";
import { sketchLayer } from "@/map/engine";
import { useAppStore } from "@/store/useAppStore";
import { Segmented } from "@/components/ui/Segmented";
import { PanelSection } from "@/components/ui/PanelSection";
import { formatDate } from "@/lib/format";
import { useAreaStore } from "./areaSeries";
import { changeImage, clearFieldImage, fetchNdviGrid, gridSize, showFieldImage, zonesImage } from "./fieldRasters";

const MODES = [
  { value: "off", label: "Off" },
  { value: "zones", label: "Vigour zones" },
  { value: "change", label: "Change" },
];
const DAY = 86_400_000;
const asItem = (p) => p && { id: p.id, date: p.date, cloud: p.cloud, baseline: p.baseline };

/** Which date(s) the map uses: what's on the map if it's a chart date, else the latest clear pass (and one ~30 days before it). */
function useMapDates(points) {
  const scene = useAppStore((s) => s.scene);
  const compare = useAppStore((s) => s.compare);
  return useMemo(() => {
    const valid = points.filter((p) => p.valid);
    const onMap = scene?.source === "pc" ? scene : null;
    const zone = asItem(onMap ?? valid.at(-1));
    let pair = null;
    let pairSource = "auto";
    if (compare?.left && compare?.right) {
      pair = [compare.left, compare.right].map(asItem).sort((a, b) => a.date - b.date);
      pairSource = "compare";
    } else if (zone) {
      const target = zone.date - 30 * DAY;
      const before = valid.filter((p) => p.date <= zone.date - 14 * DAY);
      const a = before.reduce((best, p) => (!best || Math.abs(p.date - target) < Math.abs(best.date - target) ? p : best), null);
      if (a) pair = [asItem(a), zone];
    }
    return { zone, zoneSource: onMap ? "map" : "latest", pair, pairSource };
  }, [points, scene, compare]);
}

function Legend({ classes }) {
  return (
    <ul className="space-y-1">
      {classes.map((c) => (
        <li key={c.id} className="flex items-center gap-2 text-[11px]">
          <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: c.color }} />
          <span className="text-white/85">{c.label}</span>
          <span className="font-mono text-white/40">{c.range}</span>
          <span className="ml-auto h-1.5 w-16 overflow-hidden rounded-full bg-white/10">
            <span className="block h-full rounded-full" style={{ width: `${Math.round(c.share * 100)}%`, background: c.color }} />
          </span>
          <span className="w-9 text-right font-mono tabular-nums text-white/70">{Math.round(c.share * 100)}%</span>
        </li>
      ))}
    </ul>
  );
}

/** Field maps: vigour zones for one date, or NDVI change between two dates, drawn inside the field. */
export function FieldMaps({ field, points, busy }) {
  const mode = useAreaStore((s) => s.mapMode);
  const { zone, zoneSource, pair, pairSource } = useMapDates(points);
  const [state, setState] = useState({ status: "idle" });
  const pairKey = pair?.map((p) => p.id).join("~");

  // Remove the overlay when the panel closes
  useEffect(() => clearFieldImage, []);

  useEffect(() => {
    if (mode === "off" || !field || busy) {
      clearFieldImage();
      setState({ status: "idle" });
      return;
    }
    const g = sketchLayer.graphics.find((x) => x.uid === field.id);
    if (!g) return;
    if (mode === "zones" && !zone) return setState({ status: "nodates" });
    if (mode === "change" && !pair) return setState({ status: "nodates" });

    const extent = g.geometry.extent.clone();
    const size = gridSize(extent);
    const ctl = new AbortController();
    setState((s) => ({ ...s, status: "loading" }));
    (async () => {
      let result;
      if (mode === "zones") {
        result = zonesImage(await fetchNdviGrid(zone, field, size, ctl.signal));
      } else {
        const [a, b] = await Promise.all(pair.map((it) => fetchNdviGrid(it, field, size, ctl.signal)));
        result = changeImage(a, b);
      }
      if (ctl.signal.aborted) return;
      if (!result) {
        clearFieldImage();
        return setState({ status: "cloudy" });
      }
      showFieldImage(result.canvas, extent);
      setState({ status: "done", mode, result });
    })().catch((err) => {
      if (ctl.signal.aborted || err?.name === "AbortError") return;
      console.warn("Field map failed", err);
      setState({ status: "error" });
    });
    return () => ctl.abort();
  }, [mode, field?.key, zone?.id, pairKey, busy]);

  const r = state.status === "done" && state.mode === mode ? state.result : null;

  return (
    <PanelSection title="Field maps">
      <Segmented options={MODES} value={mode} onChange={(m) => useAreaStore.setState({ mapMode: m })} className="w-full [&>button]:flex-1" />

      {mode !== "off" && (
        <div className="space-y-2.5">
          <p className="text-[11px] text-white/55">
            {mode === "zones" && zone && (
              <>
                {formatDate(zone.date)} <span className="text-white/35">· {zoneSource === "map" ? "the date on the map" : "latest clear pass"}</span>
              </>
            )}
            {mode === "change" && pair && (
              <>
                {formatDate(pair[0].date)} <span className="text-white/35">→</span> {formatDate(pair[1].date)}{" "}
                <span className="text-white/35">· {pairSource === "compare" ? "your compare dates" : "about a month apart"}</span>
              </>
            )}
          </p>

          <AnimatePresence mode="wait">
            {state.status === "loading" && (
              <motion.p key="l" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex items-center gap-2 text-xs text-white/60">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-teal-glow" /> Reading the field's pixels…
              </motion.p>
            )}
          </AnimatePresence>

          {busy && <p className="text-[11px] text-white/45">Available once the analysis above finishes.</p>}
          {state.status === "nodates" && <p className="text-[11px] text-white/50">Needs {mode === "zones" ? "a clear pass" : "two clear passes at least two weeks apart"}.</p>}
          {state.status === "cloudy" && <p className="text-[11px] text-sun-400">Too much of the field was cloudy on {mode === "zones" ? "that date" : "one of those dates"}. Pick a clearer date on the chart.</p>}
          {state.status === "error" && <p className="text-[11px] text-red-300">Couldn't read the field's pixels. The data service may be busy, so try again.</p>}

          {r && mode === "zones" && (
            <>
              <Legend classes={r.classes} />
              <p className="text-[10px] leading-relaxed text-white/40">
                Thirds of this field's own NDVI (mean {r.mean.toFixed(2)}), so weaker patches stand out even in a good crop.
                {r.cloudyShare > 0.05 && ` ${Math.round(r.cloudyShare * 100)}% of the field was cloudy and is left blank.`}
              </p>
            </>
          )}
          {r && mode === "change" && (
            <>
              <Legend classes={r.classes} />
              <p className="text-[10px] leading-relaxed text-white/40">
                Average change {r.meanDelta >= 0 ? "+" : "−"}
                {Math.abs(r.meanDelta).toFixed(2)} NDVI.
                {r.comparedShare < 0.95 && ` ${Math.round((1 - r.comparedShare) * 100)}% of the field was cloudy on one date and is left blank.`}{" "}
                {pairSource === "auto" && "Use Compare on the chart to pick other dates."}
              </p>
            </>
          )}
        </div>
      )}
    </PanelSection>
  );
}
