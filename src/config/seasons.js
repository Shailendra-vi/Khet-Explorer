/**
 * Indian cropping seasons. Each season produces a "best scene near peak growth"
 * mosaic rule for the Sentinel-2 layer.
 */
import { t as tr } from "@/i18n";

const pad = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const TEMPLATES = [
  // startMonth is 0-based; season may cross the year boundary. Names and hints: seasons.<key>.* in the locales.
  { key: "kharif", start: [5, 1], end: [9, 31], peak: [8, 15], maxCloud: 0.3 },
  { key: "rabi", start: [10, 1], end: [3, 15], peak: [1, 1], maxCloud: 0.1, crossesYear: true },
  { key: "zaid", start: [2, 15], end: [5, 15], peak: [4, 1], maxCloud: 0.1 },
];

/** Seasons whose dates overlap the archive window (Views keeps roughly the last 14 months). */
export function getAvailableSeasons(now = new Date(), archiveMonths = 14) {
  const archiveStart = new Date(now);
  archiveStart.setMonth(archiveStart.getMonth() - archiveMonths);
  const out = [];
  for (const year of [now.getFullYear() - 1, now.getFullYear()]) {
    for (const t of TEMPLATES) {
      const start = new Date(year, t.start[0], t.start[1]);
      const endYear = t.crossesYear ? year + 1 : year;
      const end = new Date(endYear, t.end[0], t.end[1], 23, 59, 59);
      const peak = new Date(t.crossesYear ? year + 1 : year, t.peak[0], t.peak[1]);
      if (start > now || end < archiveStart) continue;
      const clippedStart = start < archiveStart ? archiveStart : start;
      const clippedEnd = end > now ? now : end;
      const name = seasonName(t.key);
      const label = t.crossesYear ? `${name} ${year}–${String(endYear).slice(2)}` : `${name} ${year}`;
      out.push({
        id: `${t.key}-${year}`,
        key: t.key,
        label,
        hint: tr(`seasons.${t.key}.hint`),
        ongoing: end > now,
        start: iso(clippedStart),
        end: iso(clippedEnd),
        peak: iso(peak > now ? now : peak),
        maxCloud: t.maxCloud,
      });
    }
  }
  return out.sort((a, b) => (a.start < b.start ? 1 : -1));
}

export const SEASON_COLORS = { kharif: "#38bdf8", rabi: "#fbbf24", zaid: "#f472b6" };

/** Season windows (as Date ranges) overlapping [from, to], for timeline background bands. */
export function getSeasonBands(from, to) {
  const out = [];
  for (let year = from.getFullYear() - 1; year <= to.getFullYear(); year++) {
    for (const t of TEMPLATES) {
      const start = new Date(year, t.start[0], t.start[1]);
      const end = new Date(t.crossesYear ? year + 1 : year, t.end[0], t.end[1], 23, 59, 59);
      if (end < from || start > to) continue;
      out.push({
        key: t.key,
        name: seasonName(t.key),
        label: t.crossesYear ? `${seasonName(t.key)} ${String(year).slice(2)}–${String(year + 1).slice(2)}` : `${seasonName(t.key)} ${year}`,
        start: start < from ? from : start,
        end: end > to ? to : end,
        fullStart: start, // unclipped season dates
        fullEnd: end,
      });
    }
  }
  return out;
}

/** Does a timestamp fall inside a season (by key: kharif/rabi/zaid) of any year? */
export function inSeason(ms, key) {
  const t = TEMPLATES.find((x) => x.key === key);
  if (!t) return true;
  const d = new Date(ms);
  const m = d.getMonth() + d.getDate() / 32; // month with day fraction
  const s = t.start[0] + t.start[1] / 32;
  const e = t.end[0] + t.end[1] / 32;
  return t.crossesYear ? m >= s || m <= e : m >= s && m <= e;
}

/** Translated season name ("Kharif" / "खरीफ़"). */
export const seasonName = (key) => tr(`seasons.${key}.name`);

/** The default "season": getters so the text follows the current language. */
export const LATEST = {
  id: "latest",
  get label() {
    return tr("seasons.latest.label");
  },
  get hint() {
    return tr("seasons.latest.hint");
  },
};

/** Mosaic rule for a season (null = service default "best" mosaic). */
export function seasonMosaicRule(season) {
  if (!season || season.id === "latest") return null;
  return {
    method: "attribute",
    sortField: "acquisitiondate",
    sortValue: season.peak,
    ascending: true,
    operation: "first",
    where:
      `category = 1 AND cloudcover <= ${season.maxCloud} AND ` +
      `acquisitiondate >= timestamp '${season.start} 00:00:00' AND acquisitiondate <= timestamp '${season.end} 23:59:59'`,
  };
}
