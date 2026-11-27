import { CalendarSearch, ChartArea, Crosshair, Layers, Leaf, PenTool, Ruler, Sparkles } from "lucide-react";
import { ImageryPanel } from "./imagery/ImageryPanel";
import { ScenesPanel } from "./scenes/ScenesPanel";
import { IndicesPanel } from "./indices/IndicesPanel";
import { DrawPanel } from "./draw/DrawPanel";
import { MeasurePanel } from "./measure/MeasurePanel";
import { InspectPanel } from "./inspect/InspectPanel";
import { AreaPanel } from "./area/AreaPanel";

export const TOOLS = [
  {
    id: "imagery",
    label: "Imagery",
    icon: Layers,
    shortcut: "1",
    title: "Imagery & season",
    description: "Pick a band combination and crop season.",
    Panel: ImageryPanel,
  },
  {
    id: "scenes",
    label: "Scenes & dates",
    icon: CalendarSearch,
    shortcut: "2",
    title: "Scenes & dates",
    description: "Every satellite pass over this spot. Pick a real date.",
    Panel: ScenesPanel,
  },
  {
    id: "indices",
    label: "Crop indices",
    icon: Leaf,
    shortcut: "3",
    title: "Crop health indices",
    description: "Colour the land by vegetation vigour or moisture.",
    Panel: IndicesPanel,
  },
  {
    id: "draw",
    label: "Draw",
    icon: PenTool,
    shortcut: "4",
    title: "Draw & mark fields",
    description: "Outline fields and regions; areas update live.",
    Panel: DrawPanel,
  },
  {
    id: "measure",
    label: "Measure",
    icon: Ruler,
    shortcut: "5",
    title: "Measure",
    description: "Distances and areas, in hectares or acres.",
    Panel: MeasurePanel,
  },
  {
    id: "inspect",
    label: "Inspect a field",
    icon: Crosshair,
    shortcut: "6",
    title: "Inspect a field",
    description: "Click a field: its crop-health timeline, or a single pixel.",
    Panel: InspectPanel,
  },
  {
    id: "area",
    label: "Analyse a field",
    icon: ChartArea,
    shortcut: "7",
    title: "Field analytics",
    description: "Draw or pick a field: its crop health over every pass, averaged over the whole field.",
    Panel: AreaPanel,
  },
  { id: "ai", label: "AI assistant", icon: Sparkles, soon: true },
];

export const getTool = (id) => TOOLS.find((t) => t.id === id);
