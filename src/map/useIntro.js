import { useEffect, useRef } from "react";
import { s2Layer, fadeLayer, flyTo } from "./engine";
import { whenViewSettled } from "./useMapSync";
import { INDIA_HOME } from "@/config/regions";
import { useAppStore } from "@/store/useAppStore";
import { initialUrl, isSharedLink } from "@/lib/urlState";

/**
 * First-visit cinematic: splash → map settles → fly to India → Sentinel-2 fades in → welcome card.
 * A shared link flies to its own view instead and skips the welcome card.
 * Runs once per page load.
 */
export function useIntro(view) {
  const started = useRef(false);

  useEffect(() => {
    if (!view || started.current) return;
    started.current = true;
    const { setPhase, openWelcome, returningVisitor } = useAppStore.getState();

    (async () => {
      await whenViewSettled(view, 3500);
      setPhase("intro"); // splash fades out, map is revealed

      await new Promise((r) => setTimeout(r, 350));
      const flight = flyTo(view, initialUrl.view ?? INDIA_HOME, { duration: 2800, easing: "cubic-in-out" });
      // Imagery starts fading in during the second half of the flight.
      const fade = new Promise((r) => setTimeout(r, 1500)).then(() =>
        fadeLayer(s2Layer, useAppStore.getState().opacity, 1600),
      );
      await Promise.all([flight, fade]);
      setPhase("ready");
      if (!returningVisitor && !isSharedLink) openWelcome();
    })();
  }, [view]);
}
