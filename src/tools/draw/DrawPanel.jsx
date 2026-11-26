import { useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Circle, MapPin, MousePointerClick, Pentagon, Redo2, Spline, Square, Trash2, Undo2 } from "lucide-react";
import { useMapView } from "@/map/MapContext";
import { useAppStore } from "@/store/useAppStore";
import { Segmented } from "@/components/ui/Segmented";
import { Tooltip } from "@/components/ui/Tooltip";
import { Hint, PanelSection } from "@/components/ui/PanelSection";
import { formatArea, formatLength } from "@/lib/format";
import { cn } from "@/lib/utils";
import { cancelSketch, clearAll, deleteShape, getSketch, redo, selectShape, startCreate, undo, useDrawStore } from "./sketch";

const CREATE_TOOLS = [
  { id: "polygon", label: "Field", icon: Pentagon, hint: "Click to add corners, double-click to finish." },
  { id: "rectangle", label: "Rectangle", icon: Square, hint: "Click and drag to draw a rectangle." },
  { id: "circle", label: "Circle", icon: Circle, hint: "Click and drag from the centre." },
  { id: "polyline", label: "Line", icon: Spline, hint: "Click to add points, double-click to finish." },
  { id: "point", label: "Point", icon: MapPin, hint: "Click once to drop a marker." },
];

const AREA_OPTIONS = [
  { value: "ha", label: "ha" },
  { value: "acre", label: "acres" },
  { value: "km2", label: "km²" },
];

const TYPE_ICON = { polygon: Pentagon, polyline: Spline, point: MapPin };

