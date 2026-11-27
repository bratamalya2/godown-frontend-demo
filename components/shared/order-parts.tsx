import { Ban, Check, Circle } from "lucide-react";
import type { ReactNode } from "react";
import { rangeFromParams } from "@/components/shared/date-range";
import { istMidnight, istParts } from "@/lib/domain/dates";
import { formatINR, formatNumber, toDateInput } from "@/lib/format";
import { cn } from "@/lib/utils";

/* ---------------- List date filter (default: start of last month → today) ---------------- */

/**
 * Sales and purchase lists open on "1 Oct – 23 Nov" (the start of last month to today).
 * `range=any` in the URL means "All time"; no `range` means the default.
 */
export function listDateRange(
  get: (key: string, fallback?: string) => string,
  set: (patch: Record<string, string | null>) => void,
  now: Date,
) {
  const raw = get("range");
  const p = istParts(now);
  const defFrom = toDateInput(istMidnight(p.year, p.month - 1, 1));
  const defTo = toDateInput(now);
  const range = raw === "any" ? "all" : raw || "custom";
  const from = raw ? get("from") : defFrom;
  const to = raw ? get("to") : defTo;
  return {
    range,
    from,
    to,
    dateRange: raw === "any" ? null : rangeFromParams(range, from, to, now),
    isDefault: !raw,
    onChange: (v: { range: string | null; from: string | null; to: string | null }) =>
      set({ range: v.range ?? "any", from: v.from, to: v.to }),
  };
}

/* ---------------- Totals ---------------- */

export function TotalsList({
  units,
  subtotal,
  gst,
  total,
  className,
}: {
  units: number;
  subtotal: number;
  gst: number;
  total: number;
  className?: string;
}) {
  return (
    <dl className={cn("flex flex-col gap-2.5 text-[14px]", className)}>
      <div className="flex justify-between gap-4">
        <dt className="text-ink-500">Subtotal · {formatNumber(units)} units</dt>
        <dd className="text-ink-950 tabular-nums">{formatINR(subtotal)}</dd>
      </div>
      <div className="flex justify-between gap-4">
        <dt className="text-ink-500">GST 18%</dt>
        <dd className="text-ink-950 tabular-nums">{formatINR(gst)}</dd>
      </div>
      <div className="flex items-baseline justify-between gap-4 border-t border-ink-200 pt-3">
        <dt className="text-[15px] font-semibold text-ink-950">Total</dt>
        <dd className="text-[20px] font-semibold tracking-[-0.01em] text-ink-950 tabular-nums">
          {formatINR(total)}
        </dd>
      </div>
    </dl>
  );
}

/* ---------------- Status timeline ---------------- */

export interface TimelineStep {
  label: string;
  sub?: ReactNode;
  state: "done" | "current" | "upcoming" | "cancelled";
  /** "waiting" draws the current step in amber (e.g. Awaiting delivery) */
  tone?: "waiting" | "late";
}

export function StatusTimeline({ steps }: { steps: TimelineStep[] }) {
  return (
    <ol className="flex flex-col">
      {steps.map((s, i) => {
        const last = i === steps.length - 1;
        return (
          <li key={i} className="flex gap-3">
            <div className="flex flex-col items-center">
              <span
                className={cn(
                  "inline-flex size-6 shrink-0 items-center justify-center rounded-full border-2",
                  s.state === "done" && "border-brand-700 bg-brand-700 text-white",
                  s.state === "current" && !s.tone && "border-brand-700 bg-white text-brand-700",
                  s.state === "current" &&
                    s.tone === "waiting" &&
                    "border-warning-fill bg-white text-warning-fill",
                  s.state === "current" &&
                    s.tone === "late" &&
                    "border-danger bg-white text-danger",
                  s.state === "upcoming" && "border-ink-200 bg-white text-ink-300",
                  s.state === "cancelled" && "border-ink-400 bg-ink-100 text-ink-500",
                )}
                aria-hidden
              >
                {s.state === "done" ? (
                  <Check className="size-3.5" strokeWidth={2.5} />
                ) : s.state === "cancelled" ? (
                  <Ban className="size-3" strokeWidth={2.5} />
                ) : s.tone ? null : (
                  <Circle className={cn("size-2", s.state === "current" ? "fill-current" : "")} />
                )}
              </span>
              {!last ? (
                <span
                  className={cn(
                    "my-1 w-0.5 flex-1 rounded-full",
                    s.state === "done" ? "bg-brand-700" : "bg-ink-200",
                  )}
                  aria-hidden
                />
              ) : null}
            </div>
            <div className={cn("flex flex-col gap-0.5", !last && "pb-5")}>
              <span
                className={cn(
                  "text-[14px] font-medium",
                  s.state === "upcoming" ? "text-ink-500" : "text-ink-950",
                )}
              >
                {s.label}
                <span className="sr-only">
                  {s.state === "done"
                    ? " (done)"
                    : s.state === "current"
                      ? " (current)"
                      : s.state === "cancelled"
                        ? " (cancelled)"
                        : " (upcoming)"}
                </span>
              </span>
              {s.sub ? <span className="text-small text-ink-500">{s.sub}</span> : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/* ---------------- Before → after stock table ---------------- */

export function StockEffectTable({
  rows,
  godownName,
}: {
  rows: { name: string; before: number; after: number }[];
  godownName: string;
}) {
  return (
    <div className="overflow-hidden rounded-md border border-ink-200">
      <table className="w-full border-collapse text-[14px]">
        <thead>
          <tr>
            <th scope="col" className="bg-ink-50 px-3 py-2 text-left caption">
              Item
            </th>
            <th scope="col" className="bg-ink-50 px-3 py-2 text-right caption whitespace-nowrap">
              {godownName} stock
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.name} className="border-t border-ink-100">
              <td className="px-3 py-2 text-ink-700">{r.name}</td>
              <td className="px-3 py-2 text-right whitespace-nowrap tabular-nums">
                <span className="text-ink-500">{formatNumber(r.before)}</span>
                <span className="mx-1.5 text-ink-400" aria-hidden>
                  →
                </span>
                <span className="sr-only"> to </span>
                <b
                  className={cn(
                    "font-semibold",
                    r.after < r.before ? "text-danger" : "text-ink-950",
                  )}
                >
                  {formatNumber(r.after)}
                </b>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
