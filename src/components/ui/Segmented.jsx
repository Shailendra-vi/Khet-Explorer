import { useId } from "react";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";

/** Pill-style segmented control with a sliding highlight. */
export function Segmented({ options, value, onChange, size = "sm", className }) {
  const layoutId = useId();
  return (
    <div role="radiogroup" className={cn("inline-flex rounded-xl bg-white/5 p-1 ring-1 ring-white/10", className)}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={cn(
              "relative rounded-lg font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-teal-glow",
              size === "sm" ? "px-2.5 py-1 text-xs" : "px-3.5 py-1.5 text-sm",
              active ? "text-ink-950" : "text-white/65 hover:text-white",
            )}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                className="absolute inset-0 rounded-lg bg-leaf-300"
                transition={{ type: "spring", stiffness: 500, damping: 38 }}
              />
            )}
            <span className="relative z-10 flex items-center gap-1.5">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}
