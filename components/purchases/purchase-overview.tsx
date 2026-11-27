"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { STATUS_COLOR, TargetBars } from "@/components/charts";
import { Card } from "@/components/ui/card";
import { health, supplierScores, supplierTotals } from "@/lib/domain/analytics";
import {
  addDays,
  calendarDaysBetween,
  inRange,
  startOfDayIST,
  startOfMonthIST,
} from "@/lib/domain/dates";
import { grandTotal } from "@/lib/domain/money";
import { isLate } from "@/lib/domain/selectors";
import type { InventoryState, PurchaseOrder } from "@/lib/domain/types";
import { formatINR0, formatNumber, formatShortDate, plural } from "@/lib/format";
import { cn } from "@/lib/utils";

const units = (po: PurchaseOrder) => po.lines.reduce((a, l) => a + l.qty, 0);

/** "Glass Jar 1L" → "Glass Jars" for a sentence like "48 Glass Jars waiting". */
function itemWords(name: string, qty: number) {
  const base = name.replace(/\s+\d[\w.()-]*$/u, "").replace(/\s+\(\d+\)$/u, "");
  return qty === 1 || /s$/i.test(base) ? base : `${base}s`;
}

/* ------------------------------------------------------------------ */
/* KPI tiles                                                           */
/* ------------------------------------------------------------------ */

function Kpi({
  label,
  value,
  sub,
  tone,
  href,
}: {
  label: string;
  value: ReactNode;
  sub: ReactNode;
  tone?: "warning" | "danger";
  href?: string;
}) {
  const cls = cn(
    "flex flex-col gap-1.5 rounded-lg border bg-white px-5 py-4 shadow-xs transition-colors duration-[120ms]",
    tone === "danger" ? "border-[#FECDD3]" : "border-ink-200",
    href && "hover:border-brand-700",
  );
  const inner = (
    <>
      <span className="caption">{label}</span>
      <span
        className={cn(
          "text-[22px] leading-7 font-semibold tracking-[-0.01em] tabular-nums",
          tone === "warning" ? "text-warning" : tone === "danger" ? "text-danger" : "text-ink-950",
        )}
      >
        {value}
      </span>
      <span className="text-small text-ink-500">{sub}</span>
    </>
  );
  return href ? (
    <Link href={href} className={cls}>
      {inner}
    </Link>
  ) : (
    <div className={cls}>{inner}</div>
  );
}

