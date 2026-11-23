"use client";

import Link from "next/link";
import { ArrowLeftRight, ChevronRight, MapPin, PackageSearch, Warehouse } from "lucide-react";
import { useMemo } from "react";
import { Hydrated, NotFoundState, Page, PageHeader } from "@/components/layout/page";
import { RefCell } from "@/components/stock/item-detail";
import { ClearFilters, FilterBar, FilterSelect, SearchInput } from "@/components/shared/filters";
import { MOVEMENT_TYPE, StatusBadge, StockBadge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { DataTable, TwoLine, type Column, type SortDir } from "@/components/ui/data-table";
import { EmptyState, MiniStat, StockLevelBar } from "@/components/ui/misc";
import { compareUrgency, godownStats, itemRows, type ItemRow } from "@/lib/domain/selectors";
import { CATEGORIES, type StockMovement } from "@/lib/domain/types";
import { formatDate, formatINR0, formatNumber, formatSigned, formatTime } from "@/lib/format";
import { useUrlFilters } from "@/lib/hooks/use-url-filters";
import { useInventory } from "@/lib/store/inventory-store";
import { useUI } from "@/lib/store/ui-store";
import { cn } from "@/lib/utils";

function GodownCards() {
  const data = useInventory();
  const godowns = Object.values(data.godowns);
  const stats = useMemo(
    () => Object.fromEntries(godowns.map((g) => [g.id, godownStats(data, g.id)])),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data.items, data.stock],
  );
  const totalValue = Object.values(stats).reduce((a, s) => a + s.value, 0);
  const openTransfer = useUI((s) => s.openTransfer);
  return (
    <Page>
      <PageHeader
        title="Godowns"
        description={`${godowns.length} locations · ${formatINR0(totalValue)} of stock at cost`}
        actions={
          <Button variant="primary" onClick={() => openTransfer()}>
            <ArrowLeftRight className="size-4" aria-hidden />
            Transfer stock
          </Button>
        }
      />
      <div className="grid gap-6 md:grid-cols-2">
        {godowns.map((g) => {
          const s = stats[g.id]!;
          return (
            <Link
              key={g.id}
              href={`/godowns/${g.id}`}
              className="group flex flex-col gap-5 rounded-lg border border-ink-200 bg-white p-5 shadow-xs transition-colors hover:border-brand-700"
            >
              <div className="flex items-start gap-3">
                <span className="inline-flex size-11 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                  <Warehouse className="size-5" strokeWidth={1.75} aria-hidden />
                </span>
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="flex items-center gap-2 text-h2">
                    {g.name}
                    <span className="font-mono text-[12px] font-medium text-ink-500">{g.code}</span>
                  </span>
                  <span className="inline-flex items-center gap-1 text-small text-ink-500">
                    <MapPin className="size-3.5" aria-hidden />
                    {g.label} · {g.city}
                  </span>
                </div>
                <ChevronRight className="size-5 text-ink-400 transition-transform group-hover:translate-x-0.5" aria-hidden />
              </div>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div className="flex flex-col gap-0.5">
                  <span className="caption">Value</span>
                  <span className="text-[18px] font-semibold text-ink-950 tabular-nums">{formatINR0(s.value)}</span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="caption">Units</span>
                  <span className="text-[18px] font-semibold text-ink-950 tabular-nums">{formatNumber(s.units)}</span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="caption">Items</span>
                  <span className="text-[18px] font-semibold text-ink-950 tabular-nums">{s.items}</span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="caption">Empty here</span>
                  <span className={cn("text-[18px] font-semibold tabular-nums", s.emptyHere ? "text-warning" : "text-ink-950")}>{s.emptyHere}</span>
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <div className="flex justify-between text-small text-ink-500">
                  <span>Share of stock value</span>
                  <span className="tabular-nums">{totalValue ? Math.round((s.value / totalValue) * 100) : 0}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-ink-100">
                  <div className="h-1.5 rounded-full bg-brand-600" style={{ width: `${totalValue ? (s.value / totalValue) * 100 : 0}%` }} />
                </div>
              </div>
            </Link>
          );
        })}
      </div>
      <p className="text-small text-ink-500">
        Minimum levels apply to an item&apos;s total across godowns, so low-stock status is shared. &ldquo;Empty here&rdquo; counts items with no units in that godown.
      </p>
    </Page>
  );
}

