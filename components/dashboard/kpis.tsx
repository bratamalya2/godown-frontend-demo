"use client";

import { Clock, Hourglass, RefreshCw, Truck, TrendingDown, TrendingUp, TriangleAlert, CircleX, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Sparkline, SERIES } from "@/components/charts";
import { Badge } from "@/components/ui/badge";
import { formatINR0, formatLakh, formatNumber, plural } from "@/lib/format";
import { cn } from "@/lib/utils";
import { compareLabel, monthShort, periodStartLabel, type DashboardModel, type Period } from "./data";

const LOW_LINE = "#d97706";

function Delta({ pct, children }: { pct: number | null; children: ReactNode }) {
  if (pct === null) return <span className="text-ink-500">{children}</span>;
  const up = pct >= 0;
  const Icon = up ? TrendingUp : TrendingDown;
  return (
    <span className={cn("inline-flex items-center gap-1", up ? "text-success" : "text-danger")}>
      <Icon className="size-3.5" strokeWidth={1.75} aria-hidden />
      {Math.abs(pct).toFixed(1)}% {children}
    </span>
  );
}

function Tile({
  label,
  value,
  sub,
  spark,
  sparkColor,
  sparkLabel,
  href,
  warning,
}: {
  label: string;
  value: ReactNode;
  sub: ReactNode;
  spark: number[];
  sparkColor: string;
  sparkLabel: string;
  href: string;
  warning?: boolean;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "flex min-w-0 flex-col gap-2 rounded-lg border bg-white px-5 py-4 shadow-xs transition-colors duration-[120ms] hover:border-brand-700",
        warning ? "border-warning-border" : "border-ink-200",
      )}
    >
      <span className="caption">{label}</span>
      <span className="flex items-end justify-between gap-2">
        <span className="text-[26px] leading-8 font-semibold tracking-[-0.02em] whitespace-nowrap text-ink-950 tabular-nums">{value}</span>
        <Sparkline values={spark} color={sparkColor} width={64} height={24} label={sparkLabel} className="mb-1" />
      </span>
      <span className="text-small text-ink-500">{sub}</span>
    </Link>
  );
}

export function KpiTiles({ m, period, now }: { m: DashboardModel; period: Period; now: Date }) {
  const late = m.pending.late.length;
  const since = periodStartLabel(m.range.from);
  return (
    <div className="hidden grid-cols-2 gap-4 md:grid xl:grid-cols-4">
      <Tile
        label="Stock value"
        href="/stock"
        value={formatINR0(m.stock.value)}
        spark={m.spark.stockValue}
        sparkColor={SERIES.sales}
        sparkLabel="Stock value, last 8 weeks"
        sub={
          <>
            <Delta pct={m.stockDeltaPct}>since {since}</Delta> · {formatNumber(m.stock.units)} units
          </>
        }
      />
      <Tile
        label={period === "month" ? "Sales this month" : period === "7d" ? "Sales, last 7 days" : "Sales this quarter"}
        href="/reports"
        value={formatINR0(m.sales.total)}
        spark={m.spark.sales}
        sparkColor={SERIES.sales}
        sparkLabel="Weekly sales, last 8 weeks"
        sub={
          <>
            <Delta pct={m.salesChangePct}>{compareLabel(period, now)}</Delta> · {plural(m.sales.count, "invoice")}
          </>
        }
      />
      <Tile
        label="Pending purchases"
        href="/purchases?status=pending"
        value={formatINR0(m.pending.value)}
        spark={m.spark.pending}
        sparkColor={SERIES.purchases}
        sparkLabel="Value of open purchase orders, last 8 weeks"
        sub={
          <span className={cn("inline-flex items-center gap-1.5", late ? "text-warning" : "text-ink-500")}>
            {late ? <Clock className="size-3.5" strokeWidth={1.75} aria-hidden /> : null}
            {plural(m.pending.count, "order")}
            {late ? ` · ${late} late` : " · all on time"}
          </span>
        }
      />
      <Tile
        label="Low or out of stock"
        href="/stock?status=attention"
        warning={m.stock.low + m.stock.out > 0}
        value={plural(m.stock.low + m.stock.out, "item")}
        spark={m.spark.lowCount}
        sparkColor={LOW_LINE}
        sparkLabel="Items at or below their reorder point, last 8 weeks"
        sub={
          <span className="flex flex-wrap gap-2">
            <Badge tone="warning" icon={TriangleAlert}>
              {m.stock.low} low
            </Badge>
            <Badge tone="danger" icon={CircleX}>
              {m.stock.out} out
            </Badge>
          </span>
        }
      />
    </div>
  );
}

