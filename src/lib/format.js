import { intlLocale, t } from "@/i18n";

/** Number formatter for the current language (Latin digits, Indian grouping). */
const nf = (digits) => new Intl.NumberFormat(intlLocale(), { maximumFractionDigits: digits });

export function formatNumber(v, digits = 0) {
  if (v == null || Number.isNaN(v)) return "—";
  return nf(digits).format(v);
}

/** Area units; labels come from the translation files (units.<id>.short / .long). */
export const AREA_UNITS = {
  ha: { factor: 1 / 10_000 },
  acre: { factor: 1 / 4046.8564224 },
  km2: { factor: 1 / 1_000_000 },
  m2: { factor: 1 },
};

export const LENGTH_UNITS = {
  km: { factor: 1 / 1000 },
  m: { factor: 1 },
  mi: { factor: 1 / 1609.344 },
};

export const unitLabel = (unit) => t(`units.${unit}.short`);
export const unitLongLabel = (unit) => t(`units.${unit}.long`);

/** Area in square metres → readable value in the chosen unit. */
export function formatArea(m2, unit = "ha") {
  if (m2 == null || Number.isNaN(m2)) return "—";
  const v = m2 * AREA_UNITS[unit].factor;
  return `${nf(v < 10 ? 2 : v < 1000 ? 1 : 0).format(v)} ${unitLabel(unit)}`;
}

export function formatLength(m, unit = "km") {
  if (m == null || Number.isNaN(m)) return "—";
  const v = m * LENGTH_UNITS[unit].factor;
  return `${nf(v < 10 ? 2 : 1).format(v)} ${unitLabel(unit)}`;
}

export function formatLatLon(lat, lon) {
  if (lat == null || lon == null) return "—";
  const ns = lat >= 0 ? "N" : "S";
  const ew = lon >= 0 ? "E" : "W";
  return `${Math.abs(lat).toFixed(4)}°${ns}  ${Math.abs(lon).toFixed(4)}°${ew}`;
}

/** Dates in the current language, e.g. "6 Mar 2026" / "6 मार्च 2026". Options override the default. */
export function formatDate(ms, options) {
  if (!ms) return "—";
  return new Date(ms).toLocaleDateString(intlLocale(), options ?? { day: "numeric", month: "short", year: "numeric" });
}
