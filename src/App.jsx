import { useMemo, useRef, useState } from "react";
import { TimelineStrip } from "@/tools/scenes/TimelineStrip";
import { useSceneFootprint, useSceneQuery } from "@/tools/scenes/scenes";
import { motion } from "motion/react";
import { MapHost } from "@/map/MapHost";
import { MapContext } from "@/map/MapContext";
import { useMapSync } from "@/map/useMapSync";
import { useIntro } from "@/map/useIntro";
import { usePcImagery } from "@/map/pcImagery";
import { useUrlState } from "@/map/useUrlState";
import { CompareDivider } from "@/components/layout/CompareDivider";
import { ZoomHint } from "@/components/layout/ZoomHint";
import { useAppStore } from "@/store/useAppStore";
import { Splash } from "@/components/welcome/Splash";
import { WelcomeCard } from "@/components/welcome/WelcomeCard";
import { RegionCard } from "@/components/welcome/RegionCard";
import { Tour } from "@/components/welcome/Tour";
import { TopBar } from "@/components/layout/TopBar";
import { ToolRail } from "@/components/layout/ToolRail";
import { SidePanel } from "@/components/layout/SidePanel";
import { MapControls } from "@/components/layout/MapControls";
import { StatusBar } from "@/components/layout/StatusBar";
import { Toast } from "@/components/layout/Toast";

export function App() {
  const [ctx, setCtx] = useState({ view: null, element: null });
  const phase = useAppStore((s) => s.phase);
  const value = useMemo(() => ctx, [ctx]);

  const boundsRef = useRef(null);

  useMapSync(ctx.view);
  useIntro(ctx.view);
  useSceneQuery(ctx.view);
  useSceneFootprint();
  usePcImagery(ctx.view);
  useUrlState(ctx.view);

  return (
    <MapContext.Provider value={value}>
      <main ref={boundsRef} className="relative h-dvh w-full overflow-hidden bg-ink-950">
        {/* Map: blurred and slightly zoomed until the intro reveals it */}
        <motion.div
          className="absolute inset-0"
          initial={{ opacity: 0, scale: 1.06, filter: "blur(10px)" }}
          animate={phase === "loading" ? {} : { opacity: 1, scale: 1, filter: "blur(0px)" }}
          transition={{ duration: 1.6, ease: [0.2, 0.8, 0.2, 1] }}
        >
          <MapHost onReady={(view, element) => setCtx({ view, element })} />
        </motion.div>

        {/* Vignette keeps floating UI legible over bright imagery */}
        <div className="pointer-events-none absolute inset-0 z-10 bg-[radial-gradient(120%_90%_at_50%_50%,transparent_55%,rgba(7,9,13,0.55)_100%)]" />

        <CompareDivider />

        <TopBar />
        <ZoomHint />
        <ToolRail />
        <SidePanel />
        <MapControls />
        <StatusBar />
        <TimelineStrip boundsRef={boundsRef} />
        <RegionCard />
        <WelcomeCard />
        <Toast />
        <Tour />
        <Splash />
      </main>
    </MapContext.Provider>
  );
}
