import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/* ---------------- Empty state ---------------- */

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon: LucideIcon;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center gap-2 px-6 py-12 text-center", className)}>
      <span className="mb-1 inline-flex size-12 items-center justify-center rounded-full bg-ink-100 text-ink-500">
        <Icon className="size-6" strokeWidth={1.5} aria-hidden />
      </span>
      <h3 className="text-h3 text-ink-950">{title}</h3>
      {description ? <p className="max-w-sm text-small text-ink-500">{description}</p> : null}
      {action ? <div className="mt-2 flex flex-wrap justify-center gap-2">{action}</div> : null}
    </div>
  );
}

/* ---------------- Skeleton ---------------- */

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-shimmer rounded-md bg-ink-100", className)} aria-hidden />;
}

/* ---------------- Stat tile ---------------- */

export function StatTile({
  label,
  value,
  sub,
  href,
  icon: Icon,
  tone = "brand",
  className,
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  href?: string;
  icon?: LucideIcon;
  tone?: "brand" | "warning";
  className?: string;
}) {
  const inner = (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className="caption">{label}</span>
        {Icon ? (
          <span
            className={cn(
              "inline-flex size-8 items-center justify-center rounded-md",
              tone === "warning" ? "bg-warning-bg text-warning" : "bg-brand-50 text-brand-700",
            )}
          >
            <Icon className="size-[18px]" strokeWidth={1.75} aria-hidden />
          </span>
        ) : null}
      </div>
      <span className="text-display text-ink-950">{value}</span>
      {sub ? <span className="text-small text-ink-500">{sub}</span> : null}
    </>
  );
  const cls = cn(
    "flex flex-col gap-2.5 rounded-lg border bg-white p-5 shadow-xs transition-colors duration-[120ms]",
    tone === "warning" ? "border-warning-border" : "border-ink-200",
    href && "hover:border-brand-700",
    className,
  );
  return href ? (
    <Link href={href} className={cls}>
      {inner}
    </Link>
  ) : (
    <div className={cls}>{inner}</div>
  );
}

/** Compact summary tile (Sales list, Reports) */
export function MiniStat({
  label,
  value,
  sub,
  subTone,
  className,
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  subTone?: "success" | "danger" | "warning";
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5 rounded-lg border border-ink-200 bg-white px-5 py-4 shadow-xs", className)}>
      <span className="caption">{label}</span>
      <span className="text-[22px] leading-7 font-semibold tracking-[-0.01em] text-ink-950 tabular-nums">{value}</span>
      {sub ? (
        <span
          className={cn(
            "text-small",
            subTone === "success"
              ? "text-success"
              : subTone === "danger"
                ? "text-danger"
                : subTone === "warning"
                  ? "text-warning"
                  : "text-ink-500",
          )}
        >
          {sub}
        </span>
      ) : null}
    </div>
  );
}

/* ---------------- Stock level bar ---------------- */

const BAR_COLOR = { in: "bg-success", low: "bg-warning-fill", out: "bg-danger" } as const;

/** 6 px bar; fill = qty / (min × 2), capped; 1 px tick marks the minimum (Design.md §7). */
export function StockLevelBar({
  qty,
  min,
  status,
  className,
}: {
  qty: number;
  min: number;
  status: "in" | "low" | "out";
  className?: string;
}) {
  const scale = Math.max(min * 2, 1);
  const pct = Math.min(100, (qty / scale) * 100);
  return (
    <div className={cn("relative h-1.5 rounded-full bg-ink-100", className)} aria-hidden>
      <div className={cn("h-1.5 rounded-full", BAR_COLOR[status])} style={{ width: `${pct}%` }} />
      <div className="absolute -top-0.5 left-1/2 h-2.5 w-px bg-ink-400" />
    </div>
  );
}

/* ---------------- Keyboard hint ---------------- */

export function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <kbd
      className={cn(
        "inline-flex h-5 min-w-5 items-center justify-center rounded-[4px] border border-ink-200 bg-white px-1.5 font-sans text-[11px] font-medium text-ink-500",
        className,
      )}
    >
      {children}
    </kbd>
  );
}

/* ---------------- Detail row / definition ---------------- */

export function InfoBlock({ label, children, sub }: { label: string; children: ReactNode; sub?: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="caption">{label}</span>
      <span className="truncate text-[14px] font-medium text-ink-950">{children}</span>
      {sub ? <span className="text-small text-ink-500">{sub}</span> : null}
    </div>
  );
}

/* ---------------- Cover bar (Design.md §7) ---------------- */

/** 4 px bar on a 0–60 day scale: < 8 danger, < 15 warning, > 90 info (overstock), else success. */
export function coverTone(days: number | null): "danger" | "warning" | "info" | "success" | "neutral" {
  if (days === null) return "info";
  if (days < 8) return "danger";
  if (days < 15) return "warning";
  if (days > 90) return "info";
  return "success";
}

const COVER_FILL = { danger: "bg-status-bad", warning: "bg-status-warn", info: "bg-status-info", success: "bg-status-good", neutral: "bg-ink-400" } as const;

export function CoverBar({ days, out, className }: { days: number | null; out?: boolean; className?: string }) {
  const tone = out ? "danger" : coverTone(days);
  const pct = out ? 0 : days === null ? 100 : Math.min(100, (days / 60) * 100);
  return (
    <div className={cn("h-1 rounded-full bg-ink-100", className)} aria-hidden>
      <div className={cn("h-1 rounded-full", COVER_FILL[tone])} style={{ width: `${Math.max(out ? 0 : 4, pct)}%` }} />
    </div>
  );
}

/** "~4 days", "120+ days", "No recent sales" */
export function formatCover(days: number | null): string {
  if (days === null) return "No recent sales";
  if (days >= 365) return "365+ days";
  const d = Math.round(days);
  return d <= 1 ? "~1 day" : `~${d} days`;
}
