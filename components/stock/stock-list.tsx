"use client";

import Link from "next/link";
import { ArrowLeftRight, CircleCheck, CircleX, Package, PackagePlus, PackageSearch, PenLine, Plus, TriangleAlert } from "lucide-react";
import { useMemo, type ReactNode } from "react";
import { CATEGORY_COLOR, StackedBar } from "@/components/charts";
import { Hydrated, Page, PageHeader } from "@/components/layout/page";
import { Chip, ClearFilters, FilterBar, FilterSelect, SearchInput } from "@/components/shared/filters";
import { ClassBadge, HealthBadge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DataTable, TwoLine, type Column, type SortDir } from "@/components/ui/data-table";
import { CoverBar, EmptyState } from "@/components/ui/misc";
import * as A from "@/lib/domain/analytics";
import { pendingPOsForItem, totalQty } from "@/lib/domain/stock";
import { itemRows, type ItemRow } from "@/lib/domain/selectors";
import { CATEGORIES, type AbcClass, type HealthStatus } from "@/lib/domain/types";
import { formatINR0, formatNumber } from "@/lib/format";
import { useGodownFilter } from "@/lib/hooks/use-godown-filter";
import { useNow } from "@/lib/hooks/use-now";
import { useUrlFilters } from "@/lib/hooks/use-url-filters";
import { useInventory } from "@/lib/store/inventory-store";
import { useUI } from "@/lib/store/ui-store";
import { cn } from "@/lib/utils";
import { AGE_COLOR, CLASS_COLOR, HealthLevelBar, coverSortValue, listCover } from "./stock-parts";

type HealthFilter = "all" | HealthStatus | "attention";

/** Desktop order: All, Healthy, Overstock, Low, Out. On mobile Low and Out come first (14.png). */
const HEALTH_CHIPS: { key: HealthFilter; label: string; icon?: ReactNode; order: string }[] = [
  { key: "all", label: "All", order: "order-0" },
  { key: "healthy", label: "Healthy", icon: <CircleCheck className="size-3.5 text-success" aria-hidden />, order: "order-3 md:order-1" },
  { key: "overstock", label: "Overstock", icon: <Package className="size-3.5 text-info" aria-hidden />, order: "order-4 md:order-2" },
  { key: "low", label: "Low", icon: <TriangleAlert className="size-3.5 text-warning" aria-hidden />, order: "order-1 md:order-3" },
  { key: "out", label: "Out", icon: <CircleX className="size-3.5 text-danger" aria-hidden />, order: "order-2 md:order-4" },
];

/** `?health=` (new) or the older `?status=` links (low · out · in · attention). */
function readHealth(health: string, status: string): HealthFilter {
  if (health) return health as HealthFilter;
  if (status === "in") return "healthy";
  if (status === "low" || status === "out" || status === "attention") return status;
  return "all";
}

