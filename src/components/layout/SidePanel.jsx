import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { getTool } from "@/tools/registry";
import { useAppStore } from "@/store/useAppStore";
import { useMediaQuery } from "@/lib/useMediaQuery";

const spring = { type: "spring", stiffness: 320, damping: 32 };

function PanelBody({ tool, onClose }) {
  const { t } = useTranslation();
  const Icon = tool.icon;
  const Panel = tool.Panel;
  return (
    <>
      <header className="flex items-start gap-3 border-b border-white/[0.06] px-5 pb-4 pt-5">
        <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-leaf-300/20 to-teal-glow/20 text-leaf-300 ring-1 ring-leaf-300/25">
          <Icon className="h-[18px] w-[18px]" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-[15px] font-semibold text-white">{t(`tools.${tool.id}.title`)}</h2>
          <p className="text-xs text-white/50">{t(`tools.${tool.id}.description`)}</p>
        </div>
        <button
          onClick={onClose}
          className="grid h-8 w-8 place-items-center rounded-lg text-white/50 outline-none transition hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-teal-glow"
          aria-label={t("common.closePanel")}
        >
          <X className="h-4 w-4" />
        </button>
      </header>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={tool.id}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.18 }}
          className="scrollbar-thin min-h-0 flex-1 overflow-y-auto px-5 py-5"
        >
          <Panel />
        </motion.div>
      </AnimatePresence>
    </>
  );
}

export function SidePanel() {
  const { t } = useTranslation();
  const activeTool = useAppStore((s) => s.activeTool);
  const setTool = useAppStore((s) => s.setTool);
  const tool = activeTool ? getTool(activeTool) : null;
  const desktop = useMediaQuery("(min-width: 768px)");
  const close = () => setTool(null);

  if (desktop) {
    return (
      <AnimatePresence>
        {tool && (
          <motion.aside
            key="panel"
            initial={{ opacity: 0, x: -24, scale: 0.98 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: -24, scale: 0.98 }}
            transition={spring}
            className="glass absolute bottom-12 left-[76px] top-[76px] z-20 flex w-[360px] origin-left flex-col overflow-hidden rounded-panel"
            aria-label={t(`tools.${tool.id}.title`)}
          >
            <PanelBody tool={tool} onClose={close} />
          </motion.aside>
        )}
      </AnimatePresence>
    );
  }

  // Mobile: draggable bottom sheet above the tab bar
  return (
    <AnimatePresence>
      {tool && (
        <motion.aside
          key="sheet"
          initial={{ y: "100%" }}
          animate={{ y: 0 }}
          exit={{ y: "100%" }}
          transition={spring}
          drag="y"
          dragConstraints={{ top: 0, bottom: 0 }}
          dragElastic={{ top: 0, bottom: 0.6 }}
          onDragEnd={(_, info) => {
            if (info.offset.y > 120 || info.velocity.y > 600) close();
          }}
          className="glass absolute inset-x-0 bottom-0 z-30 flex max-h-[62dvh] flex-col rounded-t-sheet pb-[calc(env(safe-area-inset-bottom,0px)+84px)]"
          aria-label={t(`tools.${tool.id}.title`)}
        >
          <div className="flex justify-center pt-2.5">
            <span className="h-1.5 w-10 rounded-full bg-white/25" />
          </div>
          <PanelBody tool={tool} onClose={close} />
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
