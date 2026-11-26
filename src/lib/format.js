const nf = (digits) => new Intl.NumberFormat("en-IN", { maximumFractionDigits: digits });

/** Area in square metres → readable value in the chosen unit. */
export const AREA_UNITS = {
  ha: { label: "ha", long: "hectares", factor: 1 / 10_000 },
  acre: { label: "ac", long: "acres", factor: 1 / 4046.8564224 },
  km2: { label: "km²", long: "sq. km", factor: 1 / 1_000_000 },
  m2: { label: "m²", long: "sq. m", factor: 1 },
};

export const LENGTH_UNITS = {
  km: { label: "km", factor: 1 / 1000 },
  m: { label: "m", factor: 1 },
  mi: { label: "mi", factor: 1 / 1609.344 },
};

export function formatArea(m2, unit = "ha") {
  if (m2 == null || Number.isNaN(m2)) return "—";
  const u = AREA_UNITS[unit];
  const v = m2 * u.factor;
  return `${nf(v < 10 ? 2 : v < 1000 ? 1 : 0).format(v)} ${u.label}`;
}

export function formatLength(m, unit = "km") {
  if (m == null || Number.isNaN(m)) return "—";
  const u = LENGTH_UNITS[unit];
  const v = m * u.factor;
  return `${nf(v < 10 ? 2 : 1).format(v)} ${u.label}`;
}

export function formatLatLon(lat, lon) {
  if (lat == null || lon == null) return "—";
  const ns = lat >= 0 ? "N" : "S";
  const ew = lon >= 0 ? "E" : "W";
  return `${Math.abs(lat).toFixed(4)}°${ns}  ${Math.abs(lon).toFixed(4)}°${ew}`;
}

export function formatDate(ms) {
  if (!ms) return "—";
  return new Date(ms).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}