function StockListContent() {
  const data = useInventory();
  const now = useNow();
  const { get, set, clear } = useUrlFilters();
  const openTransfer = useUI((s) => s.openTransfer);
  const openAdjust = useUI((s) => s.openAdjust);

  const q = get("q");
  const category = get("category", "all");
  const cls = get("cls", "all") as "all" | AbcClass;
  const gf = useGodownFilter();
  const godown = gf.value;
  const health = readHealth(get("health"), get("status"));
  const sortKey = get("sort", "cover");
  const sortDir = get("dir", "asc") as SortDir;
  const page = Number(get("page", "1")) || 1;

  const godowns = Object.values(data.godowns);
  const allRows = useMemo(() => itemRows(data, godown === "all" ? "all" : godown, now), [data, godown, now]);
  const totals = useMemo(
    () => ({ units: allRows.reduce((a, r) => a + r.scopedQty, 0), value: allRows.reduce((a, r) => a + r.value, 0) }),
    [allRows],
  );
  const summary = useMemo(
    () => ({
      byCategory: A.valueByCategory(data, godown === "all" ? "all" : godown),
      aging: A.stockAging(data, now),
      abc: A.abcSummary(data, now),
      outA: A.abcAnalysis(data, now).filter((r) => r.cls === "A" && totalQty(data, r.item.id) === 0),
      turnover: A.turnover(data, now).overall,
    }),
    [data, godown, now],
  );
  const onOrderPO = useMemo(() => {
    const m: Record<string, string | undefined> = {};
    for (const id of Object.keys(data.items)) m[id] = pendingPOsForItem(data, id)[0]?.id;
    return m;
  }, [data]);

  const needle = q.toLowerCase();
  const base = allRows.filter(
    (r) =>
      (category === "all" || r.item.category === category) &&
      (cls === "all" || r.cls === cls) &&
      (!needle || r.item.name.toLowerCase().includes(needle) || r.item.sku.toLowerCase().includes(needle)),
  );
  const counts: Record<HealthFilter, number> = {
    all: base.length,
    healthy: base.filter((r) => r.health === "healthy").length,
    overstock: base.filter((r) => r.health === "overstock").length,
    low: base.filter((r) => r.health === "low").length,
    out: base.filter((r) => r.health === "out").length,
    attention: base.filter((r) => r.health === "low" || r.health === "out").length,
  };
  const rows = base
    .filter((r) => (health === "all" ? true : health === "attention" ? r.health === "low" || r.health === "out" : r.health === health))
    .sort((a, b) => coverSortValue(a) - coverSortValue(b) || a.item.name.localeCompare(b.item.name));

  const filtersActive = !!q || category !== "all" || cls !== "all" || health !== "all" || !gf.isDefault;

  const columns: Column<ItemRow>[] = [
    {
      key: "item",
      header: "Item",
      sortValue: (r) => r.item.name,
      render: (r) => (
        <Link href={`/stock/${r.item.id}`} className="block max-w-[260px] hover:[&_span:first-child]:text-brand-700">
          <TwoLine primary={r.item.name} secondary={`${r.item.sku} · ${r.item.category}`} mono />
        </Link>
      ),
    },
    {
      key: "cls",
      header: "Class",
      align: "center",
      hideBelow: "lg",
      sortValue: (r) => r.cls,
      render: (r) => <ClassBadge cls={r.cls} />,
    },
    ...godowns.map<Column<ItemRow>>((g) => ({
      key: `g-${g.id}`,
      header: g.name,
      align: "right",
      hideBelow: "md",
      sortValue: (r) => r.byGodown[g.id] ?? 0,
      render: (r) => (
        <span className={cn(godown !== "all" && godown !== g.id && "text-ink-400")}>{formatNumber(r.byGodown[g.id] ?? 0)}</span>
      ),
    })),
    {
      key: "total",
      header: "Total vs reorder",
      width: "140px",
      sortValue: (r) => r.total,
      render: (r) => (
        <div className="flex flex-col gap-1.5" title={`Reorder point ${r.item.minLevel}`}>
          <span className="text-small tabular-nums">
            <b className="font-semibold text-ink-950">{formatNumber(r.total)}</b> / {r.item.minLevel}
          </span>
          <HealthLevelBar qty={r.total} min={r.item.minLevel} health={r.health} />
        </div>
      ),
    },
    {
      key: "cover",
      header: "Cover",
      width: "120px",
      sortValue: coverSortValue,
      render: (r) => (
        <div className="flex flex-col gap-1.5">
          <span className={cn("text-small", r.total === 0 ? "text-ink-700" : "font-medium text-ink-950")}>{listCover(r)}</span>
          <CoverBar days={r.cover} out={r.total === 0} />
        </div>
      ),
    },
    {
      key: "onorder",
      header: "On order",
      align: "right",
      hideBelow: "lg",
      sortValue: (r) => r.onOrder,
      render: (r) =>
        r.onOrder ? (
          onOrderPO[r.item.id] ? (
            <Link
              href={`/purchases/${onOrderPO[r.item.id]}`}
              onClick={(e) => e.stopPropagation()}
              className="font-medium text-ink-950 hover:text-brand-700 hover:underline"
              title={`On ${onOrderPO[r.item.id]}`}
            >
              {formatNumber(r.onOrder)}
            </Link>
          ) : (
            formatNumber(r.onOrder)
          )
        ) : (
          <span className="text-ink-400">—</span>
        ),
    },
    {
      key: "health",
      header: "Health",
      sortValue: (r) => ({ out: 0, low: 1, overstock: 2, healthy: 3 })[r.health],
      render: (r) => <HealthBadge status={r.health} />,
    },
    {
      key: "value",
      header: "Value",
      align: "right",
      hideBelow: "sm",
      sortValue: (r) => r.value,
      render: (r) => formatINR0(r.value),
    },
  ];

  const codes = Object.fromEntries(godowns.map((g) => [g.id, g.code]));
  const scopeName = godown !== "all" ? data.godowns[godown]?.name : null;
  const totalValue = summary.byCategory.reduce((a, c) => a + c.value, 0);
  const agingTotal = summary.aging.reduce((a, c) => a + c.value, 0);

  return (
    <Page>
      <PageHeader
        title="Stock"
        description={
          <>
            {Object.keys(data.items).length} items · {formatNumber(totals.units)} units
            {scopeName ? ` in ${scopeName}` : ""} · <b className="font-semibold text-ink-950">{formatINR0(totals.value)}</b> at cost
            <span className="max-sm:hidden"> · turnover {summary.turnover.toFixed(1)}× a year</span>
          </>
        }
        actions={
          <>
            <Button onClick={() => openTransfer()} className="max-sm:hidden">
              <ArrowLeftRight className="size-4" aria-hidden />
              Transfer
            </Button>
            <Button onClick={() => openAdjust()} className="max-sm:hidden">
              <PenLine className="size-4" aria-hidden />
              Adjust stock
            </Button>
            <ButtonLink variant="primary" href="/stock/new">
              <Plus className="size-4" aria-hidden />
              Add item
            </ButtonLink>
          </>
        }
      />

      <div className="hidden gap-4 md:grid md:grid-cols-2 xl:grid-cols-3">
        <SummaryCard title="Value by category" hint={scopeName ? `at cost · ${scopeName}` : "at cost"}>
          <StackedBar
            label={`Stock value by category: ${summary.byCategory.map((c) => `${c.category} ${formatINR0(c.value)}`).join(", ")}`}
            legend
            format={formatINR0}
            segments={summary.byCategory.map((c) => ({
              key: c.category,
              label: c.category,
              value: c.value,
              color: CATEGORY_COLOR[c.category],
              href: `/stock?category=${encodeURIComponent(c.category)}`,
            }))}
          />
          {totalValue === 0 ? <p className="text-small text-ink-500">No stock in this godown.</p> : null}
        </SummaryCard>
        <SummaryCard title="How long stock has waited" hint="days since received">
          <StackedBar
            label={`Stock by age: ${summary.aging.map((b) => `${b.bucket} ${formatINR0(b.value)}`).join(", ")}. ${
              agingTotal ? Math.round((summary.aging[3]!.value / agingTotal) * 100) : 0
            }% has waited over 90 days.`}
            legend
            format={formatINR0}
            segments={summary.aging.map((b, i) => ({ key: b.bucket, label: b.bucket, value: b.value, color: AGE_COLOR[i]! }))}
          />
        </SummaryCard>
        <SummaryCard title="ABC classes" hint="by sales, last 90 days" className="md:col-span-2 xl:col-span-1">
          <ul className="flex flex-col gap-3">
            {summary.abc.map((c) => (
              <li key={c.cls}>
                <Link href={`/stock?cls=${c.cls}`} className="group flex items-center gap-3 text-[13px]">
                  <ClassBadge cls={c.cls} />
                  <span className="h-2 flex-1 rounded-full bg-ink-100" aria-hidden>
                    <span className="block h-2 rounded-full" style={{ width: `${Math.round(c.share * 100)}%`, background: CLASS_COLOR[c.cls] }} />
                  </span>
                  <span className="w-24 text-right text-ink-500 tabular-nums group-hover:text-ink-950">
                    <b className="font-semibold text-ink-950">{Math.round(c.share * 100)}%</b> · {c.items} items
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="text-[13px] text-ink-500">
            Keep A items well stocked.{" "}
            {summary.outA.length ? (
              <>
                <b className="font-semibold text-danger">
                  {summary.outA.length} of the {summary.abc[0]!.items}
                </b>{" "}
                {summary.outA.length === 1 ? "is" : "are"} out right now.
              </>
            ) : (
              "None of them is out right now."
            )}
          </p>
        </SummaryCard>
      </div>

      <Card className="overflow-hidden">
        <FilterBar className="border-b border-ink-200">
          <SearchInput value={q} onChange={(v) => set({ q: v })} placeholder="Search by name or SKU" label="Search items" />
          <FilterSelect
            label="Category"
            value={category}
            onChange={(v) => set({ category: v })}
            options={CATEGORIES.map((c) => ({ value: c, label: c }))}
          />
          <FilterSelect label="Godown" value={godown} onChange={gf.set} options={godowns.map((g) => ({ value: g.id, label: g.name }))} />
          <FilterSelect
            label="Class"
            value={cls}
            onChange={(v) => set({ cls: v })}
            options={(["A", "B", "C"] as const).map((c) => ({ value: c, label: `Class ${c}` }))}
          />
          <div role="group" aria-label="Health" className="flex w-full flex-nowrap gap-2 overflow-x-auto pb-0.5 md:flex-wrap md:overflow-visible">
            {HEALTH_CHIPS.map((c) => (
              <span key={c.key} className={cn("shrink-0", c.order)}>
                <Chip
                  active={health === c.key || ((c.key === "low" || c.key === "out") && health === "attention")}
                  onClick={() => set({ health: c.key === "all" ? null : c.key, status: null })}
                  count={counts[c.key]}
                  icon={c.icon}
                >
                  {c.label}
                </Chip>
              </span>
            ))}
          </div>
          <ClearFilters show={filtersActive} onClick={() => clear(["q", "category", "cls", "health", "status", "godown", "sort", "dir"])} />
        </FilterBar>
        <div className="flex items-center justify-between border-b border-ink-100 px-4 py-2.5 text-[13px] text-ink-500 md:hidden">
          <span>
            {rows.length} items · {formatINR0(rows.reduce((a, r) => a + r.value, 0))}
          </span>
          <span>Most urgent first</span>
        </div>
        <DataTable
          columns={columns}
          rows={rows}
          getKey={(r) => r.item.id}
          rowHref={(r) => `/stock/${r.item.id}`}
          sort={{ key: sortKey, dir: sortDir }}
          onSortChange={(key, dir) => set({ sort: key, dir })}
          page={page}
          pageSize={12}
          onPageChange={(p) => set({ page: p })}
          totalCount={allRows.length}
          caption="Items, stock levels and days of cover"
          footerNote={`Showing ${Math.min(rows.length, 12)} of ${allRows.length} · cover = days until stock runs out at the last 4 weeks' selling pace`}
          mobileRow={(r) => <MobileStockCard r={r} codes={codes} />}
          empty={
            <EmptyState
              icon={PackagePlus}
              title="No items yet"
              description="Add your first item to start tracking stock in each godown."
              action={
                <ButtonLink variant="primary" href="/stock/new">
                  Add item
                </ButtonLink>
              }
            />
          }
          noResults={
            <EmptyState
              icon={PackageSearch}
              title={q ? `No items match “${q}”` : "No items match these filters"}
              description="Try a different name or SKU, or clear the filters."
              action={<Button onClick={() => clear(["q", "category", "cls", "health", "status", "godown"])}>Clear filters</Button>}
            />
          }
        />
      </Card>
    </Page>
  );
}

function SummaryCard({ title, hint, children, className }: { title: string; hint: string; children: ReactNode; className?: string }) {
  return (
    <Card className={cn("flex flex-col gap-4 p-5", className)}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-h3 text-ink-950">{title}</h2>
        <span className="text-[12px] text-ink-500">{hint}</span>
      </div>
      {children}
    </Card>
  );
}

function MobileStockCard({ r, codes }: { r: ItemRow; codes: Record<string, string> }) {
  const extra =
    r.onOrder > 0
      ? ` · ${formatNumber(r.onOrder)} on order`
      : r.health === "overstock" && r.cover !== null
        ? ` · ${Math.round(r.cover)} days of cover`
        : "";
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-start justify-between gap-3">
        <TwoLine primary={r.item.name} secondary={`${r.item.sku} · ${r.item.category}`} mono />
        <HealthBadge status={r.health} short />
      </div>
      <HealthLevelBar qty={r.total} min={r.item.minLevel} health={r.health} />
      <div className="flex items-center justify-between gap-3 text-[13px] text-ink-500">
        <span className="tabular-nums">
          <b className="font-semibold text-ink-950">{formatNumber(r.total)}</b> / reorder {r.item.minLevel}
          {extra}
        </span>
        <span className="shrink-0 tabular-nums">{Object.entries(r.byGodown).map(([g, q]) => `${codes[g] ?? g} ${q}`).join(" · ")}</span>
      </div>
    </div>
  );
}

export function StockListView() {
  return (
    <Hydrated>
      <StockListContent />
    </Hydrated>
  );
}
