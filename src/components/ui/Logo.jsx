import { useId } from "react";
import { cn } from "@/lib/utils";

/**
 * Khet Explorer mark: farmland seen from above (a patchwork of crop parcels with row lines,
 * in crop greens and harvest gold) with a satellite on its orbit. Original artwork for this app;
 * the same drawing is in public/favicon.svg.
 */
export function LogoMark({ className }) {
  const id = `khet-orb${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`; // unique, url()-safe gradient id per instance
  return (
    <svg viewBox="0 0 32 32" className={cn("h-8 w-8", className)} aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#22d3ee" stopOpacity="0" />
          <stop offset="0.55" stopColor="#22d3ee" stopOpacity="0.7" />
          <stop offset="1" stopColor="#67e8f9" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="#0b0f14" />
      <rect x="0.5" y="0.5" width="31" height="31" rx="8.5" fill="none" stroke="#6ee7b7" strokeOpacity="0.18" />
      <g transform="rotate(-18 16 18.5)">
        <rect x="6.5" y="10" width="9" height="8" rx="1.6" fill="#a3e635" />
        <rect x="16.5" y="10" width="9" height="8" rx="1.6" fill="#34d399" />
        <rect x="6.5" y="19" width="9" height="8" rx="1.6" fill="#fbbf24" />
        <rect x="16.5" y="19" width="9" height="8" rx="1.6" fill="#10b981" />
        <g stroke="#0b0f14" strokeOpacity="0.35" strokeWidth="0.7">
          <path d="M6.5 12.7h9M6.5 15.3h9" />
          <path d="M19.5 10v8M22.5 10v8" />
          <path d="M9.5 19v8M12.5 19v8" />
          <path d="M16.5 21.7h9M16.5 24.3h9" />
        </g>
      </g>
      <path d="M3 23.5C9 9 21 4.5 27.2 6.6" fill="none" stroke={`url(#${id})`} strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="27.2" cy="6.6" r="3.3" fill="#22d3ee" opacity="0.22" />
      <circle cx="27.2" cy="6.6" r="2" fill="#67e8f9" />
    </svg>
  );
}

export function Wordmark({ className }) {
  return (
    <span className={cn("font-semibold tracking-tight text-white", className)}>
      Khet <span className="text-gradient">Explorer</span>
    </span>
  );
}
