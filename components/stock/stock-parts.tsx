import type { ItemRow } from "@/lib/domain/selectors";
import type { AbcClass, HealthStatus } from "@/lib/domain/types";
import { cn } from "@/lib/utils";

/** Aging bucket colours as in the Stock and Reports mockups (newest → oldest). */
export const AGE_COLOR = ["#0f766e", "#2dd4bf", "#f59e0b", "#e11d48"] as const;

/** ABC share bars: A dark teal, B mid, C light (sequential ramp, Design.md §8.2). */
export const CLASS_COLOR: Record<AbcClass, string> = { A: "#0f766e", B: "#2dd4bf", C: "#99f6e4" };

const HEALTH_FILL: Record<HealthStatus, string> = {
  healthy: "bg-status-good",
  overstock: "bg-status-info",
  low: "bg-status-warn",
  out: "bg-status-bad",
};

/**
 * Stock level bar (Design.md §7): 6 px, fill = qty / (reorder point × 2), capped,
 * coloured by health; a 1 px ink-400 tick at 50% marks the reorder point.
 */
export function HealthLevelBar({ qty, min, health, className }: { qty: number; min: number; health: HealthStatus; className?: string }) {
  const pct = Math.min(100, (qty / Math.max(min * 2, 1)) * 100);
  return (
    <div className={cn("relative h-1.5 rounded-full bg-ink-100", className)} aria-hidden>
      <div className={cn("h-1.5 rounded-full", HEALTH_FILL[health])} style={{ width: `${pct}%` }} />
      <div className="absolute -top-0.5 left-1/2 h-2.5 w-px bg-ink-400" />
    </div>
  );
}

/** Out first, then shortest cover; no recent sales last. */
export function coverSortValue(r: ItemRow): number {
  if (r.total === 0) return -1;
  return r.cover ?? 1e9;
}

/** Cover column text: "None left", "4 days", "No recent sales". */
export function listCover(r: ItemRow): string {
  if (r.total === 0) return "None left";
  if (r.cover === null) return "No recent sales";
  const d = Math.round(r.cover);
  return d >= 365 ? "365+ days" : `${Math.max(1, d)} ${d === 1 ? "day" : "days"}`;
}

/** "about 6 weeks" / "about 9 days" for banners. */
export function roughDuration(days: number): string {
  if (days >= 13) return `about ${Math.round(days / 7)} weeks`;
  const d = Math.max(1, Math.round(days));
  return `about ${d} ${d === 1 ? "day" : "days"}`;
}

/** "1 a day", "2.3 a day", "1 every 4 days" */
export function paceText(rate: number): string {
  if (rate <= 0) return "no recent sales";
  if (rate >= 0.95) {
    const r = rate >= 9.5 ? Math.round(rate) : Math.round(rate * 10) / 10;
    return `${Number.isInteger(r) ? r : r.toFixed(1)} a day`;
  }
  return `1 every ${Math.round(1 / rate)} days`;
}
