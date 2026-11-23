"use client";

import Link from "next/link";
import { ChevronRight, Clock, Package, Plus, ReceiptText, ShoppingCart, TrendingDown, TrendingUp, TriangleAlert, CircleCheck, X } from "lucide-react";
import { useMemo } from "react";
import { Hydrated, Page, PageHeader } from "@/components/layout/page";
import { ActivityFeed } from "@/components/shared/activity-feed";
import { BarChart, Legend } from "@/components/shared/bar-chart";
import { Badge, StockBadge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { DataTable, TwoLine, type Column } from "@/components/ui/data-table";
import { EmptyState, StatTile, StockLevelBar } from "@/components/ui/misc";
import { dashboardKpis, lowStockAlerts, recentActivity, weeklySalesPurchases, type LowStockAlert } from "@/lib/domain/selectors";
import {
  formatINR0,
  formatLakh,
  formatLongDate,
  formatNumber,
  formatShortDate,
  greeting,
  plural,
} from "@/lib/format";
import { useNow } from "@/lib/hooks/use-now";
import { useInventory } from "@/lib/store/inventory-store";

const SERIES = [
  { name: "Sales", color: "var(--color-chart-sales)" },
  { name: "Purchases", color: "var(--color-chart-purchases)" },
];

function DashboardContent() {
  const data = useInventory();
  const now = useNow();
  const scope = data.godownScope;
  const setScope = data.setGodownScope;

  const { kpis, alerts, activity, weeks } = useMemo(
    () => ({
      kpis: dashboardKpis(data, now, scope),
      alerts: lowStockAlerts(data),
      activity: recentActivity(data, 10),
      weeks: weeklySalesPurchases(data, now, 8, scope),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data.items, data.stock, data.sales, data.purchases, data.activity, scope, now],
  );

  const late = kpis.pendingPOs.late;
  const attention = kpis.stock.low + kpis.stock.out;
  const summary =
    attention === 0 && late.length === 0
      ? "Everything is in stock and every purchase order is on time."
      : [
          attention > 0 ? `${plural(attention, "item")} need${attention === 1 ? "s" : ""} attention` : null,
          late.length > 0 ? `${plural(late.length, "purchase order")} ${late.length === 1 ? "is" : "are"} late` : null,
        ]
          .filter(Boolean)
          .join(" and ") + ".";

  const scopedGodown = scope !== "all" ? data.godowns[scope] : null;

  const columns: Column<LowStockAlert>[] = [
    {
      key: "item",
      header: "Item",
      render: (r) => (
        <Link href={`/stock/${r.item.id}`} className="block hover:[&_span:first-child]:text-brand-700">
          <TwoLine primary={r.item.name} secondary={r.item.sku} mono />
        </Link>
      ),
    },
    { key: "status", header: "Status", render: (r) => <StockBadge status={r.status} /> },
    {
      key: "level",
      header: "Stock vs minimum",
      width: "136px",
      hideBelow: "sm",
      render: (r) => (
        <div className="flex flex-col gap-1.5">
          <span className="text-small tabular-nums">
            <b className="font-semibold text-ink-950">{formatNumber(r.total)}</b> / {r.item.minLevel} {r.item.unit}
          </span>
          <StockLevelBar qty={r.total} min={r.item.minLevel} status={r.status} />
        </div>
      ),
    },
    {
      key: "onorder",
      header: "On order",
      align: "right",
      hideBelow: "md",
      render: (r) =>
        r.pendingPO ? (
          <Link href={`/purchases/${r.pendingPO.id}`} className="text-small text-brand-700 hover:text-brand-800">
            {r.onOrder} · <span className="font-mono">{r.pendingPO.id}</span>
          </Link>
        ) : (
          <span className="text-ink-400">—</span>
        ),
    },
    {
      key: "action",
      header: "Action",
      srHeader: "Action",
      align: "right",
      render: (r) =>
        r.pendingPO ? (
          <ButtonLink size="sm" href={`/purchases/${r.pendingPO.id}`}>
            View PO
          </ButtonLink>
        ) : (
          <ButtonLink size="sm" variant="primary" href={`/purchases/new?item=${r.item.id}&qty=${r.suggestedQty}`}>
            Reorder {r.suggestedQty}
          </ButtonLink>
        ),
    },
  ];

  const change = kpis.salesChangePct;
  const weekGroups = weeks.map((w) => ({
    label: formatShortDate(w.start),
    values: [w.sales, w.purchases],
    partial: w.partial,
  }));
  const peak = weeks.reduce((m, w) => (w.sales > m.sales ? w : m), weeks[0]!);

  return (
    <Page>
      <PageHeader
        eyebrow={formatLongDate(now)}
        title={`${greeting(now)}, Rakesh`}
        description={summary}
        actions={
          <>
            <ButtonLink href="/purchases/new">
              <ShoppingCart className="size-4" aria-hidden />
              New purchase order
            </ButtonLink>
            <ButtonLink variant="primary" href="/sales/new">
              <Plus className="size-4" aria-hidden />
              New sales order
            </ButtonLink>
          </>
        }
      />

      {scopedGodown ? (
        <div className="-mt-2 flex flex-wrap items-center gap-2 text-small text-ink-500">
          <Badge tone="brand">Showing {scopedGodown.name} only</Badge>
          Stock value, sales and purchase orders are for this godown. Low-stock alerts use totals across godowns.
          <button type="button" onClick={() => setScope("all")} className="inline-flex items-center gap-1 font-medium text-brand-700 hover:text-brand-800">
            <X className="size-3.5" aria-hidden /> Show all
          </button>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile
          label="Stock value"
          icon={Package}
          href="/stock"
          value={formatINR0(kpis.stock.value)}
          sub={`${kpis.stock.items} items · ${formatNumber(kpis.stock.units)} units${scope === "all" ? ` in ${Object.keys(data.godowns).length} godowns` : ` in ${scopedGodown?.name}`}`}
        />
        <StatTile
          label="Sales this month"
          icon={ReceiptText}
          href="/reports?tab=sales"
          value={formatINR0(kpis.salesMtd)}
          sub={
            change === null ? (
              `${plural(kpis.salesMtdCount, "invoice")} this month`
            ) : (
              <span className={`inline-flex items-center gap-1.5 ${change >= 0 ? "text-success" : "text-danger"}`}>
                {change >= 0 ? <TrendingUp className="size-3.5" aria-hidden /> : <TrendingDown className="size-3.5" aria-hidden />}
                {Math.abs(change).toFixed(1)}% vs last month (same days)
              </span>
            )
          }
        />
        <StatTile
          label="Pending purchase orders"
          icon={ShoppingCart}
          href="/purchases?status=pending"
          value={
            <>
              {kpis.pendingPOs.count}{" "}
              <span className="text-[16px] font-medium tracking-normal text-ink-500">· {formatLakh(kpis.pendingPOs.value)}</span>
            </>
          }
          sub={
            late.length > 0 ? (
              <span className="inline-flex items-center gap-1.5 text-warning">
                <Clock className="size-3.5" aria-hidden />
                {late.length} late · {late[0]!.id} was due {formatShortDate(late[0]!.expectedDate)}
              </span>
            ) : (
              "All on schedule"
            )
          }
        />
        <StatTile
          label="Low stock items"
          icon={TriangleAlert}
          tone={attention > 0 ? "warning" : "brand"}
          href="/stock?status=attention"
          value={attention}
          sub={
            attention > 0 ? (
              <span className="flex flex-wrap gap-2">
                <Badge tone="warning" icon={TriangleAlert}>
                  {kpis.stock.low} low
                </Badge>
                <Badge tone="danger" icon={X}>
                  {kpis.stock.out} out
                </Badge>
              </span>
            ) : (
              "Everything above minimum"
            )
          }
        />
      </div>

      <div className="flex flex-wrap items-start gap-6">
        <Card className="min-w-0 flex-[3_1_520px] overflow-hidden">
          <CardHeader
            title="Low stock alerts"
            description="At or below minimum level, most urgent first"
            action={
              <Link href="/stock?status=attention" className="inline-flex items-center gap-1 text-[14px] font-medium text-brand-700 hover:text-brand-800">
                View all <ChevronRight className="size-3.5" aria-hidden />
              </Link>
            }
          />
          <DataTable
            columns={columns}
            rows={alerts}
            getKey={(r) => r.item.id}
            caption="Low stock alerts"
            dense
            mobileRow={(r) => (
              <div className="flex items-center gap-3">
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <Link href={`/stock/${r.item.id}`} className="truncate font-medium text-ink-950">
                    {r.item.name}
                  </Link>
                  <span className="text-[12px] text-ink-500">
                    {r.total} / min {r.item.minLevel}
                    {r.pendingPO ? ` · ${r.onOrder} on order` : ""}
                  </span>
                </div>
                <StockBadge status={r.status} short />
                {r.pendingPO ? null : (
                  <ButtonLink size="sm" variant="primary" href={`/purchases/new?item=${r.item.id}&qty=${r.suggestedQty}`}>
                    Reorder
                  </ButtonLink>
                )}
              </div>
            )}
            empty={
              <EmptyState
                icon={CircleCheck}
                title="Nothing to reorder"
                description="Every item is above its minimum level. Items show up here as soon as they drop to it."
              />
            }
          />
        </Card>

        <Card className="min-w-0 flex-[2_1_340px]">
          <CardHeader title="Recent activity" action={<Link href="/stock" className="text-[14px] font-medium text-brand-700 hover:text-brand-800">Stock history</Link>} />
          <div className="px-5 pt-2 pb-3">
            <ActivityFeed entries={activity} state={data} now={now} />
          </div>
        </Card>
      </div>

      <Card className="flex flex-col gap-5 p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-col gap-0.5">
            <h2 className="text-h2">Sales vs purchases</h2>
            <span className="text-small text-ink-500">Last 8 weeks, net of GST · purchases by order date</span>
          </div>
          <Legend series={SERIES} />
        </div>
        <BarChart
          groups={weekGroups}
          series={SERIES}
          ariaLabel={`Weekly sales and purchases for the last 8 weeks. Sales peaked at ${formatINR0(peak.sales)} in the week of ${formatShortDate(peak.start)}.`}
        />
      </Card>
    </Page>
  );
}

export function DashboardView() {
  return (
    <Hydrated>
      <DashboardContent />
    </Hydrated>
  );
}
