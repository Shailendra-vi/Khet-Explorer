import { t } from "@/i18n";

/** Home view: all of India. */
export const INDIA_HOME = { center: [80.5, 22.5], zoom: 5 };

/** Starting camera for the intro fly-in (wide, west of India). */
export const INTRO_START = { center: [62, 14], zoom: 3 };

/** Quick-start agricultural regions shown on the welcome card. Text: regions.<id>.{name,state,crop,note}. */
export const REGIONS = [
  {
    id: "punjab",
    emoji: "🌾",
    center: [75.85, 30.78],
    zoom: 11,
    preset: "agriculture",
  },
  {
    id: "godavari",
    emoji: "🌱",
    center: [81.75, 16.62],
    zoom: 11,
    preset: "ndvi",
  },
  {
    id: "vidarbha",
    emoji: "☁️",
    center: [78.13, 20.39],
    zoom: 11,
    preset: "cir",
  },
  {
    id: "nashik",
    emoji: "🍇",
    center: [73.86, 20.05],
    zoom: 12,
    preset: "natural",
  },
  {
    id: "kuttanad",
    emoji: "🛶",
    center: [76.42, 9.42],
    zoom: 12,
    preset: "ndmi",
  },
];

for (const r of REGIONS) {
  for (const field of ["name", "state", "crop", "note"]) {
    Object.defineProperty(r, field, { get: () => t(`regions.${r.id}.${field}`), enumerable: true });
  }
}
