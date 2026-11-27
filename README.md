# Khet Explorer

**Explore India's farmland from space.** Khet Explorer ("khet" means farm field) is an interactive web map for browsing and analysing **Sentinel-2** satellite imagery, with a focus on agriculture across India and its cropping seasons: Kharif, Rabi and Zaid.

## Features

- **Opening sequence**: the map flies in from a wide view to India while the imagery fades in. A welcome card offers quick-start farming regions and a guided tour.
- **Imagery presets**: Natural colour, Agriculture (B11·B8·B2), Colour infrared and Short-wave infrared.
- **Crop health indices**: NDVI (vegetation vigour) and NDMI (crop moisture), each with a colour legend.
- **Crop seasons**: shows the clearest scene closest to the peak of Kharif, Rabi or Zaid, or the latest cloud-free view.
- **Scenes & dates**: every Sentinel-2 pass over the map centre in the last ~14 months, shown as a draggable timeline over the map or as a list. Filter by season and cloud cover, step through dates with the arrow keys, and lock the map to one real pass with its footprint and details.
- **Basemap-only mode**: hide the satellite imagery with one click or the `V` key.
- **Draw**: outline fields as polygons, rectangles or circles, or add lines and points. Areas are labelled live in hectares, acres or km².
- **Measure**: distance and area, measured on the Earth's curved surface.
- **Inspect pixel**: click anywhere to get NDVI and NDMI values, a crop-health label, all 13 band values, and the scene's date and cloud cover.
- **Map controls**: zoom, back to India, my location, a compass, live cursor coordinates and the current ground resolution.
- **Responsive**: the side panel becomes a swipeable bottom sheet on phones. Keyboard shortcuts `1`–`6` open the tools, `V` toggles the imagery and `Esc` closes the panel.

### Planned

- Crop-health (NDVI) timeline for any clicked field
- Swipe to compare two dates
- Crop-health statistics and charts for a selected area, by season or year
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

The ArcGIS SDK is used only for the map, layers and geometry work. Every control on screen is a custom React component; none of the SDK's built-in Calcite widgets are used.

## Data sources

- **Sentinel-2 imagery**: [Esri Sentinel-2 Views](https://www.arcgis.com/home/item.html?id=fd61b9e0c69c4e14bebd50a9a968348c) image service. It contains Copernicus Sentinel-2 Level-1C data covering roughly the last 14 months, is public, and needs no API key.
- **Basemap**: Esri World Imagery and World Boundaries & Places.

> Values shown by the inspect tool come from top-of-atmosphere (Level-1C) imagery, so treat them as estimates, not calibrated surface reflectance.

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

Contains modified Copernicus Sentinel data, processed by ESA and served by Esri. Basemap © Esri and its data contributors.
