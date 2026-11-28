/**
 * Map screenshot with a caption: view.takeScreenshot() (map canvas only, no UI) composited on a
 * 2D canvas with the compare divider (it's a DOM overlay, so we redraw it) and a caption bar:
 * app name, preset, date, coordinates and data attribution.
 */
import { useAppStore } from "@/store/useAppStore";
import { t } from "@/i18n";
import { getAvailableSeasons, LATEST } from "@/config/seasons";
import { getSwipePosition } from "@/map/pcImagery";
import { COMPARE_COLORS } from "@/components/layout/CompareDivider";
import { formatDate, formatLatLon } from "./format";

const FONT = "Inter Variable, Inter, Noto Sans Devanagari Variable, system-ui, -apple-system, Segoe UI, sans-serif";

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

function pill(ctx, text, x, y, color, k, align = "left") {
  ctx.font = `600 ${12 * k}px ${FONT}`;
  const w = ctx.measureText(text).width + 30 * k;
  const left = align === "right" ? x - w : x;
  ctx.fillStyle = "rgba(11,15,20,0.88)";
  roundRect(ctx, left, y, w, 26 * k, 13 * k);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(left + 13 * k, y + 13 * k, 4 * k, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.textBaseline = "middle";
  ctx.fillText(text, left + 22 * k, y + 13.5 * k);
}

/** What the map is showing, in words (data credits stay in English: they are the required attribution wording). */
export function describeMap(view) {
  const s = useAppStore.getState();
  const both = s.compare?.left && s.compare?.right;
  const preset = s.imageryVisible ? t(`presets.${s.presetId}.label`) : t("topbar.basemapOnly");
  const when = !s.imageryVisible
    ? null
    : both
      ? t("screenshot.versus", { a: formatDate(s.compare.left.date), b: formatDate(s.compare.right.date) })
      : s.scene
        ? t("screenshot.passOf", { date: formatDate(s.scene.date) })
        : (getAvailableSeasons().find((x) => x.id === s.seasonId) ?? LATEST).label;
  const c = view.center;
  const where = formatLatLon(c.latitude, c.longitude);
  const source = !s.imageryVisible
    ? null
    : s.pcOnMap || both || s.scene?.source === "pc"
      ? "Sentinel-2 L2A: Copernicus / ESA via Microsoft Planetary Computer"
      : "Sentinel-2: Copernicus / ESA via Esri";
  return { preset, when, where, source, both };
}

/** Returns { blob, url, filename }. */
export async function captureMap(view) {
  await document.fonts?.ready;
  const shot = await view.takeScreenshot({ format: "png" });
  const img = shot.data; // ImageData at the device pixel ratio
  const k = img.width / view.width;
  const canvas = document.createElement("canvas");
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext("2d");
  ctx.putImageData(img, 0, 0);

  const info = describeMap(view);
  const s = useAppStore.getState();

  // Split compare: divider line + the two dates
  if (info.both) {
    const x = (getSwipePosition() / 100) * canvas.width;
    ctx.fillStyle = "rgba(255,255,255,0.95)";
    ctx.fillRect(x - 1 * k, 0, 2 * k, canvas.height);
    pill(ctx, formatDate(s.compare.left.date), x - 10 * k, 16 * k, COMPARE_COLORS.left, k, "right");
    pill(ctx, formatDate(s.compare.right.date), x + 10 * k, 16 * k, COMPARE_COLORS.right, k);
  }

  // Caption bar
  const barH = 58 * k;
  const y0 = canvas.height - barH;
  const grad = ctx.createLinearGradient(0, y0 - 30 * k, 0, canvas.height);
  grad.addColorStop(0, "rgba(7,9,13,0)");
  grad.addColorStop(0.35, "rgba(7,9,13,0.82)");
  grad.addColorStop(1, "rgba(7,9,13,0.92)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, y0 - 30 * k, canvas.width, barH + 30 * k);

  const pad = 18 * k;
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#fff";
  ctx.font = `700 ${15 * k}px ${FONT}`;
  ctx.fillText("Khet", pad, y0 + 24 * k);
  const khetW = ctx.measureText("Khet ").width;
  ctx.fillStyle = "#6ee7b7";
  ctx.fillText("Explorer", pad + khetW, y0 + 24 * k);

  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.font = `500 ${12 * k}px ${FONT}`;
  ctx.fillText([info.preset, info.when, info.where].filter(Boolean).join("  ·  "), pad, y0 + 44 * k);

  ctx.textAlign = "right";
  ctx.fillStyle = "rgba(255,255,255,0.5)";
  ctx.font = `400 ${10 * k}px ${FONT}`;
  if (info.source) ctx.fillText(info.source, canvas.width - pad, y0 + 26 * k);
  ctx.fillText("Basemap: Esri and partners", canvas.width - pad, y0 + 42 * k);
  ctx.textAlign = "left";

  const blob = await new Promise((r) => canvas.toBlob(r, "image/png"));
  const c = view.center;
  const day = new Date().toISOString().slice(0, 10);
  const filename = `khet-explorer_${day}_${c.latitude.toFixed(3)}N_${c.longitude.toFixed(3)}E.png`;
  return { blob, url: URL.createObjectURL(blob), filename };
}
