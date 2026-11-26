import { cn } from "@/lib/utils";

/** Khet Explorer mark: a field furrow under an orbiting satellite dot. */
export function LogoMark({ className }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("h-8 w-8", className)} aria-hidden="true">
      <defs>
        <linearGradient id="khet-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#6ee7b7" />
          <stop offset="1" stopColor="#22d3ee" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="#0b0f14" />
      <rect x="0.5" y="0.5" width="31" height="31" rx="8.5" fill="none" stroke="url(#khet-g)" strokeOpacity="0.45" />
      <path d="M7 23c4.5-1 7.5-4.5 9-11 1.5 6.5 4.5 10 9 11" stroke="url(#khet-g)" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <path d="M11 25.5h10" stroke="#34d399" strokeOpacity="0.5" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="16" cy="9" r="2.6" fill="#22d3ee" />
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