export function DrawPanel() {
  const view = useMapView();
  const { creating, live, shapes, selected, canUndo, canRedo } = useDrawStore();
  const areaUnit = useAppStore((s) => s.areaUnit);
  const setAreaUnit = useAppStore((s) => s.setAreaUnit);
  const lengthUnit = useAppStore((s) => s.lengthUnit);

  useEffect(() => {
    if (view) getSketch(view);
    return () => cancelSketch(); // leaving the panel stops drawing, keeps the shapes
  }, [view]);

  const activeHint = CREATE_TOOLS.find((t) => t.id === creating)?.hint;
  const totalArea = shapes.reduce((sum, s) => sum + (s.area ?? 0), 0);

  return (
    <div className="space-y-7">
      <PanelSection title="Draw">
        <div className="grid grid-cols-5 gap-1.5">
          {CREATE_TOOLS.map((t) => {
            const Icon = t.icon;
            const active = creating === t.id;
            return (
              <button
                key={t.id}
                disabled={!view}
                onClick={() => (active ? cancelSketch() : startCreate(view, t.id))}
                aria-pressed={active}
                className={cn(
                  "flex flex-col items-center gap-1.5 rounded-xl py-2.5 text-[10px] font-medium outline-none ring-1 transition focus-visible:ring-2 focus-visible:ring-teal-glow active:scale-95",
                  active ? "bg-leaf-300 text-ink-950 ring-leaf-300" : "text-white/70 ring-white/10 hover:bg-white/[0.06] hover:text-white",
                )}
              >
                <Icon className="h-[18px] w-[18px]" />
                {t.label}
              </button>
            );
          })}
        </div>

        <AnimatePresence initial={false}>
          {creating && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="rounded-xl bg-leaf-300/[0.07] p-3 ring-1 ring-leaf-300/25">
                <p className="flex items-center gap-2 text-xs text-leaf-300">
                  <MousePointerClick className="h-3.5 w-3.5" /> {activeHint}
                </p>
                {live && (live.area != null || live.length != null) && (
                  <p className="mt-2 font-mono text-lg font-semibold tabular-nums text-white">
                    {live.area != null ? formatArea(live.area, areaUnit) : formatLength(live.length, lengthUnit)}
                  </p>
                )}
                <p className="mt-1 text-[10px] text-white/40">Press Esc to cancel.</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </PanelSection>

      <PanelSection
        title={`Your shapes${shapes.length ? ` · ${shapes.length}` : ""}`}
        aside={<Segmented options={AREA_OPTIONS} value={areaUnit} onChange={setAreaUnit} />}
      >
        {shapes.length === 0 ? (
          <div className="grid place-items-center rounded-2xl border border-dashed border-white/10 px-6 py-8 text-center">
            <Pentagon className="mb-2 h-6 w-6 text-white/25" />
            <p className="text-xs text-white/50">No shapes yet. Outline a field to see its area in hectares or acres.</p>
          </div>
        ) : (
          <>
            <ul className="space-y-1.5">
              <AnimatePresence initial={false}>
                {shapes.map((s) => {
                  const Icon = TYPE_ICON[s.type] ?? MapPin;
                  const isSel = selected.includes(s.id);
                  return (
                    <motion.li
                      key={s.id}
                      layout
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 10 }}
                      className={cn(
                        "group flex items-center gap-3 rounded-xl px-3 py-2 ring-1 transition",
                        isSel ? "bg-leaf-300/[0.08] ring-leaf-300/40" : "ring-white/[0.07] hover:bg-white/[0.04]",
                      )}
                    >
                      <button onClick={() => selectShape(view, s.id)} className="flex min-w-0 flex-1 items-center gap-3 text-left outline-none">
                        <Icon className="h-4 w-4 shrink-0 text-leaf-300" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13px] font-medium text-white">{s.name}</span>
                          <span className="block font-mono text-[11px] tabular-nums text-white/50">
                            {s.type === "polygon" && `${formatArea(s.area, areaUnit)} · ${formatLength(s.perimeter, lengthUnit)} edge`}
                            {s.type === "polyline" && formatLength(s.length, lengthUnit)}
                            {s.type === "point" && "Marker"}
                          </span>
                        </span>
                      </button>
                      <button
                        onClick={() => deleteShape(s.id)}
                        aria-label={`Delete ${s.name}`}
                        className="grid h-7 w-7 place-items-center rounded-lg text-white/35 opacity-0 outline-none transition hover:bg-red-500/15 hover:text-red-300 focus-visible:opacity-100 group-hover:opacity-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </motion.li>
                  );
                })}
              </AnimatePresence>
            </ul>
            {totalArea > 0 && (
              <div className="flex items-center justify-between rounded-xl bg-white/[0.04] px-3 py-2.5 text-xs">
                <span className="text-white/55">Total field area</span>
                <span className="font-mono font-semibold tabular-nums text-white">{formatArea(totalArea, areaUnit)}</span>
              </div>
            )}
          </>
        )}

        <div className="flex gap-1.5">
          <Tooltip label="Undo" side="top">
            <button onClick={undo} disabled={!canUndo} aria-label="Undo" className="grid h-9 w-9 place-items-center rounded-lg text-white/70 ring-1 ring-white/10 outline-none transition hover:bg-white/[0.06] disabled:opacity-30">
              <Undo2 className="h-4 w-4" />
            </button>
          </Tooltip>
          <Tooltip label="Redo" side="top">
            <button onClick={redo} disabled={!canRedo} aria-label="Redo" className="grid h-9 w-9 place-items-center rounded-lg text-white/70 ring-1 ring-white/10 outline-none transition hover:bg-white/[0.06] disabled:opacity-30">
              <Redo2 className="h-4 w-4" />
            </button>
          </Tooltip>
          <button
            onClick={clearAll}
            disabled={!shapes.length}
            className="ml-auto flex items-center gap-1.5 rounded-lg px-3 text-xs text-white/60 ring-1 ring-white/10 outline-none transition hover:bg-red-500/10 hover:text-red-300 disabled:opacity-30"
          >
            <Trash2 className="h-3.5 w-3.5" /> Clear all
          </button>
        </div>
      </PanelSection>

      <Hint icon={MousePointerClick}>
        Click a shape in the list to zoom to it and edit its corners. Soon you'll be able to run crop-health analysis over any
        field you draw.
      </Hint>
    </div>
  );
}
