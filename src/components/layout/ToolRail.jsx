import { useEffect } from "react";
import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import { TOOLS } from "@/tools/registry";
import { Tooltip } from "@/components/ui/Tooltip";
import { useAppStore } from "@/store/useAppStore";
import { cn } from "@/lib/utils";
import { useDrawStore } from "@/tools/draw/sketch";

function RailButton({ tool, active, onClick, orientation }) {
  const { t } = useTranslation();
  const Icon = tool.icon;
  const label = t(`tools.${tool.id}.label`);
  return (
    <Tooltip label={tool.soon ? t("rail.comingSoon", { tool: label }) : label} shortcut={tool.shortcut} side={orientation === "vertical" ? "right" : "top"}>
      <button
        onClick={onClick}
        disabled={tool.soon}
        aria-pressed={active}
        aria-label={label}
        className={cn(
          "relative grid h-11 w-11 place-items-center rounded-xl outline-none transition-colors focus-visible:ring-2 focus-visible:ring-teal-glow",
          active ? "text-ink-950" : "text-white/65 hover:bg-white/[0.07] hover:text-white",
          tool.soon && "cursor-not-allowed opacity-35 hover:bg-transparent hover:text-white/65",
        )}
      >
        {active && (
          <motion.span
            layoutId={`rail-active-${orientation}`}
            className="absolute inset-0 rounded-xl bg-gradient-to-br from-leaf-300 to-teal-glow shadow-glow"
            transition={{ type: "spring", stiffness: 480, damping: 36 }}
          />
        )}
        <Icon className="relative z-10 h-5 w-5" strokeWidth={active ? 2.2 : 1.8} />
        {tool.soon && (
          <span className="absolute -right-0.5 -top-0.5 z-10 rounded-full bg-sun-400 px-1 text-[8px] font-bold uppercase leading-[13px] text-ink-950">
            {t("rail.soon")}
          </span>
        )}
      </button>
    </Tooltip>
  );
}

export function ToolRail() {
  const { t } = useTranslation();
  const phase = useAppStore((s) => s.phase);
  const activeTool = useAppStore((s) => s.activeTool);
  const toggleTool = useAppStore((s) => s.toggleTool);
  const setTool = useAppStore((s) => s.setTool);
  const visible = phase !== "loading";

  // Keyboard shortcuts 1–5, Esc closes the panel
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest?.("input, textarea, select, [contenteditable]")) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (useAppStore.getState().tourStep != null) return;
      // Esc first cancels an in-progress sketch (handled by ArcGIS); only then closes the panel.
      if (e.key === "Escape") return useDrawStore.getState().creating ? undefined : setTool(null);
      if (e.key === "v" || e.key === "V") return useAppStore.getState().toggleImagery();
      const tool = TOOLS.find((t) => t.shortcut === e.key && !t.soon);
      if (tool) toggleTool(tool.id);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggleTool, setTool]);

  const main = TOOLS.filter((t) => !t.soon);
  const soon = TOOLS.filter((t) => t.soon);

  return (
    <>
      {/* Desktop: vertical rail */}
      <motion.nav
        data-tour="rail"
        aria-label={t("rail.tools")}
        initial={{ opacity: 0, x: -20 }}
        animate={visible ? { opacity: 1, x: 0 } : {}}
        transition={{ duration: 0.6, delay: 0.55, ease: [0.2, 0.8, 0.2, 1] }}
        className="glass absolute left-3 top-[76px] z-30 hidden flex-col items-center gap-1 rounded-2xl p-1.5 md:flex"
      >
        {main.map((t) => (
          <RailButton key={t.id} tool={t} active={activeTool === t.id} onClick={() => toggleTool(t.id)} orientation="vertical" />
        ))}
        <div className="my-1 h-px w-7 bg-white/10" />
        {soon.map((t) => (
          <RailButton key={t.id} tool={t} active={false} orientation="vertical" />
        ))}
      </motion.nav>

      {/* Mobile: bottom tab bar */}
      <motion.nav
        aria-label={t("rail.tools")}
        initial={{ opacity: 0, y: 20 }}
        animate={visible ? { opacity: 1, y: 0 } : {}}
        transition={{ duration: 0.5, delay: 0.5 }}
        className="glass absolute inset-x-2 bottom-[calc(env(safe-area-inset-bottom,0px)+22px)] z-40 flex justify-between rounded-2xl p-1.5 md:hidden"
      >
        {main.map((t) => (
          <RailButton key={t.id} tool={t} active={activeTool === t.id} onClick={() => toggleTool(t.id)} orientation="horizontal" />
        ))}
      </motion.nav>
    </>
  );
}
