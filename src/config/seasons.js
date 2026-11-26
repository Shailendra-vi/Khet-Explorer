/**
 * Indian cropping seasons. Each season produces a "best scene near peak growth"
 * mosaic rule for the Sentinel-2 layer.
 */
const pad = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const TEMPLATES = [
  // startMonth is 0-based; season may cross the year boundary.
  { key: "kharif", name: "Kharif", hint: "Monsoon crops · rice, cotton, soybean", start: [5, 1], end: [9, 31], peak: [8, 15], maxCloud: 0.3 },
  { key: "rabi", name: "Rabi", hint: "Winter crops · wheat, mustard, gram", start: [10, 1], end: [3, 15], peak: [1, 1], maxCloud: 0.1, crossesYear: true },
  { key: "zaid", name: "Zaid", hint: "Summer crops · vegetables, melons, fodder", start: [2, 15], end: [5, 15], peak: [4, 1], maxCloud: 0.1 },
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
      const label = t.crossesYear ? `${t.name} ${year}–${String(endYear).slice(2)}` : `${t.name} ${year}`;
      out.push({
        id: `${t.key}-${year}`,
        key: t.key,
        label,
        hint: t.hint,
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

export const LATEST = { id: "latest", label: "Latest clear view", hint: "Best recent cloud-free pixels" };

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