function GodownDetail({ id }: { id: string }) {
  const data = useInventory();
  const openTransfer = useUI((s) => s.openTransfer);
  const { get, set, clear } = useUrlFilters();
  const godown = data.godowns[id];
  const q = get("q");
  const category = get("category", "all");
  const sortKey = get("sort", "status");
  const sortDir = get("dir", "asc") as SortDir;
  const page = Number(get("page", "1")) || 1;

  const rows = useMemo(
    () => (godown ? itemRows(data, godown.id).sort(compareUrgency) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data.items, data.stock, data.purchases, id],
  );
  const recent = useMemo(() => data.movements.filter((m) => m.godownId === id).slice(-8).reverse(), [data.movements, id]);

  if (!godown) {
    return <NotFoundState title="Godown not found" description="There's no godown with this code." action={<ButtonLink href="/godowns">All godowns</ButtonLink>} />;
  }
  const s = godownStats(data, id);
  const needle = q.toLowerCase();
  const filtered = rows.filter(
    (r) => (category === "all" || r.item.category === category) && (!needle || r.item.name.toLowerCase().includes(needle) || r.item.sku.toLowerCase().includes(needle)),
  );
  const other = Object.values(data.godowns).filter((g) => g.id !== id);

  const columns: Column<ItemRow>[] = [
    {
      key: "item",
      header: "Item",
      sortValue: (r) => r.item.name,
      render: (r) => (
        <Link href={`/stock/${r.item.id}`} className="hover:[&_span:first-child]:text-brand-700">
          <TwoLine primary={r.item.name} secondary={r.item.sku} mono />
        </Link>
      ),
    },
    { key: "cat", header: "Category", hideBelow: "lg", sortValue: (r) => r.item.category, render: (r) => r.item.category },
    { key: "here", header: `In ${godown.name}`, align: "right", sortValue: (r) => r.scopedQty, render: (r) => <b className="font-semibold text-ink-950">{formatNumber(r.scopedQty)}</b> },
    ...other.map<Column<ItemRow>>((g) => ({
      key: g.id,
      header: g.name,
      align: "right",
      hideBelow: "md",
      sortValue: (r) => r.byGodown[g.id] ?? 0,
      render: (r) => <span className="text-ink-500">{formatNumber(r.byGodown[g.id] ?? 0)}</span>,
    })),
    {
      key: "total",
      header: "Total vs min",
      hideBelow: "sm",
      width: "150px",
      sortValue: (r) => r.total,
      render: (r) => (
        <div className="flex flex-col gap-1.5">
          <span className="text-small tabular-nums">
            {formatNumber(r.total)} / {r.item.minLevel}
          </span>
          <StockLevelBar qty={r.total} min={r.item.minLevel} status={r.status} />
        </div>
      ),
    },
    { key: "status", header: "Status", sortValue: (r) => ({ out: 0, low: 1, in: 2 })[r.status] * 1e6 - r.shortfall, render: (r) => <StockBadge status={r.status} /> },
    { key: "value", header: "Value here", align: "right", sortValue: (r) => r.value, render: (r) => formatINR0(r.value) },
  ];

  return (
    <Page>
      <PageHeader
        title={godown.name}
        badge={<span className="font-mono text-[13px] font-medium text-ink-500">{godown.code}</span>}
        description={`${godown.label} · ${godown.city}`}
        actions={
          <Button variant="primary" onClick={() => openTransfer({ fromGodownId: id })}>
            <ArrowLeftRight className="size-4" aria-hidden />
            Transfer from {godown.name}
          </Button>
        }
      />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <MiniStat label="Stock value" value={formatINR0(s.value)} sub="at cost" />
        <MiniStat label="Units" value={formatNumber(s.units)} sub={`${s.items} items stocked`} />
        <MiniStat label="Empty here" value={s.emptyHere} sub="items with 0 units" subTone={s.emptyHere ? "warning" : undefined} />
        <MiniStat label="Low or out (all godowns)" value={s.low} sub="minimum is per item" subTone={s.low ? "warning" : undefined} />
      </div>
      <Card className="overflow-hidden">
        <CardHeader title="Stock in this godown" />
        <FilterBar className="border-b border-ink-200">
          <SearchInput value={q} onChange={(v) => set({ q: v })} placeholder="Search by name or SKU" label="Search items" />
          <FilterSelect label="Category" value={category} onChange={(v) => set({ category: v })} options={CATEGORIES.map((c) => ({ value: c, label: c }))} />
          <ClearFilters show={!!q || category !== "all"} onClick={() => clear(["q", "category"])} />
        </FilterBar>
        <DataTable
          columns={columns}
          rows={filtered}
          getKey={(r) => r.item.id}
          rowHref={(r) => `/stock/${r.item.id}`}
          sort={{ key: sortKey, dir: sortDir }}
          onSortChange={(key, dir) => set({ sort: key, dir })}
          page={page}
          pageSize={12}
          onPageChange={(p) => set({ page: p })}
          totalCount={rows.length}
          mobileRow={(r) => (
            <div className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <TwoLine primary={r.item.name} secondary={`${r.scopedQty} here · ${r.total} total`} />
              </div>
              <StockBadge status={r.status} short />
            </div>
          )}
          noResults={
            <EmptyState icon={PackageSearch} title="No items match" description="Try a different name or SKU." action={<Button onClick={() => clear(["q", "category"])}>Clear filters</Button>} />
          }
        />
      </Card>
      <Card className="overflow-hidden">
        <CardHeader title="Recent movements" description={`Latest changes in ${godown.name}`} />
        <DataTable<StockMovement>
          columns={[
            { key: "date", header: "Date", render: (m) => <TwoLine primary={formatDate(m.at)} secondary={formatTime(m.at)} /> },
            { key: "item", header: "Item", render: (m) => <Link href={`/stock/${m.itemId}`} className="hover:text-brand-700">{data.items[m.itemId]?.name}</Link> },
            { key: "type", header: "Type", hideBelow: "sm", render: (m) => <StatusBadge config={MOVEMENT_TYPE[m.type]} /> },
            { key: "qty", header: "Change", align: "right", render: (m) => <span className={cn("font-semibold", m.qty > 0 ? "text-success" : "text-danger")}>{formatSigned(m.qty)}</span> },
            { key: "bal", header: "Balance", align: "right", hideBelow: "sm", render: (m) => formatNumber(m.balanceAfter) },
            { key: "ref", header: "Reference", hideBelow: "md", render: (m) => <RefCell m={m} /> },
          ]}
          rows={recent}
          getKey={(m) => m.id}
          compact
          empty={<p className="px-5 py-8 text-center text-small text-ink-500">No movements yet.</p>}
        />
      </Card>
    </Page>
  );
}

export function GodownsView({ id }: { id?: string }) {
  return <Hydrated>{id ? <GodownDetail id={id} /> : <GodownCards />}</Hydrated>;
}