/** Mobile 2×2: compact values (lakh) with the sparkline under the value. */
export function MobileKpis({ m, period, now }: { m: DashboardModel; period: Period; now: Date }) {
  const late = m.pending.late.length;
  const tile = (label: string, value: string, spark: number[], color: string, sub: ReactNode, href: string, warning?: boolean) => (
    <Link
      href={href}
      className={cn("flex min-w-0 flex-col gap-1.5 rounded-lg border bg-white p-3.5 shadow-xs", warning ? "border-warning-border" : "border-ink-200")}
    >
      <span className="caption truncate">{label}</span>
      <span className="text-[22px] leading-7 font-semibold tracking-[-0.01em] text-ink-950 tabular-nums">{value}</span>
      <Sparkline values={spark} color={color} width={128} height={30} label={`${label}, last 8 weeks`} className="w-full" />
      <span className="truncate text-[12px]">{sub}</span>
    </Link>
  );
  return (
    <div className="grid grid-cols-2 gap-3 md:hidden">
      {tile("Stock value", formatLakh(m.stock.value), m.spark.stockValue, SERIES.sales, <Delta pct={m.stockDeltaPct}>since {periodStartLabel(m.range.from)}</Delta>, "/stock")}
      {tile(
        period === "month" ? `Sales · ${monthShort(now)}` : period === "7d" ? "Sales · 7 days" : "Sales · quarter",
        formatLakh(m.sales.total),
        m.spark.sales,
        SERIES.sales,
        <Delta pct={m.salesChangePct}>{compareLabel(period, now)}</Delta>,
        "/reports",
      )}
      {tile(
        "Pending POs",
        formatLakh(m.pending.value),
        m.spark.pending,
        SERIES.purchases,
        <span className={late ? "text-warning" : "text-ink-500"}>
          {plural(m.pending.count, "order")}
          {late ? ` · ${late} late` : ""}
        </span>,
        "/purchases?status=pending",
      )}
      {tile(
        "Low or out",
        plural(m.stock.low + m.stock.out, "item"),
        m.spark.lowCount,
        LOW_LINE,
        <span className="text-warning">
          {m.stock.low} low · {m.stock.out} out
        </span>,
        "/stock?status=attention",
        m.stock.low + m.stock.out > 0,
      )}
    </div>
  );
}

function Metric({
  icon: Icon,
  tone,
  label,
  value,
  note,
  href,
}: {
  icon: LucideIcon;
  tone: "brand" | "warning" | "danger";
  label: string;
  value: string;
  note: string;
  href: string;
}) {
  return (
    <Link href={href} className="flex min-w-0 items-center gap-3 rounded-lg border border-ink-200 bg-white px-4 py-3.5 shadow-xs transition-colors hover:border-brand-700">
      <span
        className={cn(
          "inline-flex size-9 shrink-0 items-center justify-center rounded-md",
          tone === "brand" && "bg-brand-50 text-brand-700",
          tone === "warning" && "bg-warning-bg text-warning",
          tone === "danger" && "bg-danger-bg text-danger",
        )}
      >
        <Icon className="size-[18px]" strokeWidth={1.75} aria-hidden />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-[12px] leading-4 text-ink-500">{label}</span>
        <span className="text-[16px] font-semibold whitespace-nowrap text-ink-950 tabular-nums">{value}</span>
      </span>
      <span className="max-w-[6.5rem] shrink-0 text-right text-[11px] leading-[14px] text-ink-500">{note}</span>
    </Link>
  );
}

/** FR-13 secondary metric strip; each has a one-line note on how it is calculated. */
export function SecondaryMetrics({ m }: { m: DashboardModel }) {
  return (
    <div className="hidden grid-cols-2 gap-4 md:grid xl:grid-cols-4">
      <Metric icon={RefreshCw} tone="brand" label="Inventory turnover" value={`${m.turnover.overall.toFixed(1)}× a year`} note="cost of sales ÷ average stock, 90 days" href="/reports/stock" />
      <Metric icon={Hourglass} tone="brand" label="Days of inventory" value={`${Math.round(m.turnover.daysOfInventory)} days`} note="how long today's stock lasts" href="/reports/stock" />
      <Metric
        icon={Truck}
        tone={m.suppliers.onTimePct >= 0.9 ? "brand" : "warning"}
        label="Supplier on-time rate"
        value={`${Math.round(m.suppliers.onTimePct * 100)}%`}
        note={`${m.suppliers.pos} POs received, last 90 days`}
        href="/reports/purchases"
      />
      <Metric
        icon={Clock}
        tone="danger"
        label="Aged stock (90+ days)"
        value={formatINR0(m.aged)}
        note={`${(m.agedPct * 100).toFixed(1)}% of stock value`}
        href="/reports/stock"
      />
    </div>
  );
}
