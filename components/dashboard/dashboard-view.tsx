"use client";

import { Plus, ShoppingCart, X } from "lucide-react";
import { useMemo } from "react";
import { Hydrated, Page } from "@/components/layout/page";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { formatLongDate, greeting } from "@/lib/format";
import { useNow } from "@/lib/hooks/use-now";
import { useUrlFilters } from "@/lib/hooks/use-url-filters";
import { useInventory } from "@/lib/store/inventory-store";
import { cn } from "@/lib/utils";
import { BriefingStrip, MobileBriefing } from "./briefing";
import {
  ActivityCard,
  MobileHealth,
  MoneyCard,
  SalesPurchasesCard,
  StockHealthCard,
  TopSellersCard,
  ValueChangeCard,
  ValueSplitCard,
} from "./cards";
import { dashboardModel, PERIODS, type Period } from "./data";
import { KpiTiles, MobileKpis, SecondaryMetrics } from "./kpis";
import { NeedsReordering, RunsOutSoonest } from "./reorder";

function PeriodSwitch({ value, onChange }: { value: Period; onChange: (p: Period) => void }) {
  return (
    <div role="radiogroup" aria-label="Period" className="inline-flex h-9 items-center rounded-md border border-ink-200 bg-ink-50 p-0.5">
      {PERIODS.map((p) => (
        <button
          key={p.key}
          type="button"
          role="radio"
          aria-checked={value === p.key}
          onClick={() => onChange(p.key)}
          className={cn(
            "h-8 rounded-[6px] px-3 text-[13px] font-medium transition-colors",
            value === p.key ? "bg-white text-ink-950 shadow-xs" : "text-ink-500 hover:text-ink-950",
          )}
        >
          {p.label}
        </button>
      ))}
    </div>
  );
}

function DashboardContent() {
  const data = useInventory();
  const now = useNow();
  const scope = data.godownScope;
  const { get, set } = useUrlFilters();
  const raw = get("period", "month");
  const period: Period = raw === "7d" || raw === "quarter" ? raw : "month";
  const day = Math.floor(now.getTime() / 864e5);

  const m = useMemo(
    () => dashboardModel(data, now, scope, period),
    // recompute when the data, scope, period or day changes (analytics caches by day)
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data.items, data.stock, data.movements, data.sales, data.purchases, data.activity, data.transfers, scope, period, day],
  );

  const scopedGodown = scope !== "all" ? data.godowns[scope] : null;
  const where = scopedGodown ? scopedGodown.name : "all godowns";
  const periodLabel = period === "month" ? "this month" : period === "7d" ? "last 7 days" : "this quarter";

  return (
    <Page className="gap-5 md:gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-small text-ink-500">
            <span className="hidden md:inline">{formatLongDate(now)}</span>
            <span className="md:hidden">{formatLongDate(now).replace(/ d{4}$/, "")}</span> · {where}
          </span>
          <h1 className="text-h1 text-ink-950">{greeting(now)}, Rakesh</h1>
        </div>
        <div className="hidden flex-wrap items-center gap-2 md:flex">
          <PeriodSwitch value={period} onChange={(p) => set({ period: p === "month" ? null : p })} />
          <ButtonLink href="/purchases/new">
            <ShoppingCart className="size-4" aria-hidden />
            New purchase order
          </ButtonLink>
          <ButtonLink variant="primary" href="/sales/new">
            <Plus className="size-4" aria-hidden />
            New sales order
          </ButtonLink>
        </div>
      </div>

      {scopedGodown ? (
        <div className="-mt-2 flex flex-wrap items-center gap-2 text-small text-ink-500">
          <Badge tone="brand">Showing {scopedGodown.name} only</Badge>
          Stock value, sales, purchase orders and receivables are for this godown; health, aging and charts of stock movement cover both.
          <button
            type="button"
            onClick={() => data.setGodownScope("all")}
            className="inline-flex items-center gap-1 font-medium text-brand-700 hover:text-brand-800"
          >
            <X className="size-3.5" aria-hidden /> Show all
          </button>
        </div>
      ) : null}

      <BriefingStrip items={m.brief} />
      <MobileBriefing items={m.brief} />

      <KpiTiles m={m} period={period} now={now} />
      <MobileKpis m={m} period={period} now={now} />
      <SecondaryMetrics m={m} />

      <MobileHealth m={m} />
      <RunsOutSoonest rows={m.alerts} />

      <div className="grid gap-5 max-md:hidden md:gap-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <NeedsReordering rows={m.alerts} />
        <StockHealthCard m={m} />
      </div>

      {/* On mobile these rows dissolve so the cards can follow the mobile mockup order. */}
      <div className="grid gap-5 max-md:contents md:gap-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <ValueChangeCard m={m} periodLabel={periodLabel} />
        <div className="flex flex-col max-md:order-2 [&>*]:flex-1">
          <ValueSplitCard m={m} />
        </div>
      </div>

      <div className="grid gap-5 max-md:contents md:gap-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <div className="flex flex-col max-md:order-1 [&>*]:flex-1">
          <SalesPurchasesCard m={m} />
        </div>
        <div className="flex flex-col max-md:order-3 [&>*]:flex-1">
          <MoneyCard m={m} />
        </div>
      </div>

      <div className="grid gap-5 max-md:hidden md:gap-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <ActivityCard m={m} state={data} now={now} />
        <TopSellersCard m={m} periodLabel={periodLabel} />
      </div>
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
