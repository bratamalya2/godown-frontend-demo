"use client";

import { CircleCheck, CircleX, FileText, Package, TriangleAlert, type LucideIcon } from "lucide-react";
import Link from "next/link";
import {
  CATEGORY_COLOR,
  ChartCard,
  Donut,
  GroupedBars,
  HEALTH_COLOR,
  InsightNote,
  Legend,
  SERIES,
  STATUS_COLOR,
  StackedBar,
  Waterfall,
  godownColor,
  type WaterfallStep,
} from "@/components/charts";
import { ActivityFeed } from "@/components/shared/activity-feed";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { HealthStatus, InventoryState } from "@/lib/domain/types";
import { formatAxis, formatINR0, formatShortDate, plural } from "@/lib/format";
import { cn } from "@/lib/utils";
import { periodStartLabel, unitCount, type DashboardModel } from "./data";

const pct = (v: number, total: number) => (total > 0 ? `${((v / total) * 100).toFixed(1)}%` : "0.0%");

/* ------------------------------------------------------------------ */
/* Stock health                                                        */
/* ------------------------------------------------------------------ */

const HEALTH_ROWS: { key: HealthStatus; label: string; short: string; icon: LucideIcon; text: string; href: string }[] = [
  { key: "healthy", label: "Healthy · up to 90 days", short: "Healthy", icon: CircleCheck, text: "text-success", href: "/stock?health=healthy" },
  { key: "overstock", label: "Overstock · 90+ days", short: "Over", icon: Package, text: "text-info", href: "/stock?health=overstock" },
  { key: "low", label: "Low · at reorder point", short: "Low", icon: TriangleAlert, text: "text-warning", href: "/stock?health=low" },
  { key: "out", label: "Out of stock", short: "Out", icon: CircleX, text: "text-danger", href: "/stock?health=out" },
];

function healthNote(m: DashboardModel) {
  const short = m.health.low + m.health.out;
  if (!m.health.overstock) return null;
  return (
    <InsightNote tone="info">
      {plural(m.health.overstock, "overstocked item")} hold <b>{formatINR0(m.health.overstockValue)}</b>.{" "}
      {short ? `Pausing their reorders frees cash for the ${plural(short, "item")} running short.` : "Pausing their reorders frees cash."}
    </InsightNote>
  );
}

