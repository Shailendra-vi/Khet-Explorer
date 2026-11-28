import { useEffect, useMemo, useRef } from "react";
import { useAppStore } from "@/store/useAppStore";
import { useTranslation } from "react-i18next";
import { formatDate } from "@/lib/format";
import { filterScenes, pickScene, stepScene, useScenesStore } from "./scenes";
import { SatBadge, cloudColor } from "./SceneCard";
import { cn } from "@/lib/utils";

/** Month-grouped list of scenes (the "list" timeline view). */
export function SceneList() {
  const { t, i18n } = useTranslation();
  const scenes = useScenesStore((s) => s.scenes);
  const filter = useAppStore((s) => s.sceneFilter);
  const selected = useAppStore((s) => s.scene?.name);
  const ref = useRef(null);

  const groups = useMemo(() => {
    const out = [];
    for (const s of filterScenes(scenes, filter)) {
      const key = formatDate(s.date, { month: "long", year: "numeric" });
      if (out.at(-1)?.key !== key) out.push({ key, items: [] });
      out.at(-1).items.push(s);
    }
    return out;
  }, [scenes, filter, i18n.resolvedLanguage]);

  // Keep the selected row in view
  useEffect(() => {
    ref.current?.querySelector("[data-selected=true]")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [selected]);

  if (!scenes.length) return null;

  return (
    <div
      ref={ref}
      tabIndex={0}
      aria-label={t("scenesPanel.listAria")}
      onKeyDown={(e) => {
        if (e.key === "ArrowUp") (e.preventDefault(), stepScene(+1));
        if (e.key === "ArrowDown") (e.preventDefault(), stepScene(-1));
      }}
      className="space-y-4 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-teal-glow"
    >
      {groups.map((g) => (
        <div key={g.key}>
          <p className="sticky top-0 z-10 -mx-1 mb-1.5 bg-ink-850/95 px-1 py-1 text-[11px] font-semibold text-white/50 backdrop-blur">{g.key}</p>
          <ul className="space-y-1">
            {g.items.map((s) => {
              const isSel = s.name === selected;
              const d = new Date(s.date);
              return (
                <li key={s.name}>
                  <button
                    data-selected={isSel}
                    onClick={() => pickScene(s)}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left outline-none ring-1 transition focus-visible:ring-2 focus-visible:ring-teal-glow",
                      isSel ? "bg-leaf-300/10 ring-leaf-300/50" : "ring-transparent hover:bg-white/[0.05]",
                      !s.matches && !isSel && "opacity-35",
                    )}
                  >
                    <span className="w-9 text-center">
                      <span className="block text-base font-semibold leading-none text-white">{d.getDate()}</span>
                      <span className="text-[10px] uppercase text-white/40">{formatDate(s.date, { weekday: "short" })}</span>
                    </span>
                    <span className="flex min-w-0 flex-1 items-center gap-2">
                      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                        <span className="block h-full rounded-full" style={{ width: `${Math.max(3, s.cloud * 100)}%`, background: cloudColor(s.cloud) }} />
                      </span>
                      <span className="w-9 text-right font-mono text-[11px] tabular-nums text-white/70">{Math.round(s.cloud * 100)}%</span>
                    </span>
                    <SatBadge satellite={s.satellite} />
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}
