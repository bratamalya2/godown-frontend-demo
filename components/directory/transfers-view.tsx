"use client";

import Link from "next/link";
import { ArrowLeftRight, ArrowRight, Download, SearchX } from "lucide-react";
import { useMemo } from "react";
import { Hydrated, Page, PageHeader } from "@/components/layout/page";
import { DateRangeFilter, rangeFromParams } from "@/components/shared/date-range";
import { ClearFilters, FilterBar, FilterSelect, SearchInput } from "@/components/shared/filters";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DataTable, TwoLine, type Column, type SortDir } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/misc";
import { downloadCSV } from "@/lib/csv";
import { inRange } from "@/lib/domain/dates";
import type { Transfer } from "@/lib/domain/types";
import { formatDate, formatINR0, formatNumber, formatShortDate, formatTime } from "@/lib/format";
import { useNow } from "@/lib/hooks/use-now";
import { useUrlFilters } from "@/lib/hooks/use-url-filters";
import { useInventory } from "@/lib/store/inventory-store";
import { useUI } from "@/lib/store/ui-store";

function TransfersContent() {
  const data = useInventory();
  const now = useNow();
  const openTransfer = useUI((s) => s.openTransfer);
  const { get, set, clear } = useUrlFilters();
  const q = get("q");
  const route = get("route", "all");
  const range = get("range");
  const from = get("from");
  const to = get("to");
  const sortKey = get("sort", "date");
  const sortDir = get("dir", "desc") as SortDir;
  const page = Number(get("page", "1")) || 1;

  const all = useMemo(() => Object.values(data.transfers), [data.transfers]);
  const godowns = Object.values(data.godowns);
  const routes = godowns.flatMap((a) =>
    godowns
      .filter((b) => b.id !== a.id)
      .map((b) => ({ value: `${a.id}>${b.id}`, label: `${a.name} → ${b.name}` })),
  );
  const dateRange = rangeFromParams(range, from, to, now);
  const needle = q.toLowerCase();
  const rows = all.filter(
    (t) =>
      (route === "all" || `${t.fromGodownId}>${t.toGodownId}` === route) &&
      (!dateRange || inRange(t.at, dateRange.from, dateRange.to)) &&
      (!needle ||
        t.id.toLowerCase().includes(needle) ||
        (data.items[t.itemId]?.name ?? "").toLowerCase().includes(needle) ||
        (data.items[t.itemId]?.sku ?? "").toLowerCase().includes(needle)),
  );

  const valueOf = (t: Transfer) => t.qty * (data.items[t.itemId]?.costPrice ?? 0);
  const columns: Column<Transfer>[] = [
    {
      key: "id",
      header: "Transfer no.",
      sortValue: (t) => t.id,
      render: (t) => <span className="font-mono text-[13px] font-medium text-ink-950">{t.id}</span>,
    },
    {
      key: "item",
      header: "Item",
      sortValue: (t) => data.items[t.itemId]?.name ?? "",
      render: (t) => (
        <Link href={`/stock/${t.itemId}`} className="hover:[&_span:first-child]:text-brand-700">
          <TwoLine
            primary={data.items[t.itemId]?.name}
            secondary={data.items[t.itemId]?.sku}
            mono
          />
        </Link>
      ),
    },
    {
      key: "route",
      header: "From → to",
      render: (t) => (
        <span className="inline-flex items-center gap-1.5">
          {data.godowns[t.fromGodownId]?.name}
          <ArrowRight className="size-3.5 text-ink-400" aria-label="to" />
          {data.godowns[t.toGodownId]?.name}
        </span>
      ),
    },
    {
      key: "qty",
      header: "Units",
      align: "right",
      sortValue: (t) => t.qty,
      render: (t) => <b className="font-semibold text-ink-950">{formatNumber(t.qty)}</b>,
    },
    {
      key: "value",
      header: "Value at cost",
      align: "right",
      hideBelow: "md",
      sortValue: (t) => valueOf(t),
      render: (t) => formatINR0(valueOf(t)),
    },
    {
      key: "date",
      header: "Date",
      hideBelow: "sm",
      sortValue: (t) => t.at,
      render: (t) => <TwoLine primary={formatDate(t.at)} secondary={formatTime(t.at)} />,
    },
    {
      key: "note",
      header: "Note",
      hideBelow: "lg",
      className: "max-w-[280px] truncate",
      render: (t) => t.note || <span className="text-ink-400">—</span>,
    },
  ];

  return (
    <Page>
      <PageHeader
        title="Transfers"
        description="Moving stock between godowns records a transfer out and a transfer in. The item total doesn't change."
        actions={
          <>
            <Button
              disabled={!rows.length}
              onClick={() =>
                downloadCSV("transfers", [
                  [
                    "Transfer no.",
                    "SKU",
                    "Item",
                    "From",
                    "To",
                    "Units",
                    "Value at cost",
                    "Date",
                    "Note",
                  ],
                  ...rows.map((t) => [
                    t.id,
                    data.items[t.itemId]?.sku,
                    data.items[t.itemId]?.name,
                    data.godowns[t.fromGodownId]?.name,
                    data.godowns[t.toGodownId]?.name,
                    t.qty,
                    valueOf(t).toFixed(2),
                    formatDate(t.at),
                    t.note,
                  ]),
                ])
              }
            >
              <Download className="size-4" aria-hidden />
              Export CSV
            </Button>
            <Button variant="primary" onClick={() => openTransfer()}>
              <ArrowLeftRight className="size-4" aria-hidden />
              New transfer
            </Button>
          </>
        }
      />
      <Card className="overflow-hidden">
        <FilterBar className="border-b border-ink-200">
          <SearchInput
            value={q}
            onChange={(v) => set({ q: v })}
            placeholder="Transfer no., item or SKU"
            label="Search transfers"
          />
          <FilterSelect
            label="Route"
            value={route}
            onChange={(v) => set({ route: v })}
            options={routes}
          />
          <DateRangeFilter range={range} from={from} to={to} now={now} onChange={(v) => set(v)} />
          <ClearFilters
            show={!!q || route !== "all" || !!range}
            onClick={() => clear(["q", "route", "range", "from", "to"])}
          />
        </FilterBar>
        <DataTable
          columns={columns}
          rows={rows}
          getKey={(t) => t.id}
          rowHref={(t) => `/stock/${t.itemId}`}
          sort={{ key: sortKey, dir: sortDir }}
          onSortChange={(key, dir) => set({ sort: key, dir })}
          page={page}
          pageSize={12}
          onPageChange={(p) => set({ page: p })}
          totalCount={all.length}
          mobileRow={(t) => (
            <div className="flex items-center gap-3">
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-[14px] font-medium text-ink-950">
                  {data.items[t.itemId]?.name}
                </span>
                <span className="text-[12px] text-ink-500">
                  <span className="font-mono">{t.id}</span> · {data.godowns[t.fromGodownId]?.name} →{" "}
                  {data.godowns[t.toGodownId]?.name} · {formatShortDate(t.at)}
                </span>
              </div>
              <span className="flex flex-col items-end">
                <b className="font-semibold text-ink-950 tabular-nums">{t.qty}</b>
                <span className="text-[12px] text-ink-500 tabular-nums">
                  {formatINR0(valueOf(t))}
                </span>
              </span>
            </div>
          )}
          empty={
            <EmptyState
              icon={ArrowLeftRight}
              title="No transfers yet"
              description="Move stock between Bhiwandi and Andheri. Both sides are recorded in each item's history."
              action={
                <Button variant="primary" onClick={() => openTransfer()}>
                  New transfer
                </Button>
              }
            />
          }
          noResults={
            <EmptyState
              icon={SearchX}
              title="No transfers match"
              description="Try another item or route."
              action={
                <Button onClick={() => clear(["q", "route", "range", "from", "to"])}>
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

export function TransfersView() {
  return (
    <Hydrated>
      <TransfersContent />
    </Hydrated>
  );
}
