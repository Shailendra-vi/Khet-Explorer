import "@arcgis/map-components/components/arcgis-map";
import { map } from "./engine";
import { INTRO_START } from "@/config/regions";

// Stable references: React re-applies custom-element properties whose identity changes.
const START_CENTER = INTRO_START.center;
const START_ZOOM = INTRO_START.zoom;

/**
 * Bare ArcGIS map host. No ArcGIS UI: every control is our own React component.
 * `onReady(view, element)` fires once the MapView is ready.
 */
export function MapHost({ onReady }) {
  const handleReady = (event) => {
    const el = event.target;
    if (el.ready && el.view) onReady?.(el.view, el);
  };

  return (
    <arcgis-map
      map={map}
      center={START_CENTER}
      zoom={START_ZOOM}
      popupDisabled
      attributionMode="dark"
      onarcgisViewReadyChange={handleReady}
    />
  );
}
