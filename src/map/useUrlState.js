import { useEffect, useState } from "react";
import { watch } from "@arcgis/core/core/reactiveUtils.js";
import { useAppStore } from "@/store/useAppStore";
import { buildUrl, initialUrl } from "@/lib/urlState";
import { getItems } from "@/lib/planetary";
import { selectSceneByName } from "@/tools/scenes/scenes";
import { getTool } from "@/tools/registry";
import i18n, { t } from "@/i18n";

/** Write the current state to the address bar now (used before copying a link). */
export function writeUrlNow(view) {
  if (!view?.center) return;
  const url = buildUrl(view, useAppStore.getState());
  if (url !== `${window.location.pathname}${window.location.search}${window.location.hash}`) window.history.replaceState(null, "", url);
}

/**
 * 1. Once the intro has landed, restore what a shared link asked for (tool, inspected spot,
 *    locked pass / chart date / compare pair). Preset, season and imagery on/off are already
 *    seeded into the store at startup; the camera target is handled by useIntro.
 * 2. Then keep the URL in sync (debounced 250 ms, history.replaceState so Back isn't flooded).
 */
export function useUrlState(view) {
  const phase = useAppStore((s) => s.phase);
  const [restored, setRestored] = useState(false);

  useEffect(() => {
    if (!view || phase !== "ready" || restored) return;
    let cancelled = false;
    (async () => {
      const u = initialUrl;
      const st = useAppStore.getState();
      if (u.inspect) st.setInspectAt(u.inspect);
      const tool = u.tool && getTool(u.tool);
      if (tool && !tool.soon) st.setTool(tool.id);
      try {
        if (u.compare) {
          const [left, right] = await getItems(u.compare);
          if (left && right) useAppStore.setState({ compare: { left, right, target: "right" }, imageryVisible: true });
        } else if (u.pc) {
          const [item] = await getItems([u.pc]);
          if (item) st.showPcImage(item);
        } else if (u.scene && !(await selectSceneByName(u.scene))) {
          st.showToast(t("share.passGone"), "warn");
        }
      } catch (err) {
        console.warn("Couldn't restore the shared dates", err);
      }
      if (!u.imagery) useAppStore.setState({ imageryVisible: false }); // picking a date turns imagery on; respect the link
      if (!cancelled) setRestored(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [view, phase, restored]);

  useEffect(() => {
    if (!view || !restored) return;
    let timer = 0;
    const write = () => {
      clearTimeout(timer);
      timer = setTimeout(() => writeUrlNow(view), 250);
    };
    const moved = watch(
      () => view.stationary,
      (stationary) => stationary && write(),
    );
    // Only the fields that go into the URL (the store also holds fast-changing things like the cursor)
    const key = (s) => [s.presetId, s.seasonId, s.imageryVisible, s.activeTool, s.inspectAt, s.scene, s.compare];
    const unsub = useAppStore.subscribe((s, prev) => {
      const a = key(s);
      const b = key(prev);
      if (a.some((v, i) => v !== b[i])) write();
    });
    i18n.on("languageChanged", write);
    write();
    return () => {
      clearTimeout(timer);
      moved.remove();
      unsub();
      i18n.off("languageChanged", write);
    };
  }, [view, restored]);
}
