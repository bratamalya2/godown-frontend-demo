"use client";

import Link from "next/link";
import { ArrowLeftRight, CircleCheck, CircleX, PackagePlus, PackageSearch, PenLine, Plus, TriangleAlert } from "lucide-react";
import { useMemo } from "react";
import { Hydrated, Page, PageHeader } from "@/components/layout/page";
import { Chip, ClearFilters, FilterBar, FilterSelect, SearchInput } from "@/components/shared/filters";
import { StockBadge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DataTable, TwoLine, type Column, type SortDir } from "@/components/ui/data-table";
import { EmptyState, StockLevelBar } from "@/components/ui/misc";
import { compareUrgency, itemRows, type ItemRow } from "@/lib/domain/selectors";
import { CATEGORIES, type StockStatus } from "@/lib/domain/types";
import { formatINR0, formatNumber } from "@/lib/format";
import { useGodownFilter } from "@/lib/hooks/use-godown-filter";
import { useUrlFilters } from "@/lib/hooks/use-url-filters";
import { useInventory } from "@/lib/store/inventory-store";
import { useUI } from "@/lib/store/ui-store";
import { cn } from "@/lib/utils";

const STATUS_CHIPS: { key: "all" | StockStatus; label: string; icon?: React.ReactNode }[] = [
  { key: "all", label: "All" },
  { key: "in", label: "In stock", icon: <CircleCheck className="size-3.5 text-success" aria-hidden /> },
  { key: "low", label: "Low", icon: <TriangleAlert className="size-3.5 text-warning" aria-hidden /> },
  { key: "out", label: "Out", icon: <CircleX className="size-3.5 text-danger" aria-hidden /> },
];

