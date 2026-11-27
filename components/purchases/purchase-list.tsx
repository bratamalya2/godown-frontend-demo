"use client";

import Link from "next/link";
import { Download, Plus, SearchX, ShoppingCart } from "lucide-react";
import { useMemo } from "react";
import { Hydrated, Page, PageHeader } from "@/components/layout/page";
import { DateRangeFilter } from "@/components/shared/date-range";
import { listDateRange } from "@/components/shared/order-parts";
import {
  ClearFilters,
  FilterBar,
  FilterSelect,
  SearchInput,
  Tabs,
} from "@/components/shared/filters";
import { POBadge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DataTable, TwoLine, type Column, type SortDir } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/misc";
import { downloadCSV } from "@/lib/csv";
import { inRange } from "@/lib/domain/dates";
import { grandTotal } from "@/lib/domain/money";
import { isLate, purchaseTabCounts } from "@/lib/domain/selectors";
import type { PurchaseOrder } from "@/lib/domain/types";
import { formatDate, formatINR, formatINR0, formatShortDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ArrivalsCard, deliveryText, PurchaseKpis, SuppliersOnTimeCard } from "./purchase-overview";
import { useNow } from "@/lib/hooks/use-now";
import { useGodownFilter } from "@/lib/hooks/use-godown-filter";
import { useUrlFilters } from "@/lib/hooks/use-url-filters";
import { useInventory } from "@/lib/store/inventory-store";

type TabKey = "all" | "pending" | "late" | "received" | "cancelled";

