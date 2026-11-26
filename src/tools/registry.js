import { Crosshair, Layers, Leaf, PenTool, Ruler, SplitSquareHorizontal, Sparkles } from "lucide-react";
import { ImageryPanel } from "./imagery/ImageryPanel";
import { IndicesPanel } from "./indices/IndicesPanel";
import { DrawPanel } from "./draw/DrawPanel";
import { MeasurePanel } from "./measure/MeasurePanel";
import { InspectPanel } from "./inspect/InspectPanel";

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
    id: "indices",
    label: "Crop indices",
    icon: Leaf,
    shortcut: "2",
    title: "Crop health indices",
    description: "Colour the land by vegetation vigour or moisture.",
    Panel: IndicesPanel,
  },
  {
    id: "draw",
    label: "Draw",
    icon: PenTool,
    shortcut: "3",
    title: "Draw & mark fields",
    description: "Outline fields and regions; areas update live.",
    Panel: DrawPanel,
  },
  {
    id: "measure",
    label: "Measure",
    icon: Ruler,
    shortcut: "4",
    title: "Measure",
    description: "Distances and areas, in hectares or acres.",
    Panel: MeasurePanel,
  },
  {
    id: "inspect",
    label: "Inspect pixel",
    icon: Crosshair,
    shortcut: "5",
    title: "Inspect a pixel",
    description: "Click the map to read crop health at that spot.",
    Panel: InspectPanel,
  },
  { id: "compare", label: "Compare dates", icon: SplitSquareHorizontal, soon: true },
  { id: "ai", label: "AI assistant", icon: Sparkles, soon: true },
];

export const getTool = (id) => TOOLS.find((t) => t.id === id);
