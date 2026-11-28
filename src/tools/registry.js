import { CalendarSearch, ChartArea, Crosshair, Layers, Leaf, PenTool, Ruler, Sparkles } from "lucide-react";
import { ImageryPanel } from "./imagery/ImageryPanel";
import { ScenesPanel } from "./scenes/ScenesPanel";
import { IndicesPanel } from "./indices/IndicesPanel";
import { DrawPanel } from "./draw/DrawPanel";
import { MeasurePanel } from "./measure/MeasurePanel";
import { InspectPanel } from "./inspect/InspectPanel";
import { AreaPanel } from "./area/AreaPanel";

/** Rail tools. Labels, titles and descriptions live in the translation files (tools.<id>.*). */
export const TOOLS = [
  {
    id: "imagery",
    icon: Layers,
    shortcut: "1",
    Panel: ImageryPanel,
  },
  {
    id: "scenes",
    icon: CalendarSearch,
    shortcut: "2",
    Panel: ScenesPanel,
  },
  {
    id: "indices",
    icon: Leaf,
    shortcut: "3",
    Panel: IndicesPanel,
  },
  {
    id: "draw",
    icon: PenTool,
    shortcut: "4",
    Panel: DrawPanel,
  },
  {
    id: "measure",
    icon: Ruler,
    shortcut: "5",
    Panel: MeasurePanel,
  },
  {
    id: "inspect",
    icon: Crosshair,
    shortcut: "6",
    Panel: InspectPanel,
  },
  {
    id: "area",
    icon: ChartArea,
    shortcut: "7",
    Panel: AreaPanel,
  },
  { id: "ai", icon: Sparkles, soon: true },
];

export const getTool = (id) => TOOLS.find((t) => t.id === id);
