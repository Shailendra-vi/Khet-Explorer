/**
 * Shareable app state in the URL query string, e.g.
 *   ?c=75.85123,30.90456&z=12.4&p=ndvi&s=rabi-2025&t=inspect&i=75.8512,30.9046&pc=S2B_MSIL2A_…
 *
 *   c    map centre lon,lat        z    zoom
 *   p    preset (omitted = natural colour)
 *   s    season id (omitted = latest clear view)
 *   img  "0" = imagery off (basemap only)
 *   t    open tool                 i    inspected spot lon,lat
 *   sc   locked Esri scene name    pc   Planetary Computer item id (date picked on the chart)
 *   cmp  split compare: leftId~rightId
 *   lang interface language (omitted = English); read by src/i18n at startup
 *
 * Read once at startup (`initialUrl`); written back with history.replaceState (no history spam).
 */

import i18n from "@/i18n";

function pair(v) {
  const [lon, lat] = (v ?? "").split(",").map(Number);
  return Number.isFinite(lon) && Number.isFinite(lat) && Math.abs(lon) <= 180 && Math.abs(lat) <= 90 ? { lon, lat } : null;
}

function parse(q) {
  const center = pair(q.get("c"));
  const zoom = Number(q.get("z"));
  const cmp = q.get("cmp")?.split("~").filter(Boolean);
  return {
    view: center && q.get("z") && Number.isFinite(zoom) ? { center: [center.lon, center.lat], zoom: Math.min(18, Math.max(2, zoom)) } : null,
    preset: q.get("p"),
    season: q.get("s"),
    imagery: q.get("img") !== "0",
    tool: q.get("t"),
    inspect: pair(q.get("i")),
    scene: q.get("sc"),
    pc: q.get("pc"),
    compare: cmp?.length === 2 ? cmp : null,
  };
}

export const initialUrl = parse(new URLSearchParams(window.location.search));

/** Opened from a shared link (has a view): skip the India fly-in target and the welcome card. */
export const isSharedLink = !!initialUrl.view;

/** Build the URL for the current state. */
export function buildUrl(view, s) {
  const q = new URLSearchParams();
  const c = view.center;
  if (c) q.set("c", `${c.longitude.toFixed(5)},${c.latitude.toFixed(5)}`);
  q.set("z", view.zoom.toFixed(2));
  if (s.presetId !== "natural") q.set("p", s.presetId);
  if (s.seasonId !== "latest") q.set("s", s.seasonId);
  if (!s.imageryVisible) q.set("img", "0");
  if (s.activeTool) q.set("t", s.activeTool);
  if (s.inspectAt) q.set("i", `${s.inspectAt.lon.toFixed(5)},${s.inspectAt.lat.toFixed(5)}`);
  if (s.compare?.left && s.compare?.right) q.set("cmp", `${s.compare.left.id}~${s.compare.right.id}`);
  else if (s.scene?.source === "pc") q.set("pc", s.scene.id);
  else if (s.scene?.source === "esri") q.set("sc", s.scene.name);
  if (i18n.resolvedLanguage && i18n.resolvedLanguage !== "en") q.set("lang", i18n.resolvedLanguage);
  const query = q.toString().replace(/%2C/g, ",").replace(/%7E/gi, "~");
  return `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`;
}
