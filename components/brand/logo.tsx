import { useId } from "react";
import { cn } from "@/lib/utils";

/** The Godown mark (from /logo.svg): teal tile, gabled roof, three shelves — the shortest one amber. */
export function LogoMark({ size = 30, className }: { size?: number; className?: string }) {
  // Unique per instance: a gradient defined inside a display:none SVG can't be referenced by others.
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  return (
    <svg width={size} height={size} viewBox="0 0 240 240" aria-hidden className={cn("shrink-0", className)}>
      <defs>
        <linearGradient id={`g-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#14B8A6" />
          <stop offset="1" stopColor="#0F766E" />
        </linearGradient>
      </defs>
      <rect width="240" height="240" rx="60" fill={`url(#g-${id})`} />
      <path
        d="M52 112 L120 62 L188 112"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="18"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="72" y="124" width="96" height="20" rx="6" fill="#FFFFFF" />
      <rect x="72" y="154" width="96" height="20" rx="6" fill="#FFFFFF" fillOpacity="0.85" />
      <rect x="72" y="184" width="58" height="20" rx="6" fill="#FCD34D" />
    </svg>
  );
}

export function Logo({ size = 30, className, textClassName }: { size?: number; className?: string; textClassName?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 text-ink-950", className)}>
      <LogoMark size={size} />
      <span className={cn("text-[19px] font-bold tracking-[-0.02em]", textClassName)}>Godown</span>
    </span>
  );
}