export function StockHealthCard({ m }: { m: DashboardModel }) {
  const h = m.health;
  return (
    <ChartCard
      className="hidden md:flex"
      title="Stock health"
      subtitle={`${h.total} items, by days of cover`}
      note={healthNote(m)}
      table={{
        columns: [{ label: "Health" }, { label: "Items", align: "right" }],
        rows: HEALTH_ROWS.map((r) => [r.label, h[r.key]]),
      }}
    >
      <div className="flex flex-wrap items-center gap-6">
        <Donut
          segments={HEALTH_ROWS.map((r) => ({ key: r.key, value: h[r.key], color: HEALTH_COLOR[r.key], label: r.short }))}
          total={h.total}
          centerLabel="items"
          label={`${h.healthy} of ${h.total} items are healthy; ${h.overstock} overstocked, ${h.low} low and ${h.out} out of stock.`}
        />
        <ul className="flex min-w-[180px] flex-1 flex-col gap-2.5 text-[13px]">
          {HEALTH_ROWS.map((r) => (
            <li key={r.key}>
              <Link href={r.href} className="flex items-center gap-2 hover:[&>span:nth-child(2)]:text-brand-700">
                <r.icon className={cn("size-3.5 shrink-0", r.text)} strokeWidth={1.75} aria-hidden />
                <span className="flex-1 text-ink-700">{r.label}</span>
                <span className="font-semibold text-ink-950 tabular-nums">{h[r.key]}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </ChartCard>
  );
}

/** Mobile: one health bar with the four counts under it. */
export function MobileHealth({ m }: { m: DashboardModel }) {
  const h = m.health;
  return (
    <Card className="flex flex-col gap-3 p-4 md:hidden">
      <div className="flex items-center justify-between">
        <h2 className="text-h3 text-ink-950">Stock health</h2>
        <span className="text-[13px] text-ink-500">{h.total} items</span>
      </div>
      <StackedBar
        label={`${h.healthy} healthy, ${h.overstock} overstocked, ${h.low} low, ${h.out} out of stock`}
        format={(n) => plural(n, "item")}
        segments={HEALTH_ROWS.map((r) => ({ key: r.key, label: r.short, value: h[r.key], color: HEALTH_COLOR[r.key], href: r.href }))}
      />
      <ul className="grid grid-cols-4 text-center">
        {HEALTH_ROWS.map((r) => (
          <li key={r.key}>
            <Link href={r.href} className="flex flex-col items-center gap-0.5 py-1">
              <span className="text-[18px] font-semibold text-ink-950 tabular-nums">{h[r.key]}</span>
              <span className={cn("inline-flex items-center gap-1 text-[12px]", r.text)}>
                <r.icon className="size-3" strokeWidth={1.75} aria-hidden />
                {r.short}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* How stock value changed                                             */
/* ------------------------------------------------------------------ */

const signed = (n: number) => `${n >= 0 ? "+" : "−"}${formatINR0(Math.abs(n))}`;

export function ValueChangeCard({ m, periodLabel }: { m: DashboardModel; periodLabel: string }) {
  const c = m.change;
  const adjUp = c.adjustments < 0;
  const steps: WaterfallStep[] = [
    { label: `Opening · ${periodStartLabel(m.range.from)}`, value: c.open, kind: "total", color: "#94a3b8" },
    { label: "Purchases received", value: c.received, kind: "up", color: STATUS_COLOR.good },
    { label: "Sold (at cost)", value: c.soldAtCost, kind: "down", color: STATUS_COLOR.bad },
    { label: "Adjustments", value: Math.abs(c.adjustments), kind: adjUp ? "up" : "down", color: STATUS_COLOR.warn },
    { label: "Today", value: c.close, kind: "total", color: "#0f766e" },
  ];
  // the lowest point the bars reach, rounded down to a lakh with some room
  let run = c.open;
  let low = Math.min(c.open, c.close);
  run += c.received;
  run -= c.soldAtCost;
  low = Math.min(low, run);
  const axisStart = Math.max(0, Math.floor((low * 0.9) / 1e5) * 1e5);
  const net = c.close - c.open;
  return (
    <ChartCard
      className="hidden md:flex"
      title={periodLabel === "this month" ? "How stock value changed this month" : `How stock value changed, ${periodLabel}`}
      subtitle={`At cost price · ${formatShortDate(m.range.from)}–${formatShortDate(m.range.to)}`}
      action={
        <Link href="/reports/stock" className="text-[14px] font-medium text-brand-700 hover:text-brand-800">
          Stock report
        </Link>
      }
      table={{
        columns: [{ label: "Step" }, { label: "Value at cost", align: "right" }],
        rows: steps.map((s) => [s.label, s.kind === "total" ? formatINR0(s.value) : signed(s.kind === "up" ? s.value : -s.value)]),
      }}
    >
      <Waterfall
        steps={steps}
        axisStart={axisStart}
        formatValue={(n, isSigned) => (isSigned ? signed(n) : formatINR0(n))}
        height={250}
        label={`Stock value went from ${formatINR0(c.open)} to ${formatINR0(c.close)}: ${formatINR0(c.received)} received, ${formatINR0(c.soldAtCost)} sold at cost, ${formatINR0(Math.abs(c.adjustments))} in adjustments.`}
      />
      <div className="flex items-center justify-between border-t border-ink-100 pt-3 text-[12px] text-ink-500">
        <span>Axis starts at {formatAxis(axisStart)}</span>
        <span>
          Net change{" "}
          <b className={cn("font-semibold tabular-nums", net >= 0 ? "text-success" : "text-danger")}>{signed(net)}</b>
        </span>
      </div>
    </ChartCard>
  );
}

/* ------------------------------------------------------------------ */
/* Where the value sits                                                */
/* ------------------------------------------------------------------ */

export function ValueSplitCard({ m }: { m: DashboardModel }) {
  const g = m.byGodown;
  const gTotal = g.reduce((a, x) => a + x.value, 0);
  const cTotal = m.byCategory.reduce((a, x) => a + x.value, 0);
  const top = [...g].sort((a, b) => b.value - a.value)[0];
  return (
    <ChartCard
      title="Where the value sits"
      subtitle={
        <>
          <span className="hidden md:inline">{formatINR0(gTotal)} at cost</span>
          <span className="md:hidden">at cost</span>
        </>
      }
      table={{
        columns: [{ label: "Split" }, { label: "Value", align: "right" }, { label: "Share", align: "right" }],
        rows: [
          ...g.map((x) => [x.godown.name, formatINR0(x.value), pct(x.value, gTotal)]),
          ...m.byCategory.map((x) => [x.category, formatINR0(x.value), pct(x.value, cTotal)]),
        ],
      }}
    >
      <section className="flex flex-col gap-2.5">
        <h3 className="caption hidden md:block">By godown</h3>
        <StackedBar
          label={top ? `${top.godown.name} holds ${pct(top.value, gTotal)} of stock value.` : "Stock value by godown"}
          legend
          format={formatINR0}
          segments={g.map((x, i) => ({ key: x.godown.id, label: x.godown.name, value: x.value, color: godownColor(x.godown.id, i), href: `/godowns/${x.godown.id}` }))}
        />
      </section>
      <section className="hidden flex-col gap-2.5 md:flex">
        <h3 className="caption">By category</h3>
        <StackedBar
          label={`Cookware holds ${pct(m.byCategory[0]?.value ?? 0, cTotal)} of stock value; Cleaning the least.`}
          legend
          format={formatINR0}
          segments={m.byCategory.map((x) => ({ key: x.category, label: x.category, value: x.value, color: CATEGORY_COLOR[x.category], href: `/stock?category=${x.category}` }))}
        />
      </section>
    </ChartCard>
  );
}

/* ------------------------------------------------------------------ */
/* Sales vs purchases                                                  */
/* ------------------------------------------------------------------ */

export function SalesPurchasesCard({ m }: { m: DashboardModel }) {
  const weeks = m.weeks;
  const peak = weeks.reduce((a, w) => (w.sales > a.sales ? w : a), weeks[0]!);
  const totalSales = weeks.reduce((a, w) => a + w.sales, 0);
  const totalBuys = weeks.reduce((a, w) => a + w.purchases, 0);
  return (
    <ChartCard
      title="Sales vs purchases"
      subtitle={
        <>
          <span className="hidden md:inline">Weekly, last 8 weeks · sales net of GST, purchases at cost</span>
          <span className="md:hidden">Weekly, last 8 weeks</span>
        </>
      }
      legend={
        <Legend
          items={[
            { label: "Sales", color: SERIES.sales },
            { label: "Purchases received", color: SERIES.purchases },
          ]}
        />
      }
      table={{
        columns: [{ label: "Week of" }, { label: "Sales (net)", align: "right" }, { label: "Purchases received", align: "right" }],
        rows: weeks.map((w) => [formatShortDate(w.start), formatINR0(w.sales), formatINR0(w.purchases)]),
      }}
    >
      <GroupedBars
        data={weeks.map((w) => ({ label: formatShortDate(w.start), tooltipLabel: `Week of ${formatShortDate(w.start)}`, sales: w.sales, purchases: w.purchases }))}
        series={[
          { key: "sales", name: "Sales", color: SERIES.sales },
          { key: "purchases", name: "Purchases received", color: SERIES.purchases },
        ]}
        formatAxis={formatAxis}
        formatValue={formatINR0}
        height={210}
        label={`Over 8 weeks sales were ${formatINR0(totalSales)} and purchases received ${formatINR0(totalBuys)}. The best week for sales started ${formatShortDate(peak.start)} at ${formatINR0(peak.sales)}.`}
      />
    </ChartCard>
  );
}

/* ------------------------------------------------------------------ */
/* Money to collect                                                    */
/* ------------------------------------------------------------------ */

const AGE_COLOR = ["#0f766e", STATUS_COLOR.warn, "#ea580c", STATUS_COLOR.bad];

export function MoneyCard({ m }: { m: DashboardModel }) {
  const r = m.receivables;
  return (
    <ChartCard
      title="Money to collect"
      subtitle={
        <>
          <span className="hidden md:inline">
            {formatINR0(r.total)} across {plural(r.count, "unpaid invoice")}
          </span>
          {r.overdue > 0 ? <span className="font-medium text-danger md:hidden">{formatINR0(r.overdue)} overdue</span> : <span className="md:hidden">{formatINR0(r.total)} unpaid</span>}
        </>
      }
      table={{
        columns: [{ label: "Age" }, { label: "Amount", align: "right" }, { label: "Share", align: "right" }],
        rows: r.buckets.map((b) => [b.bucket, formatINR0(b.value), pct(b.value, r.total)]),
      }}
    >
      <StackedBar
        label={`${formatINR0(r.total)} is unpaid; ${formatINR0(r.overdue)} of it is past due.`}
        legend
        format={formatINR0}
        segments={r.buckets.map((b, i) => ({ key: b.bucket, label: b.bucket, value: b.value, color: AGE_COLOR[i]!, href: i === 0 ? "/sales?status=invoiced" : "/sales?status=overdue" }))}
      />
      {r.overdue > 0 ? (
        <div className="hidden md:block">
          <ButtonLink href="/sales?status=overdue">
            <FileText className="size-4" aria-hidden />
            View overdue invoices
          </ButtonLink>
        </div>
      ) : null}
    </ChartCard>
  );
}

/* ------------------------------------------------------------------ */
/* Recent activity · Top sellers                                       */
/* ------------------------------------------------------------------ */

export function ActivityCard({ m, state, now }: { m: DashboardModel; state: InventoryState; now: Date }) {
  return (
    <Card className="hidden min-w-0 flex-col md:flex">
      <div className="flex items-center justify-between border-b border-ink-200 px-5 py-4">
        <h2 className="text-h2 text-ink-950">Recent activity</h2>
        <Link href="/stock" className="text-[14px] font-medium text-brand-700 hover:text-brand-800">
          Stock history
        </Link>
      </div>
      <div className="px-5 py-2">
        <ActivityFeed entries={m.activity} state={state} now={now} className="grid gap-x-8 sm:grid-cols-2" />
      </div>
    </Card>
  );
}

export function TopSellersCard({ m, periodLabel }: { m: DashboardModel; periodLabel: string }) {
  const max = Math.max(1, ...m.top.map((t) => t.net));
  return (
    <ChartCard
      className="hidden md:flex"
      title={periodLabel === "this month" ? "Top sellers this month" : `Top sellers, ${periodLabel}`}
      action={
        <Link href="/reports" className="text-[14px] font-medium text-brand-700 hover:text-brand-800">
          Sales report
        </Link>
      }
      table={{
        columns: [{ label: "Item" }, { label: "Sold", align: "right" }, { label: "Net sales", align: "right" }],
        rows: m.top.map((t) => [t.item.name, unitCount(t.units, t.item.unit), formatINR0(t.net)]),
      }}
      note={<p className="text-[12px] text-ink-500">Net sales, {formatShortDate(m.range.from)}–{formatShortDate(m.range.to)}</p>}
    >
      {m.top.length === 0 ? (
        <p className="py-6 text-center text-small text-ink-500">No invoices in this period yet.</p>
      ) : (
        <ol
          className="flex flex-col gap-3.5"
          aria-label={`${m.top[0]!.item.name} sold the most: ${formatINR0(m.top[0]!.net)}.`}
        >
          {m.top.map((t) => (
            <li key={t.item.id} className="flex flex-col gap-1.5">
              <div className="flex items-baseline justify-between gap-3 text-[13px]">
                <Link href={`/stock/${t.item.id}`} className="truncate font-medium text-ink-950 hover:text-brand-700">
                  {t.item.name}
                </Link>
                <span className="shrink-0 text-ink-500 tabular-nums">
                  {unitCount(t.units, t.item.unit)} · <b className="font-semibold text-ink-950">{formatINR0(t.net)}</b>
                </span>
              </div>
              <span className="h-2 rounded-full bg-ink-100">
                <span className="block h-2 rounded-full" style={{ width: `${(t.net / max) * 100}%`, background: SERIES.sales }} />
              </span>
            </li>
          ))}
        </ol>
      )}
    </ChartCard>
  );
}
