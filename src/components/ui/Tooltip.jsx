import { useId, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { cn } from "@/lib/utils";

const OFFSETS = {
  right: { wrap: "left-full top-1/2 -translate-y-1/2 ml-3", from: { opacity: 0, x: -6 } },
  left: { wrap: "right-full top-1/2 -translate-y-1/2 mr-3", from: { opacity: 0, x: 6 } },
  bottom: { wrap: "top-full left-1/2 -translate-x-1/2 mt-2", from: { opacity: 0, y: -4 } },
  top: { wrap: "bottom-full left-1/2 -translate-x-1/2 mb-2", from: { opacity: 0, y: 4 } },
};

/** Lightweight hover/focus tooltip. */
export function Tooltip({ label, shortcut, side = "right", children, className }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const o = OFFSETS[side];

  return (
    <div
      className={cn("relative", className)}
      onPointerEnter={() => setOpen(true)}
      onPointerLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
      aria-describedby={open ? id : undefined}
    >
      {children}
      <AnimatePresence>
        {open && label && (
          <motion.div
            id={id}
            role="tooltip"
            initial={o.from}
            animate={{ opacity: 1, x: 0, y: 0 }}
            exit={o.from}
            transition={{ duration: 0.14 }}
            className={cn(
              "pointer-events-none absolute z-50 flex items-center gap-2 whitespace-nowrap rounded-lg bg-ink-950/95 px-2.5 py-1.5 text-xs font-medium text-white shadow-panel",
              o.wrap,
            )}
          >
            {label}
            {shortcut && (
              <kbd className="rounded border border-white/15 bg-white/5 px-1.5 font-sans text-[10px] text-white/60">
                {shortcut}
              </kbd>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
