"use client";

import * as Popover from "@radix-ui/react-popover";
import Link from "next/link";
import { Calendar, Download, Printer } from "lucide-react";
import { useMemo, useState } from "react";
import { Hydrated, Page, PageHeader } from "@/components/layout/page";
import { BarChart, Legend } from "@/components/shared/bar-chart";
import { PRESETS, rangeLabel } from "@/components/shared/date-range";
import { FilterSelect, Tabs } from "@/components/shared/filters";
import { Badge, POBadge, StockBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { DataTable, TwoLine, type Column } from "@/components/ui/data-table";
import { EmptyState, MiniStat } from "@/components/ui/misc";
import { downloadCSV, type Cell } from "@/lib/csv";
import { addDays } from "@/lib/domain/dates";
import { grandTotal, subtotal } from "@/lib/domain/money";
import {
  purchaseReport,
  resolveRange,
  salesReport,
  stockReport,
  type DateRange,
  type ItemRow,
  type RangePreset,
} from "@/lib/domain/selectors";
import { CATEGORIES, type Category, type InventoryState } from "@/lib/domain/types";
import { formatDate, formatINR, formatINR0, formatNumber, formatPct, formatShortDate, plural, toDateInput } from "@/lib/format";
import { useNow } from "@/lib/hooks/use-now";
import { useGodownFilter } from "@/lib/hooks/use-godown-filter";
import { useUrlFilters } from "@/lib/hooks/use-url-filters";
import { useInventory } from "@/lib/store/inventory-store";
import { cn } from "@/lib/utils";
import { BarChart3 } from "lucide-react";

type Tab = "stock" | "sales" | "purchases";

function ShareBar({ value }: { value: number }) {
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-20 rounded-full bg-ink-100">
        <div className="h-1.5 rounded-full bg-brand-600" style={{ width: `${Math.min(100, value * 100)}%` }} />
      </div>
      <span className="w-9 text-right text-small tabular-nums">{Math.round(value * 100)}%</span>
    </div>
  );
}

function short(r: DateRange) {
  const end = addDays(r.to, -1);
  return `${formatShortDate(r.from)}–${formatShortDate(end)}`;
}

/* ---------------- Range control (segmented presets + custom popover) ---------------- */

