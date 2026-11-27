import { getSeasonBands } from "@/config/seasons";
import { formatDate } from "@/lib/format";

const shortDate = (ms) => new Date(ms).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

export function ndviLabel(v) {
  if (v == null) return "—";
  if (v < 0) return "water or built-up";
  if (v < 0.2) return "bare or harvested";
  if (v < 0.35) return "sparse or emerging crop";
  if (v < 0.55) return "moderate growth";
  return "dense, healthy crop";
}

/**
 * Plain-language reading of an NDVI series: peak per crop season, latest state and trend.
 * Returns { seasons: [{ label, key, peak, peakDate, n }], latest, trend, sentences: [] }.
 */
export function summarize(points) {
  const valid = points.filter((p) => p.valid && p.ndvi != null);
  if (valid.length < 3) return null;

  const from = new Date(valid[0].date);
  const to = new Date(valid.at(-1).date);
  const seasons = getSeasonBands(from, to)
    .map((b) => {
      const inBand = valid.filter((p) => p.date >= b.start && p.date <= b.end);
      if (inBand.length < 3) return null;
      const peak = inBand.reduce((a, p) => (p.ndvi > a.ndvi ? p : a));
      return { label: b.label, key: b.key, start: b.start, end: b.end, peak: peak.ndvi, peakDate: peak.date, n: inBand.length };
    })
    .filter(Boolean);

  const latest = valid.at(-1);
  const prev = valid.filter((p) => p.date < latest.date - 8 * 86_400_000).at(-1);
  const delta = prev ? latest.ndvi - prev.ndvi : 0;
  const trend = Math.abs(delta) < 0.05 ? "steady" : delta > 0 ? "rising" : "falling";

  const sentences = [];
  for (const s of seasons.slice(-3)) {
    const strength = s.peak >= 0.65 ? "a strong" : s.peak >= 0.45 ? "a moderate" : "a weak";
    sentences.push(`${s.label}: ${strength} crop, peaking at NDVI ${s.peak.toFixed(2)} around ${shortDate(s.peakDate)}.`);
  }
  // Harvest: biggest drop after the most recent strong peak
  const lastStrong = [...seasons].reverse().find((s) => s.peak >= 0.5);
  if (lastStrong) {
    const after = valid.filter((p) => p.date > lastStrong.peakDate);
    const bare = after.find((p) => p.ndvi < 0.35);
    if (bare) sentences.push(`Likely harvested by ${shortDate(bare.date)} (NDVI fell below 0.35).`);
  }
  sentences.push(
    `Latest clear view (${formatDate(latest.date)}): NDVI ${latest.ndvi.toFixed(2)}, ${ndviLabel(latest.ndvi)}, ${trend}${
      trend === "rising" && latest.ndvi < 0.5 ? " (a new crop may be coming up)" : ""
    }.`,
  );

  return { seasons, latest, trend, sentences, skipped: points.length - valid.length };
}
