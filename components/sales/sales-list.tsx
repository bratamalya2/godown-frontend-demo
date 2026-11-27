"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CircleCheck,
  Copy,
  Download,
  Ellipsis,
  Eye,
  Plus,
  Printer,
  ReceiptText,
  SearchX,
} from "lucide-react";
import { useMemo } from "react";
import { toast } from "sonner";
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
import { SaleBadge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DataTable, TwoLine, type Column, type SortDir } from "@/components/ui/data-table";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@/components/ui/menu";
import { EmptyState } from "@/components/ui/misc";
import { downloadCSV } from "@/lib/csv";
import { inRange } from "@/lib/domain/dates";
import { grandTotal, subtotal } from "@/lib/domain/money";
import { stockShortfalls } from "@/lib/domain/sales";
import { daysLate, isOverdue, saleDisplayStatus, saleTabCounts } from "@/lib/domain/selectors";
import type { SalesOrder } from "@/lib/domain/types";
import { formatDate, formatINR, formatINR0, formatShortDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { OrderPipelineCard, UnpaidByAgeCard } from "./sales-overview";
import { useNow } from "@/lib/hooks/use-now";
import { useGodownFilter } from "@/lib/hooks/use-godown-filter";
import { useUrlFilters } from "@/lib/hooks/use-url-filters";
import { useInventory } from "@/lib/store/inventory-store";

type TabKey = "all" | "draft" | "invoiced" | "overdue" | "paid" | "cancelled";

function RowActions({ so }: { so: SalesOrder }) {
  const router = useRouter();
  const data = useInventory();
  const invoiceSale = useInventory((s) => s.invoiceSale);
  const markPaid = useInventory((s) => s.markPaid);
  const canInvoice =
    so.status === "draft" && stockShortfalls(data, so.godownId, so.lines).length === 0;
  return (
    <Menu>
      <MenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={`More actions for ${so.id}`}>
          <Ellipsis className="size-4" />
        </Button>
      </MenuTrigger>
      <MenuContent>
        <MenuItem icon={<Eye />} onSelect={() => router.push(`/sales/${so.id}`)}>
          View order
        </MenuItem>
        {so.status === "draft" ? (
          <MenuItem
            icon={<ReceiptText />}
            disabled={!canInvoice}
            onSelect={() => {
              const r = invoiceSale(so.id);
              if (r.ok)
                toast.success(`Invoice ${so.id} created`, { description: "Stock updated." });
              else toast.error(r.error.message);
            }}
          >
            {canInvoice ? "Create invoice" : "Not enough stock to invoice"}
          </MenuItem>
        ) : null}
        {so.status === "invoiced" ? (
          <MenuItem
            icon={<CircleCheck />}
            onSelect={() => {
              const r = markPaid(so.id);
              if (r.ok)
                toast.success(`${so.id} marked paid`, {
                  description: formatINR(grandTotal(so.lines)),
                });
              else toast.error(r.error.message);
            }}
          >
            Mark paid
          </MenuItem>
        ) : null}
        {so.status === "invoiced" || so.status === "paid" ? (
          <MenuItem icon={<Printer />} onSelect={() => router.push(`/sales/${so.id}/print`)}>
            Print invoice
          </MenuItem>
        ) : null}
        <MenuSeparator />
        <MenuItem icon={<Copy />} onSelect={() => router.push(`/sales/new?from=${so.id}`)}>
          Duplicate
        </MenuItem>
      </MenuContent>
    </Menu>
  );
}

function SalesListContent() {
  const data = useInventory();
  const now = useNow();
  const { get, set, clear } = useUrlFilters();

  const status = get("status", "all") as TabKey;
  const q = get("q");
  const customer = get("customer", "all");
  const gf = useGodownFilter();
  const godown = gf.value;
  const dates = listDateRange(get, set, now);
  const sortKey = get("sort", "id");
  const sortDir = get("dir", "desc") as SortDir;
  const page = Number(get("page", "1")) || 1;

  const all = useMemo(() => Object.values(data.sales), [data.sales]);
  const dateRange = dates.dateRange;
  const needle = q.toLowerCase();
  const base = all.filter(
    (so) =>
      (customer === "all" || so.customerId === customer) &&
      (godown === "all" || so.godownId === godown) &&
      (!dateRange || inRange(so.orderDate, dateRange.from, dateRange.to)) &&
      (!needle ||
        so.id.toLowerCase().includes(needle) ||
        (data.customers[so.customerId]?.name ?? "").toLowerCase().includes(needle)),
  );
  const counts = saleTabCounts(base, now);
  const rows = base.filter((so) =>
    status === "all" ? true : status === "overdue" ? isOverdue(so, now) : so.status === status,
  );

  const scope = godown === "all" ? "all" : godown;

  const filtersActive = !!q || customer !== "all" || !dates.isDefault || !gf.isDefault;

  const columns: Column<SalesOrder>[] = [
    {
      key: "id",
      header: "Order no.",
      sortValue: (so) => so.id,
      render: (so) => (
        <Link
          href={`/sales/${so.id}`}
          className="font-mono text-[13px] font-medium text-brand-700 hover:text-brand-800"
        >
          {so.id}
        </Link>
      ),
    },
    {
      key: "customer",
      header: "Customer",
      sortValue: (so) => data.customers[so.customerId]?.name ?? "",
      render: (so) => (
        <TwoLine
          primary={data.customers[so.customerId]?.name}
          secondary={data.customers[so.customerId]?.city}
        />
      ),
    },
    {
      key: "godown",
      header: "Godown",
      hideBelow: "lg",
      sortValue: (so) => so.godownId,
      render: (so) => data.godowns[so.godownId]?.name,
    },
    {
      key: "date",
      header: "Date",
      hideBelow: "md",
      sortValue: (so) => so.orderDate,
      render: (so) => formatDate(so.orderDate),
    },
    {
      key: "items",
      header: "Items",
      align: "right",
      hideBelow: "lg",
      sortValue: (so) => so.lines.length,
      render: (so) => so.lines.length,
    },
    {
      key: "amount",
      header: "Amount",
      align: "right",
      sortValue: (so) => grandTotal(so.lines),
      render: (so) => (
        <span className={cn(so.status === "cancelled" && "text-ink-400 line-through")}>
          {formatINR(grandTotal(so.lines))}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      sortValue: (so) => saleDisplayStatus(so, now),
      render: (so) => {
        const d = saleDisplayStatus(so, now);
        return (
          <div className="flex flex-col items-start gap-0.5">
            <SaleBadge status={d} />
            {d === "invoiced" && so.dueDate ? (
              <span className="text-[12px] text-ink-500">Due {formatShortDate(so.dueDate)}</span>
            ) : d === "overdue" ? (
              <span className="text-[12px] text-danger">
                {daysLate(so.dueDate!, now)} days late
              </span>
            ) : null}
          </div>
        );
      },
    },
    {
      key: "actions",
      header: "Actions",
      srHeader: "Actions",
      align: "right",
      render: (so) => <RowActions so={so} />,
    },
  ];

  const exportCsv = () =>
    downloadCSV("sales-orders", [
      [
        "Order no.",
        "Customer",
        "City",
        "Godown",
        "Order date",
        "Invoiced",
        "Due",
        "Paid",
        "Items",
        "Subtotal",
        "GST",
        "Total",
        "Status",
      ],
      ...rows.map((so) => {
        const sub = subtotal(so.lines);
        const total = grandTotal(so.lines);
        return [
          so.id,
          data.customers[so.customerId]?.name,
          data.customers[so.customerId]?.city,
          data.godowns[so.godownId]?.name,
          formatDate(so.orderDate),
          so.invoicedAt ? formatDate(so.invoicedAt) : "",
          so.dueDate ? formatDate(so.dueDate) : "",
          so.paidAt ? formatDate(so.paidAt) : "",
          so.lines.length,
          sub.toFixed(2),
          (total - sub).toFixed(2),
          total.toFixed(2),
          saleDisplayStatus(so, now),
        ];
      }),
    ]);

  return (
    <Page>
      <PageHeader
        title="Sales orders"
        description="Invoices reduce stock in the selected godown. Drafts don't."
        actions={
          <>
            <Button onClick={exportCsv} disabled={!rows.length}>
              <Download className="size-4" aria-hidden />
              Export CSV
            </Button>
            <ButtonLink variant="primary" href="/sales/new">
              <Plus className="size-4" aria-hidden />
              New sales order
            </ButtonLink>
          </>
        }
      />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <OrderPipelineCard data={data} now={now} scope={scope} />
        <UnpaidByAgeCard data={data} now={now} scope={scope} />
      </div>
      <Card className="overflow-hidden">
        <Tabs<TabKey>
          label="Status"
          value={status}
          onChange={(k) => set({ status: k === "all" ? null : k })}
          tabs={[
            { key: "all", label: "All", count: counts.all },
            { key: "draft", label: "Draft", count: counts.draft },
            { key: "invoiced", label: "Invoiced", count: counts.invoiced },
            { key: "overdue", label: "Overdue", count: counts.overdue },
            { key: "paid", label: "Paid", count: counts.paid },
            { key: "cancelled", label: "Cancelled", count: counts.cancelled },
          ]}
        />
        <FilterBar className="border-b border-ink-200">
          <SearchInput
            value={q}
            onChange={(v) => set({ q: v })}
            placeholder="Order no. or customer"
            label="Search orders"
          />
          <FilterSelect
            label="Customer"
            value={customer}
            onChange={(v) => set({ customer: v })}
            options={Object.values(data.customers)
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((c) => ({ value: c.id, label: c.name }))}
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
            onClick={() => clear(["q", "customer", "godown", "range", "from", "to"])}
          />
        </FilterBar>
        <DataTable
          columns={columns}
          rows={rows}
          getKey={(so) => so.id}
          rowHref={(so) => `/sales/${so.id}`}
          sort={{ key: sortKey, dir: sortDir }}
          onSortChange={(key, dir) => set({ sort: key, dir })}
          page={page}
          pageSize={10}
          onPageChange={(p) => set({ page: p })}
          totalCount={all.length}
          caption="Sales orders"
          mobileRow={(so) => (
            <div className="flex items-center gap-3">
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-[14px] font-medium text-ink-950">
                  <span className="font-mono">{so.id}</span> · {data.customers[so.customerId]?.name}
                </span>
                <span className="text-[12px] text-ink-500">
                  {formatINR0(grandTotal(so.lines))} · {formatShortDate(so.orderDate)}
                </span>
              </div>
              <SaleBadge status={saleDisplayStatus(so, now)} />
            </div>
          )}
          empty={
            <EmptyState
              icon={ReceiptText}
              title="No sales orders yet"
              description="Create your first order. Drafts don't touch stock until you invoice."
              action={
                <ButtonLink variant="primary" href="/sales/new">
                  New sales order
                </ButtonLink>
              }
            />
          }
          noResults={
            <EmptyState
              icon={SearchX}
              title="No orders match"
              description="Try a different order number or customer, or clear the filters."
              action={
                <Button
                  onClick={() =>
                    clear(["q", "customer", "godown", "range", "from", "to", "status"])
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

export function SalesListView() {
  return (
    <Hydrated>
      <SalesListContent />
    </Hydrated>
  );
}
