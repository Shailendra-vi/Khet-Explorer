import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { House, LocateFixed, Minus, Navigation2, Plus } from "lucide-react";
import { watch } from "@arcgis/core/core/reactiveUtils.js";
import Graphic from "@arcgis/core/Graphic.js";
import { useMapView } from "@/map/MapContext";
import { flyTo, markerLayer } from "@/map/engine";
import { INDIA_HOME } from "@/config/regions";
import { Tooltip } from "@/components/ui/Tooltip";
import { useAppStore } from "@/store/useAppStore";
import { cn } from "@/lib/utils";

function CtrlButton({ label, onClick, disabled, children, className }) {
  return (
    <Tooltip label={label} side="left">
      <button
        onClick={onClick}
        disabled={disabled}
        aria-label={label}
        className={cn(
          "grid h-10 w-10 place-items-center text-white/75 outline-none transition hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-glow active:scale-95 disabled:pointer-events-none disabled:opacity-30",
          className,
        )}
      >
        {children}
      </button>
    </Tooltip>
  );
}

export function MapControls() {
  const view = useMapView();
  const phase = useAppStore((s) => s.phase);
  const showToast = useAppStore((s) => s.showToast);
  const [state, setState] = useState({ zin: true, zout: true, rotation: 0 });
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    if (!view) return;
    const h = watch(
      () => [view.constraints.maxZoom > view.zoom, view.constraints.minZoom < view.zoom, view.rotation],
      ([zin, zout, rotation]) => setState({ zin, zout, rotation }),
      { initial: true },
    );
    return () => h.remove();
  }, [view]);

  const locate = () => {
    if (!navigator.geolocation) return showToast("Location isn't available in this browser.", "warn");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false);
        const point = { type: "point", longitude: coords.longitude, latitude: coords.latitude };
        markerLayer.graphics.removeMany(markerLayer.graphics.filter((g) => g.attributes?.kind === "locate"));
        markerLayer.add(
          new Graphic({
            geometry: point,
            attributes: { kind: "locate" },
            symbol: { type: "simple-marker", color: [34, 211, 238, 1], size: 12, outline: { color: [255, 255, 255, 1], width: 2.5 } },
          }),
        );
        flyTo(view, { target: point, zoom: 14 }, { duration: 1600 });
      },
      () => {
        setLocating(false);
        showToast("Couldn't get your location — permission denied or unavailable.", "warn");
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const rotated = Math.abs(state.rotation) > 0.5;

  return (
    <motion.div
      data-tour="controls"
      initial={{ opacity: 0, x: 20 }}
      animate={phase !== "loading" ? { opacity: 1, x: 0 } : {}}
      transition={{ duration: 0.6, delay: 0.65, ease: [0.2, 0.8, 0.2, 1] }}
      className="absolute right-3 top-1/2 z-20 hidden -translate-y-1/2 flex-col gap-2 md:flex"
    >
      <div className="glass flex flex-col overflow-hidden rounded-2xl">
        <CtrlButton label="Zoom in" disabled={!view || !state.zin} onClick={() => flyTo(view, { zoom: Math.round(view.zoom) + 1 }, { duration: 350, easing: "ease-out" })}>
          <Plus className="h-[18px] w-[18px]" />
        </CtrlButton>
        <div className="mx-2 h-px bg-white/10" />
        <CtrlButton label="Zoom out" disabled={!view || !state.zout} onClick={() => flyTo(view, { zoom: Math.round(view.zoom) - 1 }, { duration: 350, easing: "ease-out" })}>
          <Minus className="h-[18px] w-[18px]" />
        </CtrlButton>
      </div>
      <div className="glass flex flex-col overflow-hidden rounded-2xl">
        <CtrlButton label="Back to India" disabled={!view} onClick={() => flyTo(view, { ...INDIA_HOME, rotation: 0 }, { duration: 1800 })}>
          <House className="h-[18px] w-[18px]" />
        </CtrlButton>
        <div className="mx-2 h-px bg-white/10" />
        <CtrlButton label="My location" disabled={!view} onClick={locate}>
          <LocateFixed className={cn("h-[18px] w-[18px]", locating && "animate-spin text-teal-glow")} />
        </CtrlButton>
      </div>
      <AnimatePresence>
        {rotated && (
          <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }} className="glass overflow-hidden rounded-2xl">
            <CtrlButton label="Reset north" onClick={() => flyTo(view, { rotation: 0 }, { duration: 500 })}>
              <Navigation2 className="h-[18px] w-[18px] text-sun-400" style={{ transform: `rotate(${-state.rotation}deg)` }} />
            </CtrlButton>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