function StockListContent() {
  const data = useInventory();
  const { get, set, clear } = useUrlFilters();
  const openTransfer = useUI((s) => s.openTransfer);
  const openAdjust = useUI((s) => s.openAdjust);

  const q = get("q");
  const category = get("category", "all");
  const gf = useGodownFilter();
  const godown = gf.value;
  const status = get("status", "all") as "all" | StockStatus;
  const sortKey = get("sort", "status");
  const sortDir = get("dir", "asc") as SortDir;
  const page = Number(get("page", "1")) || 1;

  const godowns = Object.values(data.godowns);
  const allRows = useMemo(
    () => itemRows(data, godown === "all" ? "all" : godown),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data.items, data.stock, data.purchases, godown],
  );
  const totals = useMemo(() => {
    const units = allRows.reduce((a, r) => a + r.scopedQty, 0);
    const value = allRows.reduce((a, r) => a + r.value, 0);
    return { units, value };
  }, [allRows]);

  const needle = q.toLowerCase();
  const base = allRows.filter(
    (r) =>
      (category === "all" || r.item.category === category) &&
      (!needle || r.item.name.toLowerCase().includes(needle) || r.item.sku.toLowerCase().includes(needle)),
  );
  const counts = {
    all: base.length,
    in: base.filter((r) => r.status === "in").length,
    low: base.filter((r) => r.status === "low").length,
    out: base.filter((r) => r.status === "out").length,
  };
  // "Low" chip includes out-of-stock? Keep it strict, but /stock?status=low from the dashboard tile
  // should show everything needing attention → "attention" covers low + out.
  const rows = base
    .filter((r) => (status === "all" ? true : (status as string) === "attention" ? r.status !== "in" : r.status === status))
    .sort(compareUrgency);

  const filtersActive = !!q || category !== "all" || status !== "all" || !gf.isDefault;

  const columns: Column<ItemRow>[] = [
    {
      key: "item",
      header: "Item",
      sortValue: (r) => r.item.name,
      render: (r) => (
        <Link href={`/stock/${r.item.id}`} className="block max-w-[260px] hover:[&_span:first-child]:text-brand-700">
          <TwoLine primary={r.item.name} secondary={r.item.sku} mono />
        </Link>
      ),
    },
    { key: "category", header: "Category", hideBelow: "lg", sortValue: (r) => r.item.category, render: (r) => r.item.category },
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
      header: "Total vs min",
      width: "150px",
      sortValue: (r) => r.total,
      render: (r) => (
        <div className="flex flex-col gap-1.5">
          <span className="text-small tabular-nums">
            <b className="font-semibold text-ink-950">{formatNumber(r.total)}</b> / {r.item.minLevel}
          </span>
          <StockLevelBar qty={r.total} min={r.item.minLevel} status={r.status} />
        </div>
      ),
    },
    {
      key: "onorder",
      header: "On order",
      align: "right",
      hideBelow: "lg",
      sortValue: (r) => r.onOrder,
      render: (r) => (r.onOrder ? formatNumber(r.onOrder) : <span className="text-ink-400">—</span>),
    },
    {
      key: "status",
      header: "Status",
      sortValue: (r) => ({ out: 0, low: 1, in: 2 })[r.status] * 1e6 - r.shortfall,
      render: (r) => <StockBadge status={r.status} />,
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

  const scopeName = godown !== "all" ? data.godowns[godown]?.name : null;

  return (
    <Page>
      <PageHeader
        title="Stock"
        description={
          <>
            {Object.keys(data.items).length} items · {formatNumber(totals.units)} units
            {scopeName ? ` in ${scopeName}` : ""} · <b className="font-semibold text-ink-950">{formatINR0(totals.value)}</b> at cost
          </>
        }
        actions={
          <>
            <Button onClick={() => openTransfer()}>
              <ArrowLeftRight className="size-4" aria-hidden />
              Transfer
            </Button>
            <Button onClick={() => openAdjust()}>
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
      <Card className="overflow-hidden">
        <FilterBar className="border-b border-ink-200">
          <SearchInput value={q} onChange={(v) => set({ q: v })} placeholder="Search by name or SKU" label="Search items" />
          <FilterSelect
            label="Category"
            value={category}
            onChange={(v) => set({ category: v })}
            options={CATEGORIES.map((c) => ({ value: c, label: c }))}
          />
          <FilterSelect
            label="Godown"
            value={godown}
            onChange={gf.set}
            options={godowns.map((g) => ({ value: g.id, label: g.name }))}
          />
          <div className="hidden flex-1 lg:block" />
          <div role="group" aria-label="Status" className="flex flex-wrap gap-2">
            {STATUS_CHIPS.map((c) => (
              <Chip
                key={c.key}
                active={status === c.key || ((c.key === "low" || c.key === "out") && (status as string) === "attention")}
                onClick={() => set({ status: c.key === "all" ? null : c.key })}
                count={counts[c.key]}
                icon={c.icon}
              >
                {c.label}
              </Chip>
            ))}
          </div>
          <ClearFilters show={filtersActive} onClick={() => clear(["q", "category", "status", "godown", "sort", "dir"])} />
        </FilterBar>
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
          caption="Items and stock levels"
          footerNote={
            rows.length <= 12
              ? `Showing ${rows.length} of ${allRows.length}${sortKey === "status" ? " · sorted by status, most urgent first" : ""}`
              : undefined
          }
          mobileRow={(r) => (
            <div className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <TwoLine primary={r.item.name} secondary={`${r.item.sku} · ${r.total} / min ${r.item.minLevel}`} />
              </div>
              <StockBadge status={r.status} short />
            </div>
          )}
          empty={
            <EmptyState
              icon={PackagePlus}
              title="No items yet"
              description="Add your first item to start tracking stock in each godown."
              action={<ButtonLink variant="primary" href="/stock/new">Add item</ButtonLink>}
            />
          }
          noResults={
            <EmptyState
              icon={PackageSearch}
              title={q ? `No items match “${q}”` : "No items match these filters"}
              description="Try a different name or SKU, or clear the filters."
              action={<Button onClick={() => clear(["q", "category", "status", "godown"])}>Clear filters</Button>}
            />
          }
        />
      </Card>
    </Page>
  );
}

export function StockListView() {
  return (
    <Hydrated>
      <StockListContent />
    </Hydrated>
  );
}