export function PurchaseKpis({
  data,
  now,
  scope,
}: {
  data: InventoryState;
  now: Date;
  scope: string;
}) {
  const inScope = (po: PurchaseOrder) => scope === "all" || po.godownId === scope;
  const pending = Object.values(data.purchases).filter((p) => p.status === "pending" && inScope(p));
  const late = pending
    .filter((p) => isLate(p, now))
    .sort((a, b) => a.expectedDate.localeCompare(b.expectedDate));
  // Received this month at cost (stock value added), as in the stock-value waterfall
  const monthStart = startOfMonthIST(now);
  let received = 0;
  for (const m of data.movements) {
    if (m.type !== "PURCHASE_IN" || !inRange(m.at, monthStart, now)) continue;
    if (scope !== "all" && m.godownId !== scope) continue;
    received += m.qty * (data.items[m.itemId]?.costPrice ?? 0);
  }
  const t = supplierTotals(data, now);
  const firstLate = late[0];
  const waiting = firstLate
    ? firstLate.lines.filter((l) => {
        const h = health(data, l.itemId, now);
        return h === "low" || h === "out";
      })
    : [];
  const waitingText = firstLate
    ? waiting.length
      ? `${firstLate.id} · ${waiting.map((l) => `${formatNumber(l.qty)} ${itemWords(data.items[l.itemId]?.name ?? "items", l.qty)}`).join(", ")} waiting`
      : `${firstLate.id} · was due ${formatShortDate(firstLate.expectedDate)}`
    : "Every pending order is on schedule";

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Kpi
        label="Pending"
        value={formatINR0(pending.reduce((a, p) => a + grandTotal(p.lines), 0))}
        sub={`${plural(pending.length, "order")} · ${formatNumber(pending.reduce((a, p) => a + units(p), 0))} units`}
        href="/purchases?status=pending&range=any"
      />
      <Kpi label="Received this month" value={formatINR0(received)} sub="at cost, before GST" />
      <Kpi
        label="Supplier on-time rate"
        value={`${Math.round(t.onTimePct * 100)}%`}
        tone={t.onTimePct < 0.9 ? "warning" : undefined}
        sub={`${plural(t.pos, "order")}, last 90 days · target 90%`}
        href="/reports/purchases"
      />
      <Kpi
        label="Late right now"
        value={late.length ? plural(late.length, "order") : "None"}
        tone={late.length ? "danger" : undefined}
        sub={waitingText}
        href={
          firstLate
            ? late.length === 1
              ? `/purchases/${firstLate.id}`
              : "/purchases?status=late&range=any"
            : undefined
        }
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Arrivals, next 2 weeks (Design.md §8.1 Timeline)                    */
/* ------------------------------------------------------------------ */

const DOT = {
  late: "border-status-bad bg-danger-bg",
  soon: "border-brand-600 bg-brand-50",
  later: "border-chart-3 bg-[#eef2ff]",
} as const;

export function ArrivalsCard({ data, now }: { data: InventoryState; now: Date }) {
  const today = startOfDayIST(now);
  const start = addDays(today, -2);
  const days = Array.from({ length: 15 }, (_, i) => addDays(start, i));
  const end = addDays(start, 15);
  const pending = Object.values(data.purchases)
    .filter((p) => p.status === "pending" && new Date(p.expectedDate) < end)
    .sort((a, b) => a.expectedDate.localeCompare(b.expectedDate));
  const n = days.length;
  const col = (d: Date | string) => Math.max(0, Math.min(n - 1, calendarDaysBetween(start, d)));
  const pos = (i: number) => `${((i + 0.5) / n) * 100}%`;
  const todayIdx = col(today);
  const dayLabel = (d: Date, i: number) => {
    const s = formatShortDate(d);
    return i === 0 || s.startsWith("1 ") ? s : s.split(" ")[0];
  };
  const label = pending.length
    ? `${plural(pending.length, "delivery", "deliveries")} due by ${formatShortDate(addDays(end, -1))}. ${pending
        .filter((p) => isLate(p, now))
        .map((p) => `${p.id} is late`)
        .join(", ")}`
    : "Nothing is due in the next two weeks.";

  return (
    <Card className="flex min-w-0 flex-col p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-h2 text-ink-950">Arriving in the next 2 weeks</h2>
        <span className="text-[13px] text-ink-500">
          {formatShortDate(start)} – {formatShortDate(addDays(end, -1))}
        </span>
      </div>
      {pending.length === 0 ? (
        <p className="py-8 text-center text-small text-ink-500">
          Nothing is due in the next two weeks.
        </p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <div role="img" aria-label={label} className="relative min-w-[560px]">
            <div
              className="relative rounded-md bg-ink-50"
              style={{ height: 24 + pending.length * 54 }}
            >
              {days.map((_, i) => (
                <span
                  key={i}
                  className="absolute top-0 bottom-0 border-l border-ink-200/70"
                  style={{ left: `${(i / n) * 100}%` }}
                  aria-hidden
                />
              ))}
              <span
                className="absolute top-0 bottom-0 w-0.5 bg-brand-700"
                style={{ left: pos(todayIdx) }}
                aria-hidden
              >
                <span className="absolute top-0.5 left-1.5 text-[10px] font-semibold tracking-wide text-brand-700">
                  TODAY
                </span>
              </span>
              {pending.map((po, i) => {
                const late = isLate(po, now);
                const d = calendarDaysBetween(today, po.expectedDate);
                const tone = late ? "late" : d <= 1 ? "soon" : "later";
                const sup = data.suppliers[po.supplierId]?.name ?? "";
                const g = data.godowns[po.godownId]?.name ?? "";
                const when = late
                  ? `Due ${formatShortDate(po.expectedDate)} · ${-d} ${d === -1 ? "day" : "days"} late`
                  : `${d === 0 ? "Today" : d === 1 ? "Tomorrow" : formatShortDate(po.expectedDate)} · ${formatNumber(units(po))} units → ${g}`;
                const c = col(po.expectedDate);
                const flip = c > n * 0.62;
                return (
                  <Link
                    key={po.id}
                    href={`/purchases/${po.id}`}
                    className={cn(
                      "group absolute flex items-start gap-2",
                      flip && "flex-row-reverse text-right",
                    )}
                    style={{
                      top: 20 + i * 54,
                      ...(flip
                        ? { right: `calc(${100 - ((c + 0.5) / n) * 100}% - 8px)` }
                        : { left: `calc(${pos(c)} - 8px)` }),
                    }}
                  >
                    <span
                      className={cn(
                        "mt-0.5 size-4 shrink-0 rounded-full border-[3px] ring-2 ring-white",
                        DOT[tone],
                      )}
                      aria-hidden
                    />
                    <span className="flex flex-col whitespace-nowrap">
                      <span className="text-[13px] font-semibold text-ink-950 group-hover:text-brand-700">
                        {po.id} · {sup}
                      </span>
                      <span className={cn("text-[12px]", late ? "text-danger" : "text-ink-500")}>
                        {when}
                      </span>
                    </span>
                  </Link>
                );
              })}
            </div>
            <div
              className="mt-2 grid text-[12px] text-ink-500"
              style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}
            >
              {days.map((d, i) => (
                <span
                  key={i}
                  className={cn(
                    "text-center tabular-nums",
                    i === todayIdx && "font-semibold text-brand-700",
                  )}
                >
                  {dayLabel(d, i)}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Suppliers on time (Target bars)                                     */
/* ------------------------------------------------------------------ */

export function SuppliersOnTimeCard({ data, now }: { data: InventoryState; now: Date }) {
  const rows = supplierScores(data, now).filter((r) => r.pos > 0);
  const worst = [...rows].sort((a, b) => a.onTimePct - b.onTimePct)[0];
  return (
    <Card className="flex min-w-0 flex-col gap-4 p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-h2 text-ink-950">Suppliers on time</h2>
        <Link
          href="/reports/purchases"
          className="text-[13px] font-medium text-brand-700 hover:text-brand-800"
        >
          Full scorecard
        </Link>
      </div>
      <TargetBars
        target={0.9}
        targetLabel="Target 90% on time"
        label={
          worst
            ? `On-time deliveries in the last 90 days. ${data.suppliers[worst.supplierId]?.name} is lowest at ${Math.round(worst.onTimePct * 100)}%.`
            : "No deliveries in the last 90 days."
        }
        rows={rows.map((r) => ({
          key: r.supplierId,
          label: data.suppliers[r.supplierId]?.name ?? "",
          sub: `${plural(r.pos, "PO")} · ${r.avgLead.toFixed(1)} days vs ${r.promisedLead} promised`,
          value: r.onTimePct,
          fraction: r.onTimePct,
          color:
            r.onTimePct >= 0.9
              ? STATUS_COLOR.good
              : r.onTimePct >= 0.7
                ? STATUS_COLOR.warn
                : STATUS_COLOR.bad,
          display: `${Math.round(r.onTimePct * 100)}%`,
          href: `/suppliers/${r.supplierId}`,
        }))}
      />
      <p className="flex items-center justify-end gap-1.5 text-[12px] text-ink-500">
        <span className="inline-block h-3 w-0.5 rounded-full bg-ink-950" aria-hidden />
        Target 90% on time
      </p>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Delivery cell                                                       */
/* ------------------------------------------------------------------ */

export function deliveryText(
  po: PurchaseOrder,
  now: Date,
): { main: string; sub?: string; subTone?: "danger" | "success" | "muted" } {
  if (po.status === "cancelled") return { main: "—" };
  if (po.status === "received" && po.receivedAt) {
    const lateBy = calendarDaysBetween(po.expectedDate, po.receivedAt);
    return {
      main: `Received ${formatShortDate(po.receivedAt)}`,
      sub: lateBy > 0 ? `${lateBy} ${lateBy === 1 ? "day" : "days"} late` : "On time",
      subTone: lateBy > 0 ? "danger" : "success",
    };
  }
  const d = calendarDaysBetween(now, po.expectedDate);
  if (d < 0)
    return {
      main: `Was due ${formatShortDate(po.expectedDate)}`,
      sub: `${-d} ${d === -1 ? "day" : "days"} late`,
      subTone: "danger",
    };
  return {
    main: `Expected ${formatShortDate(po.expectedDate)}`,
    sub: d === 0 ? "Today" : d === 1 ? "Tomorrow" : undefined,
    subTone: "muted",
  };
}
