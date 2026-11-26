import { cn } from "@/lib/utils";

/** Styled native range input (keyboard accessible for free). */
export function Slider({ value, min = 0, max = 1, step = 0.01, onChange, label, format, className }) {
  const fill = ((value - min) / (max - min)) * 100;
  return (
    <label className={cn("block", className)}>
      {label && (
        <span className="mb-2 flex items-center justify-between text-xs font-medium text-white/70">
          {label}
          <span className="tabular-nums text-white">{format ? format(value) : value}</span>
        </span>
      )}
      <input
        type="range"
        className="range w-full"
        min={min}
        max={max}
        step={step}
        value={value}
        style={{ "--fill": `${fill}%` }}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </label>
  );
}