function PurchaseListContent() {
  const data = useInventory();
  const now = useNow();
  const { get, set, clear } = useUrlFilters();

  const status = get("status", "all") as TabKey;
  const q = get("q");
  const supplier = get("supplier", "all");
  const gf = useGodownFilter();
  const godown = gf.value;
  const dates = listDateRange(get, set, now);
  const sortKey = get("sort", "id");
  const sortDir = get("dir", "desc") as SortDir;
  const page = Number(get("page", "1")) || 1;

  const all = useMemo(() => Object.values(data.purchases), [data.purchases]);
  const dateRange = dates.dateRange;
  const needle = q.toLowerCase();
  const base = all.filter(
    (po) =>
      (supplier === "all" || po.supplierId === supplier) &&
      (godown === "all" || po.godownId === godown) &&
      (!dateRange || inRange(po.orderDate, dateRange.from, dateRange.to)) &&
      (!needle ||
        po.id.toLowerCase().includes(needle) ||
        (data.suppliers[po.supplierId]?.name ?? "").toLowerCase().includes(needle)),
  );
  const counts = purchaseTabCounts(base, now);
  const rows = base.filter((po) =>
    status === "all" ? true : status === "late" ? isLate(po, now) : po.status === status,
  );

  const filtersActive = !!q || supplier !== "all" || !dates.isDefault || !gf.isDefault;

  const columns: Column<PurchaseOrder>[] = [
    {
      key: "id",
      header: "PO no.",
      sortValue: (po) => po.id,
      render: (po) => (
        <Link
          href={`/purchases/${po.id}`}
          className="font-mono text-[13px] font-medium text-brand-700 hover:text-brand-800"
        >
          {po.id}
        </Link>
      ),
    },
    {
      key: "supplier",
      header: "Supplier",
      sortValue: (po) => data.suppliers[po.supplierId]?.name ?? "",
      render: (po) => (
        <TwoLine
          primary={data.suppliers[po.supplierId]?.name}
          secondary={data.suppliers[po.supplierId]?.city}
        />
      ),
    },
    {
      key: "godown",
      header: "Godown",
      hideBelow: "lg",
      sortValue: (po) => po.godownId,
      render: (po) => data.godowns[po.godownId]?.name,
    },
    {
      key: "date",
      header: "Ordered",
      hideBelow: "md",
      sortValue: (po) => po.orderDate,
      render: (po) => formatShortDate(po.orderDate),
    },
    {
      key: "expected",
      header: "Delivery",
      hideBelow: "md",
      sortValue: (po) => po.receivedAt ?? po.expectedDate,
      render: (po) => {
        const d = deliveryText(po, now);
        if (po.status === "cancelled") return <span className="text-ink-400">—</span>;
        return (
          <div className="flex flex-col">
            <span className="text-ink-950">{d.main}</span>
            {d.sub ? (
              <span
                className={cn(
                  "text-[12px]",
                  d.subTone === "danger"
                    ? "text-danger"
                    : d.subTone === "success"
                      ? "text-success"
                      : "text-ink-500",
                )}
              >
                {d.sub}
              </span>
            ) : null}
          </div>
        );
      },
    },
    {
      key: "items",
      header: "Items",
      align: "right",
      hideBelow: "lg",
      sortValue: (po) => po.lines.length,
      render: (po) => po.lines.length,
    },
    {
      key: "amount",
      header: "Amount",
      align: "right",
      sortValue: (po) => grandTotal(po.lines),
      render: (po) => (
        <span className={cn(po.status === "cancelled" && "text-ink-400 line-through")}>
          {formatINR(grandTotal(po.lines))}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      sortValue: (po) => (isLate(po, now) ? "late" : po.status),
      render: (po) => <POBadge status={isLate(po, now) ? "late" : po.status} />,
    },
  ];

  const exportCsv = () =>
    downloadCSV("purchase-orders", [
      [
        "PO no.",
        "Supplier",
        "Godown",
        "Order date",
        "Expected",
        "Received",
        "Items",
        "Units",
        "Subtotal",
        "GST",
        "Total",
        "Status",
      ],
      ...rows.map((po) => {
        const sub = po.lines.reduce((a, l) => a + l.qty * l.unitCost, 0);
        const total = grandTotal(po.lines);
        return [
          po.id,
          data.suppliers[po.supplierId]?.name,
          data.godowns[po.godownId]?.name,
          formatDate(po.orderDate),
          formatDate(po.expectedDate),
          po.receivedAt ? formatDate(po.receivedAt) : "",
          po.lines.length,
          po.lines.reduce((a, l) => a + l.qty, 0),
          sub.toFixed(2),
          (total - sub).toFixed(2),
          total.toFixed(2),
          isLate(po, now) ? "Late" : po.status,
        ];
      }),
    ]);

  return (
    <Page>
      <PageHeader
        title="Purchase orders"
        description="Receiving a purchase order adds its stock to the chosen godown."
        actions={
          <>
            <Button onClick={exportCsv} disabled={!rows.length}>
              <Download className="size-4" aria-hidden />
              Export CSV
            </Button>
            <ButtonLink variant="primary" href="/purchases/new">
              <Plus className="size-4" aria-hidden />
              New purchase order
            </ButtonLink>
          </>
        }
      />
      <PurchaseKpis data={data} now={now} scope={godown === "all" ? "all" : godown} />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <ArrivalsCard data={data} now={now} />
        <SuppliersOnTimeCard data={data} now={now} />
      </div>
      <Card className="overflow-hidden">
        <Tabs<TabKey>
          label="Status"
          value={status}
          onChange={(k) => set({ status: k === "all" ? null : k })}
          tabs={[
            { key: "all", label: "All", count: counts.all },
            { key: "pending", label: "Pending", count: counts.pending },
            { key: "late", label: "Late", count: counts.late },
            { key: "received", label: "Received", count: counts.received },
            { key: "cancelled", label: "Cancelled", count: counts.cancelled },
          ]}
        />
        <FilterBar className="border-b border-ink-200">
          <SearchInput
            value={q}
            onChange={(v) => set({ q: v })}
            placeholder="PO no. or supplier"
            label="Search purchase orders"
          />
          <FilterSelect
            label="Supplier"
            value={supplier}
            onChange={(v) => set({ supplier: v })}
            options={Object.values(data.suppliers).map((s) => ({ value: s.id, label: s.name }))}
          />
          <FilterSelect
            label="Godown"
            value={godown}
            onChange={gf.set}
            options={Object.values(data.godowns).map((g) => ({ value: g.id, label: g.name }))}
          />
          <DateRangeFilter
            range={dates.range}
            from={dates.from}
            to={dates.to}
            now={now}
            onChange={dates.onChange}
          />
          <ClearFilters
            show={filtersActive}
            onClick={() => clear(["q", "supplier", "godown", "range", "from", "to"])}
          />
        </FilterBar>
        <DataTable
          columns={columns}
          rows={rows}
          getKey={(po) => po.id}
          rowHref={(po) => `/purchases/${po.id}`}
          sort={{ key: sortKey, dir: sortDir }}
          onSortChange={(key, dir) => set({ sort: key, dir })}
          page={page}
          pageSize={10}
          onPageChange={(p) => set({ page: p })}
          totalCount={all.length}
          caption="Purchase orders"
          mobileRow={(po) => (
            <div className="flex items-center gap-3">
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="text-[14px] font-medium text-ink-950">
                  <span className="font-mono">{po.id}</span> · {data.suppliers[po.supplierId]?.name}
                </span>
                <span className="text-[12px] text-ink-500">
                  {formatINR0(grandTotal(po.lines))} ·{" "}
                  {po.status === "pending"
                    ? `due ${formatShortDate(po.expectedDate)}`
                    : formatShortDate(po.orderDate)}
                </span>
              </div>
              <POBadge status={isLate(po, now) ? "late" : po.status} />
            </div>
          )}
          empty={
            <EmptyState
              icon={ShoppingCart}
              title="No purchase orders yet"
              description="Create your first PO to start receiving stock."
              action={
                <ButtonLink variant="primary" href="/purchases/new">
                  New purchase order
                </ButtonLink>
              }
            />
          }
          noResults={
            <EmptyState
              icon={SearchX}
              title="No purchase orders match"
              description="Try a different PO number or supplier, or clear the filters."
              action={
                <Button
                  onClick={() =>
                    clear(["q", "supplier", "godown", "range", "from", "to", "status"])
                  }
                >
                  Clear filters
                </Button>
              }
            />
          }
        />
      </Card>
    </Page>
  );
}

export function PurchaseListView() {
  return (
    <Hydrated>
      <PurchaseListContent />
    </Hydrated>
  );
}
