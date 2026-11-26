import { flyTo } from "./engine";
import { useAppStore } from "@/store/useAppStore";
import { REGIONS } from "@/config/regions";

/** Fly to a quick-start region and switch to its showcase rendering. */
export function goToRegion(view, regionId) {
  const region = REGIONS.find((r) => r.id === regionId);
  if (!view || !region) return;
  const { setPreset, setRegion } = useAppStore.getState();
  setRegion(region.id);
  setPreset(region.preset);
  return flyTo(view, { center: region.center, zoom: region.zoom }, { duration: 2600, easing: "cubic-in-out" });
}
