/** Home view: all of India. */
export const INDIA_HOME = { center: [80.5, 22.5], zoom: 5 };

/** Starting camera for the intro fly-in (wide, west of India). */
export const INTRO_START = { center: [62, 14], zoom: 3 };

/** Quick-start agricultural regions shown on the welcome card. */
export const REGIONS = [
  {
    id: "punjab",
    name: "Punjab wheat belt",
    state: "Punjab",
    crop: "Wheat · Rice",
    emoji: "🌾",
    center: [75.85, 30.78],
    zoom: 11,
    preset: "agriculture",
    note: "India's breadbasket: a patchwork of wheat (Rabi) and paddy (Kharif) fields.",
  },
  {
    id: "godavari",
    name: "Godavari–Krishna delta",
    state: "Andhra Pradesh",
    crop: "Paddy",
    emoji: "🌱",
    center: [81.75, 16.62],
    zoom: 11,
    preset: "ndvi",
    note: "Canal-fed rice bowl of the south, with aquaculture ponds along the coast.",
  },
  {
    id: "vidarbha",
    name: "Vidarbha cotton",
    state: "Maharashtra",
    crop: "Cotton · Soybean",
    emoji: "☁️",
    center: [78.13, 20.39],
    zoom: 11,
    preset: "cir",
    note: "Rain-fed black-soil cotton country. Crop health tracks the monsoon closely.",
  },
  {
    id: "nashik",
    name: "Nashik vineyards",
    state: "Maharashtra",
    crop: "Grapes · Onion",
    emoji: "🍇",
    center: [73.86, 20.05],
    zoom: 12,
    preset: "natural",
    note: "India's grape capital. Orchards and onion fields around the Godavari's source.",
  },
  {
    id: "kuttanad",
    name: "Kuttanad backwaters",
    state: "Kerala",
    crop: "Paddy below sea level",
    emoji: "🛶",
    center: [76.42, 9.42],
    zoom: 12,
    preset: "ndmi",
    note: "Farming below sea level: paddy polders laced with backwater canals.",
  },
];
