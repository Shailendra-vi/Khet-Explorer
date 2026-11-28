# Khet Explorer

**Explore India's farmland from space.** Khet Explorer ("khet" means farm field) is an interactive web map for browsing and analysing **Sentinel-2** satellite imagery, with a focus on agriculture across India and its cropping seasons: Kharif, Rabi and Zaid.

**▶ Try it live: [khet-explorer.vercel.app](https://khet-explorer.vercel.app/)**. It runs in the browser, with no sign-up.

<p align="center">
  <a href="https://khet-explorer.vercel.app/">
    <img src=".github/assets/khet-explorer-demo.gif" alt="Khet Explorer demo: switching to the NDVI crop-health view over Punjab, clicking a field to chart its crop-health timeline, showing a past date on the map, comparing two dates with a split view, and mapping vigour zones and change inside a drawn field" width="900">
  </a>
</p>

## Features

- **Opening sequence**: the map flies in from a wide view to India while the imagery fades in. A welcome card offers quick-start farming regions and a guided tour.
- **Imagery presets**: Natural colour, Agriculture (B11·B8·B2), Colour infrared and Short-wave infrared.
- **Crop health indices**: NDVI (vegetation vigour) and NDMI (crop moisture), each with a colour legend.
- **Crop seasons**: shows the clearest scene closest to the peak of Kharif, Rabi or Zaid, or the latest cloud-free view.
- **Scenes & dates**: every Sentinel-2 pass over the map centre in the last ~14 months, shown as a draggable timeline over the map or as a list. Filter by season and cloud cover, step through dates with the arrow keys, and lock the map to one real pass with its footprint and details.
- **Basemap-only mode**: remove the satellite imagery from the map with one click or the `V` key. Imagery only loads from zoom 9 in, so zoomed-out views make no imagery requests.
- **Draw**: outline fields as polygons, rectangles or circles, or add lines and points. Areas are labelled live in hectares, acres or km².
- **Measure**: distance and area, measured on the Earth's curved surface.
- **Crop-health timeline**: click any field to chart its NDVI (and optionally NDMI) from every Sentinel-2 pass over the last 1, 2 or 3 years. Cloudy dates are masked out, each season's peak is marked, and a plain-language summary describes growth, peaks and likely harvest. Readings are saved in the browser, so revisiting a field is instant. Hover the chart for dates; click a point to show that exact image on the map, then use **Current imagery** to go back.
- **Field analytics**: draw or pick a field and see its crop health over every pass for 1, 2 or 3 years, averaged over the field's cloud-free pixels, with the spread across the field (p10–p90), a season scorecard (peak, green-up and harvest dates, days green, change vs last year), up to three fields compared on one chart, CSV export, and maps inside the field: **vigour zones** (weaker / average / stronger thirds) and **NDVI change** between two dates.
- **Split compare**: pick two dates on the chart and drag the divider on the map to compare them side by side.
- **Inspect pixel**: NDVI and NDMI values, a crop-health label, all 12 surface-reflectance bands, the pixel's scene classification, and the scene's date and cloud cover for any clicked spot.
- **Map controls**: zoom, back to India, my location, a compass, live cursor coordinates and the current ground resolution.
- **Share and capture**: the address bar always holds the current view (place, imagery, season or date, compare pair, tool and inspected field), so **Copy link** shares exactly what you see. **Screenshot** saves a PNG with a caption and data attribution.
- **English and Hindi (हिन्दी)**: switch from the top bar or the welcome card. Dates and numbers follow the language, the choice is remembered, and shared links open in the same language (`?lang=hi`). More Indian languages are planned.
- **Responsive**: the side panel becomes a swipeable bottom sheet on phones. Keyboard shortcuts `1`–`7` open the tools, `V` toggles the imagery and `Esc` closes the panel.

### Planned

- AI assistant for plain-language questions about the map and the data

## Tech stack

| | |
|---|---|
| Framework | [React 19](https://react.dev/) + [Vite 8](https://vite.dev/) (plain JavaScript) |
| Mapping | [ArcGIS Maps SDK for JavaScript 5.x](https://developers.arcgis.com/javascript/latest/) (`@arcgis/core`, `<arcgis-map>`) |
| Styling | [Tailwind CSS 4](https://tailwindcss.com/) |
| Animation | [Motion](https://motion.dev/) |
| State | [Zustand](https://zustand.docs.pmnd.rs/) |
| Icons | [Lucide](https://lucide.dev/) |
| Charts | [Recharts](https://recharts.org/) (lazy-loaded) |

The ArcGIS SDK is used only for the map, layers and geometry work. Every control on screen is a custom React component; none of the SDK's built-in Calcite widgets are used.

## Data sources

- **Sentinel-2 imagery**: [Esri Sentinel-2 Views](https://www.arcgis.com/home/item.html?id=fd61b9e0c69c4e14bebd50a9a968348c) image service. It contains Copernicus Sentinel-2 Level-1C data covering roughly the last 14 months, is public, and needs no API key.
- **Timelines, pixel values and dates picked on the chart**: Sentinel-2 Level-2A surface reflectance from [Microsoft Planetary Computer](https://planetarycomputer.microsoft.com/dataset/sentinel-2-l2a) (STAC search, point-value and tile APIs). Public, no key, archive from 2015. Its scene classification layer (SCL) is used to drop cloudy and shadowed dates.
- **Basemap**: Esri World Imagery and World Boundaries & Places.


## Getting started

Requirements: Node.js 20.19+ or 22.12+.

```bash
npm install
npm run dev       # start the dev server at http://localhost:5173
npm run build     # production build in dist/
npm run preview   # serve the production build locally
```

> Some styling problems only appear in production builds. Check visual changes with `npm run build && npm run preview` as well as the dev server.

## Project structure

```
src/
  App.jsx               app shell: map plus floating UI layers
  index.css             Tailwind, design tokens, glass utilities
  config/               Sentinel-2 service and presets, India regions, crop seasons
  map/                  map engine (layers), MapHost, intro sequence, map/state sync
  store/                Zustand app store
  tools/                imagery, scenes, indices, draw, measure, inspect (panel + logic each)
  components/
    layout/             TopBar, ToolRail, SidePanel, MapControls, StatusBar, Toast
    welcome/            Splash, WelcomeCard, Tour, RegionCard
    ui/                 Tooltip, Slider, Segmented control, Logo, ...
  lib/                  formatting, geometry helpers, utilities
```

Imports use the `@/` alias for `src/`.

## Attribution

Contains modified Copernicus Sentinel data 2015–2026, processed by ESA and served by Esri and Microsoft Planetary Computer. Basemap © Esri and its data contributors.

## Copyright and disclaimer

© 2026 Shailendra-vi. All rights reserved. See [LICENSE](LICENSE).

Khet Explorer is an independent project. It is not affiliated with or endorsed by ESA, the European Commission, Esri or Microsoft. Crop-health readings are estimates derived from satellite data and are provided "as is", without warranty of any kind. Do not rely on them for financial, legal, insurance or farming decisions.
