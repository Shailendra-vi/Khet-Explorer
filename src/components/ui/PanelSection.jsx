import { cn } from "@/lib/utils";

export function PanelSection({ title, aside, children, className }) {
  return (
    <section className={cn("space-y-3", className)}>
      {(title || aside) && (
        <div className="flex items-center justify-between">
          {title && <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/45">{title}</h3>}
          {aside}
        </div>
      )}
      {children}
    </section>
  );
}

export function Hint({ icon: Icon, children, className }) {
  return (
    <div className={cn("flex gap-2.5 rounded-xl bg-white/[0.04] p-3 text-xs leading-relaxed text-white/60 ring-1 ring-white/5", className)}>
      {Icon && <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-leaf-400" />}
      <div>{children}</div>
    </div>
  );
}