function RangeControl({
  preset,
  from,
  to,
  now,
  onChange,
  disabled,
}: {
  preset: RangePreset;
  from: string;
  to: string;
  now: Date;
  onChange: (v: { range: string | null; from: string | null; to: string | null }) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [cFrom, setCFrom] = useState(from || toDateInput(addDays(now, -30)));
  const [cTo, setCTo] = useState(to || toDateInput(now));
  return (
    <div role="group" aria-label="Date range" className={cn("inline-flex flex-wrap rounded-md border border-ink-200 bg-white p-0.5", disabled && "opacity-50")}>
      {PRESETS.filter((p) => p.key !== "custom").map((p) => (
        <button
          key={p.key}
          type="button"
          disabled={disabled}
          aria-pressed={preset === p.key}
          onClick={() => onChange({ range: p.key === "this-month" ? null : p.key, from: null, to: null })}
          className={cn(
            "h-8 rounded-[6px] px-3 text-[13px] font-medium whitespace-nowrap",
            preset === p.key ? "bg-ink-950 text-white" : "text-ink-700 hover:bg-ink-50",
          )}
        >
          {p.label}
        </button>
      ))}
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger
          disabled={disabled}
          aria-pressed={preset === "custom"}
          className={cn(
            "inline-flex h-8 items-center gap-1.5 rounded-[6px] px-3 text-[13px] font-medium whitespace-nowrap",
            preset === "custom" ? "bg-ink-950 text-white" : "text-ink-700 hover:bg-ink-50",
          )}
        >
          <Calendar className="size-3.5" aria-hidden />
          Custom
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content align="end" sideOffset={6} className="z-50 w-[280px] rounded-lg border border-ink-200 bg-white p-3 shadow-md">
            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1 text-[12px] text-ink-500">
                From
                <input type="date" value={cFrom} onChange={(e) => setCFrom(e.target.value)} className="h-9 rounded-md border border-ink-200 px-2 text-[13px] text-ink-950" />
              </label>
              <label className="flex flex-col gap-1 text-[12px] text-ink-500">
                To
                <input type="date" value={cTo} onChange={(e) => setCTo(e.target.value)} className="h-9 rounded-md border border-ink-200 px-2 text-[13px] text-ink-950" />
              </label>
            </div>
            <Button
              size="sm"
              variant="primary"
              className="mt-3 w-full"
              disabled={!cFrom || !cTo || cFrom > cTo}
              onClick={() => {
                onChange({ range: "custom", from: cFrom, to: cTo });
                setOpen(false);
              }}
            >
              Apply
            </Button>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}

/* ---------------- Stock tab ---------------- */

function StockTab({ data, godown, category, setFilter }: { data: InventoryState; godown: string; category: string; setFilter: (k: string, v: string) => void }) {
  const report = useMemo(
    () => stockReport(data, { godown: godown === "all" ? "all" : godown, category: category as Category | "all" }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data.items, data.stock, godown, category],
  );
  const godowns = Object.values(data.godowns);
  const itemCols: Column<ItemRow>[] = [
    { key: "item", header: "Item", sortValue: (r) => r.item.name, render: (r) => <Link href={`/stock/${r.item.id}`} className="hover:text-brand-700"><TwoLine primary={r.item.name} secondary={r.item.sku} mono /></Link> },
    { key: "cat", header: "Category", hideBelow: "md", sortValue: (r) => r.item.category, render: (r) => r.item.category },
    { key: "qty", header: "Qty", align: "right", sortValue: (r) => r.scopedQty, render: (r) => formatNumber(r.scopedQty) },
    { key: "cost", header: "Cost", align: "right", hideBelow: "md", sortValue: (r) => r.item.costPrice, render: (r) => formatINR(r.item.costPrice) },
    { key: "value", header: "Value", align: "right", sortValue: (r) => r.value, render: (r) => formatINR0(r.value) },
    { key: "status", header: "Status", render: (r) => <StockBadge status={r.status} /> },
  ];
  const [sort, setSort] = useState<{ key: string; dir: "asc" | "desc" }>({ key: "value", dir: "desc" });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-2">
        <FilterSelect label="Godown" value={godown} onChange={(v) => setFilter("godown", v)} options={godowns.map((g) => ({ value: g.id, label: g.name }))} />
        <FilterSelect label="Category" value={category} onChange={(v) => setFilter("category", v)} options={CATEGORIES.map((c) => ({ value: c, label: c }))} />
        <span className="text-small text-ink-500">Stock is as of today; the date range doesn&apos;t apply.</span>
      </div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <MiniStat label="Stock value" value={formatINR0(report.totalValue)} sub="at cost price" />
        <MiniStat label="Units" value={formatNumber(report.totalUnits)} sub={plural(report.rows.length, "item")} />
        <MiniStat label="Low stock" value={report.low} sub="at or below minimum" subTone={report.low ? "warning" : undefined} />
        <MiniStat label="Out of stock" value={report.out} sub={report.out ? "reorder now" : "none"} subTone={report.out ? "danger" : undefined} />
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Card className="overflow-hidden">
          <CardHeader title="Valuation by category" description="At cost price" />
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-[14px]">
              <thead>
                <tr>
                  <th scope="col" className="bg-ink-50 px-4 py-2 text-left caption">Category</th>
                  <th scope="col" className="bg-ink-50 px-4 py-2 text-right caption">Units</th>
                  {godowns.map((g) => (
                    <th key={g.id} scope="col" className="hidden bg-ink-50 px-4 py-2 text-right caption md:table-cell">{g.name}</th>
                  ))}
                  <th scope="col" className="bg-ink-50 px-4 py-2 text-right caption">Value</th>
                  <th scope="col" className="hidden bg-ink-50 px-4 py-2 text-left caption sm:table-cell">Share</th>
                </tr>
              </thead>
              <tbody>
                {report.byCategory.map((c) => (
                  <tr key={c.category} className="border-t border-ink-100">
                    <td className="px-4 py-2.5 font-medium text-ink-950">{c.category}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{formatNumber(c.units)}</td>
                    {godowns.map((g) => (
                      <td key={g.id} className="hidden px-4 py-2.5 text-right tabular-nums md:table-cell">{formatINR0(c.byGodown[g.id] ?? 0)}</td>
                    ))}
                    <td className="px-4 py-2.5 text-right font-medium text-ink-950 tabular-nums">{formatINR0(c.value)}</td>
                    <td className="hidden px-4 py-2.5 sm:table-cell">
                      <ShareBar value={report.totalValue ? c.value / report.totalValue : 0} />
                    </td>
                  </tr>
                ))}
                <tr className="border-t border-ink-200 bg-ink-50 font-semibold text-ink-950">
                  <td className="px-4 py-2.5">Total</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{formatNumber(report.totalUnits)}</td>
                  {report.byGodown.map((g) => (
                    <td key={g.godown.id} className="hidden px-4 py-2.5 text-right tabular-nums md:table-cell">{formatINR0(g.value)}</td>
                  ))}
                  <td className="px-4 py-2.5 text-right tabular-nums">{formatINR0(report.totalValue)}</td>
                  <td className="hidden sm:table-cell" />
                </tr>
              </tbody>
            </table>
          </div>
        </Card>
        <div className="flex flex-col gap-4">
          {report.byGodown.map((g) => (
            <Card key={g.godown.id} className="flex flex-col gap-2 p-5">
              <div className="flex items-center justify-between">
                <span className="caption">{g.godown.name}</span>
                <span className="text-small text-ink-500">{g.godown.label}</span>
              </div>
              <span className="text-[22px] leading-7 font-semibold text-ink-950 tabular-nums">{formatINR0(g.value)}</span>
              <span className="text-small text-ink-500">
                {formatNumber(g.units)} units · {report.totalValue ? formatPct((g.value / report.totalValue) * 100, 0) : "0%"} of value
              </span>
            </Card>
          ))}
        </div>
      </div>
      <Card className="overflow-hidden">
        <CardHeader title="Items" description="Sorted by value" />
        <DataTable
          columns={itemCols}
          rows={report.rows}
          getKey={(r) => r.item.id}
          compact
          sort={sort}
          onSortChange={(key, dir) => setSort({ key, dir })}
          footerNote={`${report.rows.length} items`}
          noResults={<EmptyState icon={BarChart3} title="No items in this view" description="Try another godown or category." />}
        />
      </Card>
    </div>
  );
}

/* ---------------- Sales tab ---------------- */

function SalesTab({ report, range, compare }: { report: ReturnType<typeof salesReport>; range: DateRange; compare: DateRange }) {
  const series = [
    { name: short(range), color: "var(--color-chart-sales)" },
    { name: `Same days ${formatShortDate(compare.from).split(" ")[1] ?? "before"}`, color: "var(--color-chart-compare)" },
  ];
  const groups = report.buckets.map((b) => ({
    label: short({ from: b.from, to: b.to }),
    sublabel: formatINR0(b.net),
    values: [b.net, b.prevNet],
  }));
  const rec = report.receivables;
  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <MiniStat
          label="Net sales"
          value={formatINR0(report.net)}
          sub={report.changePct === null ? `${plural(report.count, "invoice")}` : `${report.changePct >= 0 ? "▲" : "▼"} ${Math.abs(report.changePct).toFixed(1)}% vs previous period`}
          subTone={report.changePct === null ? undefined : report.changePct >= 0 ? "success" : "danger"}
        />
        <MiniStat label="GST collected" value={formatINR0(report.gst)} sub={`Invoiced total ${formatINR0(report.total)}`} />
        <MiniStat label="Gross margin" value={formatINR0(report.margin)} sub={`${report.marginPct.toFixed(1)}% of net sales`} />
        <MiniStat
          label="Outstanding"
          value={formatINR0(rec.outstanding)}
          sub={rec.overdueCount ? `${formatINR0(rec.overdue)} overdue · ${plural(rec.overdueCount, "invoice")}` : "Nothing overdue"}
          subTone={rec.overdueCount ? "danger" : undefined}
        />
      </div>
      <Card className="flex flex-col gap-5 p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-col gap-0.5">
            <h2 className="text-h2">Net sales by week</h2>
            <span className="text-small text-ink-500">{plural(report.count, "invoice")} in the period · excluding GST</span>
          </div>
          <Legend series={series} />
        </div>
        {report.buckets.length ? (
          <BarChart
            groups={groups}
            series={series}
            barWidth={28}
            ariaLabel={`Net sales by week: ${report.buckets.map((b) => `${short({ from: b.from, to: b.to })} ${formatINR0(b.net)} vs ${formatINR0(b.prevNet)} in the previous period`).join("; ")}.`}
          />
        ) : null}
      </Card>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="overflow-hidden">
          <CardHeader title="Top items" description="by net sales" />
          {report.topItems.length ? (
            <table className="w-full border-collapse text-[14px]">
              <thead>
                <tr>
                  <th scope="col" className="bg-ink-50 px-4 py-2 text-left caption">Item</th>
                  <th scope="col" className="bg-ink-50 px-4 py-2 text-right caption">Units</th>
                  <th scope="col" className="bg-ink-50 px-4 py-2 text-right caption">Net sales</th>
                  <th scope="col" className="hidden bg-ink-50 px-4 py-2 text-left caption sm:table-cell">Share</th>
                </tr>
              </thead>
              <tbody>
                {report.topItems.slice(0, 5).map((t) => (
                  <tr key={t.item.id} className="border-t border-ink-100">
                    <td className="px-4 py-2.5"><Link href={`/stock/${t.item.id}`} className="text-ink-950 hover:text-brand-700">{t.item.name}</Link></td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{formatNumber(t.units)}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{formatINR0(t.net)}</td>
                    <td className="hidden px-4 py-2.5 sm:table-cell"><ShareBar value={t.share} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <EmptyState icon={BarChart3} title="No sales in this period" description="Pick a wider date range." />
          )}
        </Card>
        <Card className="overflow-hidden">
          <CardHeader title="Top customers" description="by net sales" />
          {report.topCustomers.length ? (
            <table className="w-full border-collapse text-[14px]">
              <thead>
                <tr>
                  <th scope="col" className="bg-ink-50 px-4 py-2 text-left caption">Customer</th>
                  <th scope="col" className="bg-ink-50 px-4 py-2 text-right caption">Invoices</th>
                  <th scope="col" className="bg-ink-50 px-4 py-2 text-right caption">Net sales</th>
                  <th scope="col" className="bg-ink-50 px-4 py-2 text-right caption">Outstanding</th>
                </tr>
              </thead>
              <tbody>
                {report.topCustomers.slice(0, 5).map((c) => (
                  <tr key={c.customer.id} className="border-t border-ink-100">
                    <td className="px-4 py-2.5">
                      <Link href={`/customers/${c.customer.id}`} className="hover:[&_span:first-child]:text-brand-700">
                        <TwoLine primary={c.customer.name} secondary={c.customer.city} />
                      </Link>
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{c.invoices}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{formatINR0(c.net)}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{c.outstanding ? formatINR0(c.outstanding) : <span className="text-ink-400">—</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <EmptyState icon={BarChart3} title="No customers billed" description="Pick a wider date range." />
          )}
        </Card>
      </div>
    </div>
  );
}

/* ---------------- Purchases tab ---------------- */

function PurchasesTab({ report, data, now }: { report: ReturnType<typeof purchaseReport>; data: InventoryState; now: Date }) {
  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <MiniStat label="Total purchased" value={formatINR0(report.total)} sub={`${plural(report.count, "order")} placed`} />
        <MiniStat label="Received" value={formatINR0(report.received)} sub={plural(report.receivedCount, "order")} subTone="success" />
        <MiniStat label="Pending" value={formatINR0(report.pending)} sub={plural(report.pendingCount, "order")} subTone={report.pendingCount ? "warning" : undefined} />
        <MiniStat
          label="Late POs"
          value={report.late.length}
          sub={report.late[0] ? `${report.late[0].id} due ${formatShortDate(report.late[0].expectedDate)}` : "All on time"}
          subTone={report.late.length ? "danger" : undefined}
        />
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <Card className="overflow-hidden">
          <CardHeader title="By supplier" description="Orders placed in the period, incl. GST" />
          {report.bySupplier.length ? (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-[14px]">
                <thead>
                  <tr>
                    <th scope="col" className="bg-ink-50 px-4 py-2 text-left caption">Supplier</th>
                    <th scope="col" className="bg-ink-50 px-4 py-2 text-right caption">Orders</th>
                    <th scope="col" className="hidden bg-ink-50 px-4 py-2 text-right caption sm:table-cell">Received</th>
                    <th scope="col" className="hidden bg-ink-50 px-4 py-2 text-right caption sm:table-cell">Pending</th>
                    <th scope="col" className="bg-ink-50 px-4 py-2 text-right caption">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {report.bySupplier.map((r) => (
                    <tr key={r.supplier.id} className="border-t border-ink-100">
                      <td className="px-4 py-2.5">
                        <Link href={`/suppliers/${r.supplier.id}`} className="hover:[&_span:first-child]:text-brand-700">
                          <TwoLine primary={r.supplier.name} secondary={r.supplier.city} />
                        </Link>
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{r.count}</td>
                      <td className="hidden px-4 py-2.5 text-right tabular-nums sm:table-cell">{formatINR0(r.received)}</td>
                      <td className="hidden px-4 py-2.5 text-right tabular-nums sm:table-cell">{r.pending ? formatINR0(r.pending) : <span className="text-ink-400">—</span>}</td>
                      <td className="px-4 py-2.5 text-right font-medium text-ink-950 tabular-nums">{formatINR0(r.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState icon={BarChart3} title="No purchase orders in this period" description="Pick a wider date range." />
          )}
        </Card>
        <Card className="overflow-hidden">
          <CardHeader title="Late purchase orders" description="Pending past the expected date" />
          {report.late.length ? (
            <ul className="divide-y divide-ink-100">
              {report.late.map((po) => (
                <li key={po.id}>
                  <Link href={`/purchases/${po.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-ink-50">
                    <div className="flex min-w-0 flex-1 flex-col">
                      <span className="text-[14px] font-medium text-ink-950">
                        <span className="font-mono">{po.id}</span> · {data.suppliers[po.supplierId]?.name}
                      </span>
                      <span className="text-[12px] text-ink-500">
                        Was due {formatDate(po.expectedDate)} · {formatINR0(grandTotal(po.lines))}
                      </span>
                    </div>
                    <POBadge status="late" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-5 py-8 text-center text-small text-ink-500">No late purchase orders. </p>
          )}
        </Card>
      </div>
      <Card className="overflow-hidden">
        <CardHeader title="Orders in the period" />
        {report.orders.length ? (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-[14px]">
              <thead>
                <tr>
                  <th scope="col" className="bg-ink-50 px-4 py-2 text-left caption">PO no.</th>
                  <th scope="col" className="bg-ink-50 px-4 py-2 text-left caption">Supplier</th>
                  <th scope="col" className="hidden bg-ink-50 px-4 py-2 text-left caption md:table-cell">Order date</th>
                  <th scope="col" className="bg-ink-50 px-4 py-2 text-right caption">Amount</th>
                  <th scope="col" className="bg-ink-50 px-4 py-2 text-left caption">Status</th>
                </tr>
              </thead>
              <tbody>
                {report.orders.map((po) => (
                  <tr key={po.id} className="border-t border-ink-100">
                    <td className="px-4 py-2.5"><Link href={`/purchases/${po.id}`} className="font-mono text-[13px] font-medium text-brand-700">{po.id}</Link></td>
                    <td className="px-4 py-2.5">{data.suppliers[po.supplierId]?.name}</td>
                    <td className="hidden px-4 py-2.5 md:table-cell">{formatDate(po.orderDate)}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{formatINR(grandTotal(po.lines))}</td>
                    <td className="px-4 py-2.5">
                      <POBadge status={po.status === "pending" && report.late.some((l) => l.id === po.id) ? "late" : po.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState icon={BarChart3} title="No purchase orders in this period" />
        )}
      </Card>
      <span className="text-small text-ink-500">As of {formatDate(now)}.</span>
    </div>
  );
}

/* ---------------- Page ---------------- */

function ReportsContent() {
  const data = useInventory();
  const now = useNow();
  const { get, set } = useUrlFilters();
  const tab = (get("tab", "sales") as Tab) || "sales";
  const preset = (get("range", "this-month") as RangePreset) || "this-month";
  const from = get("from");
  const to = get("to");
  const gf = useGodownFilter();
  const godown = gf.value;
  const category = get("category", "all");

  const { range, compare } = resolveRange(preset, now, { from, to });
  const scope = godown === "all" ? "all" : godown;
  const sales = useMemo(
    () => salesReport(data, range, compare, now, scope),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data.sales, data.items, range.from.getTime(), range.to.getTime(), compare.from.getTime(), scope],
  );
  const purchases = useMemo(
    () => purchaseReport(data, range, now, scope),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data.purchases, range.from.getTime(), range.to.getTime(), scope],
  );

  const rangeText = `${rangeLabel(range)}`;
  const description =
    tab === "stock"
      ? `Stock report · as of ${formatDate(now)}`
      : tab === "sales"
        ? `Sales report · ${rangeText} · compared with ${rangeLabel(compare)}`
        : `Purchase report · ${rangeText}`;

  const exportCsv = () => {
    let rows: Cell[][] = [];
    let name = "";
    if (tab === "stock") {
      const r = stockReport(data, { godown: scope, category: category as Category | "all" });
      name = `stock-report-${toDateInput(now)}`;
      rows = [
        ["SKU", "Item", "Category", ...Object.values(data.godowns).map((g) => g.name), "Total", "Min level", "Cost price", "Value", "Status"],
        ...r.rows.map((x) => [
          x.item.sku,
          x.item.name,
          x.item.category,
          ...Object.values(data.godowns).map((g) => x.byGodown[g.id] ?? 0),
          x.total,
          x.item.minLevel,
          x.item.costPrice,
          x.value.toFixed(2),
          x.status,
        ]),
      ];
    } else if (tab === "sales") {
      name = `sales-report-${toDateInput(range.from)}-to-${toDateInput(addDays(range.to, -1))}`;
      rows = [
        ["Invoice", "Customer", "Godown", "Invoice date", "Net", "GST", "Total", "Status"],
        ...sales.invoices
          .sort((a, b) => a.invoicedAt!.localeCompare(b.invoicedAt!))
          .map((so) => {
            const net = subtotal(so.lines);
            const total = grandTotal(so.lines);
            return [so.id, data.customers[so.customerId]?.name, data.godowns[so.godownId]?.name, formatDate(so.invoicedAt!), net.toFixed(2), (total - net).toFixed(2), total.toFixed(2), so.status];
          }),
        [],
        ["Total", "", "", "", sales.net.toFixed(2), sales.gst.toFixed(2), sales.total.toFixed(2), ""],
      ];
    } else {
      name = `purchase-report-${toDateInput(range.from)}-to-${toDateInput(addDays(range.to, -1))}`;
      rows = [
        ["PO no.", "Supplier", "Godown", "Order date", "Expected", "Received", "Total", "Status"],
        ...purchases.orders.map((po) => [
          po.id,
          data.suppliers[po.supplierId]?.name,
          data.godowns[po.godownId]?.name,
          formatDate(po.orderDate),
          formatDate(po.expectedDate),
          po.receivedAt ? formatDate(po.receivedAt) : "",
          grandTotal(po.lines).toFixed(2),
          po.status,
        ]),
      ];
    }
    downloadCSV(name, rows);
  };

  return (
    <Page>
      <PageHeader
        title="Reports"
        description={description}
        actions={
          <>
            <Button onClick={() => window.print()} className="no-print">
              <Printer className="size-4" aria-hidden />
              Print
            </Button>
            <Button onClick={exportCsv} className="no-print">
              <Download className="size-4" aria-hidden />
              Export CSV
            </Button>
          </>
        }
      />
      <div className="no-print flex flex-wrap items-end justify-between gap-4 border-b border-ink-200">
        <Tabs<Tab>
          label="Report"
          value={tab}
          onChange={(k) => set({ tab: k === "sales" ? null : k })}
          className="border-b-0 px-0"
          tabs={[
            { key: "stock", label: "Stock" },
            { key: "sales", label: "Sales" },
            { key: "purchases", label: "Purchases" },
          ]}
        />
        <div className="pb-2">
          <RangeControl preset={preset} from={from} to={to} now={now} onChange={(v) => set(v)} disabled={tab === "stock"} />
        </div>
      </div>
      {godown !== "all" && tab !== "stock" ? (
        <div className="-mt-2 flex items-center gap-2 text-small text-ink-500">
          <Badge tone="brand">{data.godowns[godown]?.name} only</Badge>
          <button type="button" className="font-medium text-brand-700" onClick={() => gf.set("all")}>
            Show all godowns
          </button>
        </div>
      ) : null}
      {tab === "stock" ? (
        <StockTab
          data={data}
          godown={godown}
          category={category}
          setFilter={(k, v) => (k === "godown" ? gf.set(v) : set({ [k]: v }))}
        />
      ) : tab === "sales" ? (
        <SalesTab report={sales} range={range} compare={compare} />
      ) : (
        <PurchasesTab report={purchases} data={data} now={now} />
      )}
    </Page>
  );
}

export function ReportsView() {
  return (
    <Hydrated>
      <ReportsContent />
    </Hydrated>
  );
}
