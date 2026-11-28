import { getSeasonBands } from "@/config/seasons";
import { formatDate } from "@/lib/format";
import { t } from "@/i18n";

// Sentences are built in the current language: callers re-run these when the language changes.
const shortDate = (ms) => formatDate(ms, { day: "numeric", month: "short" });

export function ndviLabel(v) {
  if (v == null) return "—";
  if (v < 0) return t("ndvi.water");
  if (v < 0.2) return t("ndvi.bare");
  if (v < 0.35) return t("ndvi.sparse");
  if (v < 0.55) return t("ndvi.moderate");
  return t("ndvi.dense");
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
    const strength = s.peak >= 0.65 ? "strong" : s.peak >= 0.45 ? "moderate" : "weak";
    sentences.push(t(`summary.season.${strength}`, { season: s.label, peak: s.peak.toFixed(2), date: shortDate(s.peakDate) }));
  }
  // Harvest: biggest drop after the most recent strong peak
  const lastStrong = [...seasons].reverse().find((s) => s.peak >= 0.5);
  if (lastStrong) {
    const after = valid.filter((p) => p.date > lastStrong.peakDate);
    const bare = after.find((p) => p.ndvi < 0.35);
    if (bare) sentences.push(t("summary.harvested", { date: shortDate(bare.date) }));
  }
  sentences.push(
    t(trend === "rising" && latest.ndvi < 0.5 ? "summary.latestNewCrop" : "summary.latest", {
      date: formatDate(latest.date),
      ndvi: latest.ndvi.toFixed(2),
      label: ndviLabel(latest.ndvi),
      trend: t(`summary.trend.${trend}`),
    }),
  );

  return { seasons, latest, trend, sentences, skipped: points.length - valid.length };
}

const CROP_NDVI = 0.35; // above this the field is green (crop present)
const DAY = 86_400_000;
const LOOK = 150 * DAY; // how far from the peak to look for green-up / harvest

/** Date where the NDVI line crosses `thr` between two passes (linear interpolation). */
const crossing = (a, b, thr) => a.date + ((thr - a.ndvi) / (b.ndvi - a.ndvi)) * (b.date - a.date);

/**
 * Per crop season: peak, green-up and harvest (NDVI crossing 0.35 before/after the peak), days green,
 * and the change vs the same season a year earlier.
 * → [{ label, key, name, start, end, ongoing, n, peak, peakDate, crop, carryover, greenUp, harvest, greenDays, prev }]
 */
export function seasonMetrics(points) {
  const valid = points.filter((p) => p.valid && p.ndvi != null).sort((a, b) => a.date - b.date);
  if (valid.length < 3) return [];
  const now = Date.now();
  const out = getSeasonBands(new Date(valid[0].date), new Date(valid.at(-1).date))
    .map((b) => {
      const start = +b.fullStart;
      const end = +b.fullEnd;
      const inBand = valid.filter((p) => p.date >= start && p.date <= end);
      if (inBand.length < 3) return null;
      const peak = inBand.reduce((a, p) => (p.ndvi > a.ndvi ? p : a));
      const i = valid.indexOf(peak);
      // The "peak" is just the previous crop's tail if it sits at the season start and NDVI was higher before it
      const carryover = peak === inBand[0] && i > 0 && valid[i - 1].ndvi > peak.ndvi;
      const crop = peak.ndvi >= CROP_NDVI && !carryover;
      let greenUp = null;
      let harvest = null;
      if (crop) {
        for (let j = i; j > 0 && peak.date - valid[j - 1].date <= LOOK; j--) {
          if (valid[j - 1].ndvi < CROP_NDVI && valid[j].ndvi >= CROP_NDVI) {
            greenUp = crossing(valid[j - 1], valid[j], CROP_NDVI);
            break;
          }
        }
        for (let j = i; j < valid.length - 1 && valid[j + 1].date - peak.date <= LOOK; j++) {
          if (valid[j].ndvi >= CROP_NDVI && valid[j + 1].ndvi < CROP_NDVI) {
            harvest = crossing(valid[j], valid[j + 1], CROP_NDVI);
            break;
          }
        }
      }
      return {
        label: b.label,
        key: b.key,
        name: b.name,
        start,
        end,
        ongoing: end > now,
        partial: start < valid[0].date - 10 * DAY, // season began before the data starts
        n: inBand.length,
        peak: peak.ndvi,
        peakDate: peak.date,
        crop,
        carryover,
        greenUp,
        harvest,
        greenDays: greenUp && harvest ? Math.round((harvest - greenUp) / DAY) : null,
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.start - b.start);

  for (const m of out) {
    const prev = out.find((x) => x.key === m.key && Math.abs(x.start - (m.start - 365 * DAY)) < 20 * DAY);
    // Only finished seasons are compared (mid-season the peak isn't known yet)
    if (prev?.crop && m.crop && !m.ongoing) {
      m.prev = {
        label: prev.label,
        peak: prev.peak,
        dPeak: m.peak - prev.peak,
        // timing shift of the peak within the season, in days (+ = later than last year)
        dDays: Math.round((m.peakDate - m.start - (prev.peakDate - prev.start)) / DAY),
      };
    }
  }
  return out;
}
