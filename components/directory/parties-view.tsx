"use client";

import Link from "next/link";
import { Phone, Plus, SearchX, Truck, Users } from "lucide-react";
import { useMemo } from "react";
import { Hydrated, NotFoundState, Page, PageHeader } from "@/components/layout/page";
import { ClearFilters, FilterBar, FilterSelect, SearchInput } from "@/components/shared/filters";
import { Badge, POBadge, SaleBadge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { DataTable, TwoLine, type Column, type SortDir } from "@/components/ui/data-table";
import { EmptyState, InfoBlock, MiniStat } from "@/components/ui/misc";
import { supplierScores, type SupplierScore } from "@/lib/domain/analytics";
import { grandTotal } from "@/lib/domain/money";
import { customerStats, isLate, saleDisplayStatus, supplierStats } from "@/lib/domain/selectors";
import type { Customer, PurchaseOrder, SalesOrder, Supplier } from "@/lib/domain/types";
import { formatDate, formatINR, formatINR0, formatShortDate, initials, plural } from "@/lib/format";
import { useNow } from "@/lib/hooks/use-now";
import { useUrlFilters } from "@/lib/hooks/use-url-filters";
import { useInventory } from "@/lib/store/inventory-store";
import { cn } from "@/lib/utils";
import { customerDaysToPay } from "./stats";

const RATING_TONE = { Reliable: "success", Watch: "warning", "At risk": "danger" } as const;

function OnTime({ score }: { score?: SupplierScore }) {
  if (!score || !score.pos) return <span className="text-ink-400">—</span>;
  const pct = Math.round(score.onTimePct * 100);
  return (
    <span className="inline-flex items-center gap-2">
      <span className="tabular-nums">{pct}%</span>
      <Badge tone={RATING_TONE[score.rating]}>{score.rating}</Badge>
    </span>
  );
}

function LeadCell({ promised, score }: { promised: number; score?: SupplierScore }) {
  if (!score || !score.pos) return <span>{promised} days</span>;
  const diff = score.avgLead - promised;
  return (
    <span className="tabular-nums">
      {score.avgLead.toFixed(1)} <span className="text-ink-500">/ {promised} days</span>
      <span className={cn("ml-1 text-[12px]", diff > 0.05 ? "text-danger" : "text-success")}>
        ({diff > 0 ? "+" : diff < 0 ? "−" : ""}
        {Math.abs(diff).toFixed(1)})
      </span>
    </span>
  );
}

function Avatar({ name }: { name: string }) {
  return (
    <span
      className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-[12px] font-semibold text-brand-700"
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}

/* ================================================================== */
/* Customers                                                           */
/* ================================================================== */

type CustomerRow = Customer & ReturnType<typeof customerStats> & { daysToPay: number | null };

function CustomerList() {
  const data = useInventory();
  const now = useNow();
  const { get, set, clear } = useUrlFilters();
  const q = get("q");
  const city = get("city", "all");
  const sortKey = get("sort", "billed");
  const sortDir = get("dir", "desc") as SortDir;

  const rows: CustomerRow[] = useMemo(
    () =>
      Object.values(data.customers).map((c) => ({
        ...c,
        ...customerStats(data, c.id, now),
        daysToPay: customerDaysToPay(data, c.id),
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data.customers, data.sales, now],
  );
  const cities = [...new Set(rows.map((r) => r.city))].sort();
  const needle = q.toLowerCase();
  const filtered = rows.filter(
    (r) =>
      (city === "all" || r.city === city) &&
      (!needle ||
        r.name.toLowerCase().includes(needle) ||
        r.contact.toLowerCase().includes(needle) ||
        r.gstin.toLowerCase().includes(needle)),
  );
  const totalOutstanding = rows.reduce((a, r) => a + r.outstanding, 0);

  const columns: Column<CustomerRow>[] = [
    {
      key: "name",
      header: "Customer",
      sortValue: (r) => r.name,
      render: (r) => (
        <Link
          href={`/customers/${r.id}`}
          className="flex items-center gap-3 hover:[&_span.name]:text-brand-700"
        >
          <Avatar name={r.name} />
          <span className="flex flex-col">
            <span className="name font-medium text-ink-950">{r.name}</span>
            <span className="text-[12px] text-ink-500">{r.contact}</span>
          </span>
        </Link>
      ),
    },
    {
      key: "city",
      header: "City",
      sortValue: (r) => r.city,
      hideBelow: "md",
      render: (r) => r.city,
    },
    {
      key: "credit",
      header: "Credit",
      align: "right",
      hideBelow: "lg",
      sortValue: (r) => r.creditDays,
      render: (r) => `${r.creditDays} days`,
    },
    {
      key: "orders",
      header: "Orders",
      align: "right",
      hideBelow: "lg",
      sortValue: (r) => r.orders.length,
      render: (r) => r.orders.length,
    },
    {
      key: "pay",
      header: "Days to pay",
      align: "right",
      hideBelow: "md",
      sortValue: (r) => r.daysToPay ?? -1,
      render: (r) =>
        r.daysToPay === null ? (
          <span className="text-ink-400">—</span>
        ) : (
          <span className={cn("tabular-nums", r.daysToPay > r.creditDays && "text-danger")}>
            {Math.round(r.daysToPay)} days
          </span>
        ),
    },
    {
      key: "billed",
      header: "Total billed",
      align: "right",
      sortValue: (r) => r.totalBilled,
      render: (r) => formatINR0(r.totalBilled),
    },
    {
      key: "outstanding",
      header: "Outstanding",
      align: "right",
      sortValue: (r) => r.outstanding,
      render: (r) =>
        r.outstanding ? (
          <span className="inline-flex items-center gap-2">
            {r.overdue ? <Badge tone="danger">Overdue</Badge> : null}
            {formatINR0(r.outstanding)}
          </span>
        ) : (
          <span className="text-ink-400">—</span>
        ),
    },
    {
      key: "last",
      header: "Last order",
      hideBelow: "xl",
      sortValue: (r) => r.lastOrder ?? "",
      render: (r) => (r.lastOrder ? formatShortDate(r.lastOrder) : "—"),
    },
  ];

  return (
    <Page>
      <PageHeader
        title="Customers"
        description={`${rows.length} retail customers on credit · ${formatINR0(totalOutstanding)} outstanding`}
        actions={
          <ButtonLink variant="primary" href="/sales/new">
            <Plus className="size-4" aria-hidden />
            New sales order
          </ButtonLink>
        }
      />
      <Card className="overflow-hidden">
        <FilterBar className="border-b border-ink-200">
          <SearchInput
            value={q}
            onChange={(v) => set({ q: v })}
            placeholder="Name, contact or GSTIN"
            label="Search customers"
          />
          <FilterSelect
            label="City"
            value={city}
            onChange={(v) => set({ city: v })}
            options={cities.map((c) => ({ value: c, label: c }))}
          />
          <ClearFilters show={!!q || city !== "all"} onClick={() => clear(["q", "city"])} />
        </FilterBar>
        <DataTable
          columns={columns}
          rows={filtered}
          getKey={(r) => r.id}
          rowHref={(r) => `/customers/${r.id}`}
          sort={{ key: sortKey, dir: sortDir }}
          onSortChange={(key, dir) => set({ sort: key, dir })}
          totalCount={rows.length}
          footerNote={`Showing ${filtered.length} of ${rows.length}`}
          mobileRow={(r) => (
            <div className="flex items-center gap-3">
              <Avatar name={r.name} />
              <div className="min-w-0 flex-1">
                <TwoLine primary={r.name} secondary={`${r.city} · ${r.creditDays}-day credit`} />
              </div>
              {r.outstanding ? (
                <span className="text-small font-medium text-ink-950 tabular-nums">
                  {formatINR0(r.outstanding)}
                </span>
              ) : null}
            </div>
          )}
          empty={
            <EmptyState
              icon={Users}
              title="No customers yet"
              description="Customers appear here once added."
            />
          }
          noResults={
            <EmptyState
              icon={SearchX}
              title="No customers match"
              description="Try another name or city."
              action={<Button onClick={() => clear(["q", "city"])}>Clear filters</Button>}
            />
          }
        />
      </Card>
    </Page>
  );
}

function CustomerDetail({ id }: { id: string }) {
  const data = useInventory();
  const now = useNow();
  const c = data.customers[id];
  const stats = useMemo(
    () => (c ? customerStats(data, c.id, now) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data.sales, id, now],
  );
  if (!c || !stats) {
    return (
      <NotFoundState
        title="Customer not found"
        description="There's no customer with this id."
        action={<ButtonLink href="/customers">All customers</ButtonLink>}
      />
    );
  }
  const daysToPay = customerDaysToPay(data, c.id);
  const columns: Column<SalesOrder>[] = [
    {
      key: "id",
      header: "Order no.",
      render: (so) => (
        <Link href={`/sales/${so.id}`} className="font-mono text-[13px] font-medium text-brand-700">
          {so.id}
        </Link>
      ),
    },
    { key: "date", header: "Date", render: (so) => formatDate(so.orderDate) },
    {
      key: "godown",
      header: "Godown",
      hideBelow: "md",
      render: (so) => data.godowns[so.godownId]?.name,
    },
    {
      key: "amount",
      header: "Amount",
      align: "right",
      render: (so) => formatINR(grandTotal(so.lines)),
    },
    {
      key: "status",
      header: "Status",
      render: (so) => <SaleBadge status={saleDisplayStatus(so, now)} />,
    },
  ];
  return (
    <Page>
      <PageHeader
        title={c.name}
        description={`${c.city} · ${c.creditDays}-day credit`}
        actions={
          <ButtonLink variant="primary" href={`/sales/new?customer=${c.id}`}>
            <Plus className="size-4" aria-hidden />
            New sales order
          </ButtonLink>
        }
      />
      <Card className="grid grid-cols-2 gap-5 p-5 md:grid-cols-4">
        <InfoBlock label="Contact">{c.contact}</InfoBlock>
        <InfoBlock label="Phone">
          <a
            href={`tel:${c.phone.replace(/\s/g, "")}`}
            className="inline-flex items-center gap-1.5 text-brand-700 hover:text-brand-800"
          >
            <Phone className="size-3.5" aria-hidden />
            {c.phone}
          </a>
        </InfoBlock>
        <InfoBlock label="GSTIN">
          <span className="font-mono text-[13px]">{c.gstin}</span>
        </InfoBlock>
        <InfoBlock label="Credit terms">{c.creditDays} days</InfoBlock>
      </Card>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <MiniStat
          label="Total billed"
          value={formatINR0(stats.totalBilled)}
          sub="invoiced and paid"
        />
        <MiniStat label="Outstanding" value={formatINR0(stats.outstanding)} sub="unpaid invoices" />
        <MiniStat
          label="Overdue"
          value={formatINR0(stats.overdue)}
          sub={stats.overdue ? "past due date" : "nothing overdue"}
          subTone={stats.overdue ? "danger" : undefined}
        />
        <MiniStat
          label="Days to pay"
          value={daysToPay === null ? "—" : `${Math.round(daysToPay)} days`}
          sub={
            daysToPay === null
              ? "no paid invoices yet"
              : `average · ${c.creditDays}-day terms · ${plural(stats.orders.length, "order")}`
          }
          subTone={daysToPay !== null && daysToPay > c.creditDays ? "danger" : undefined}
        />
      </div>
      <Card className="overflow-hidden">
        <CardHeader title="Orders" />
        <DataTable
          columns={columns}
          rows={stats.orders}
          getKey={(so) => so.id}
          rowHref={(so) => `/sales/${so.id}`}
          pageSize={10}
          empty={
            <EmptyState
              icon={Users}
              title="No orders yet"
              description={`Create the first sales order for ${c.name}.`}
            />
          }
        />
      </Card>
    </Page>
  );
}

export function CustomersView({ id }: { id?: string }) {
  return <Hydrated>{id ? <CustomerDetail id={id} /> : <CustomerList />}</Hydrated>;
}

/* ================================================================== */
/* Suppliers                                                           */
/* ================================================================== */

type SupplierRow = Supplier & ReturnType<typeof supplierStats> & { score?: SupplierScore };

function SupplierList() {
  const data = useInventory();
  const now = useNow();
  const { get, set, clear } = useUrlFilters();
  const q = get("q");
  const city = get("city", "all");
  const sortKey = get("sort", "purchased");
  const sortDir = get("dir", "desc") as SortDir;

  const rows: SupplierRow[] = useMemo(
    () => {
      const scores = supplierScores(data, now);
      return Object.values(data.suppliers).map((s) => ({
        ...s,
        ...supplierStats(data, s.id),
        score: scores.find((x) => x.supplierId === s.id),
      }));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data.suppliers, data.purchases],
  );
  const cities = [...new Set(rows.map((r) => r.city))].sort();
  const needle = q.toLowerCase();
  const filtered = rows.filter(
    (r) =>
      (city === "all" || r.city === city) &&
      (!needle ||
        r.name.toLowerCase().includes(needle) ||
        r.contact.toLowerCase().includes(needle) ||
        r.gstin.toLowerCase().includes(needle)),
  );

  const columns: Column<SupplierRow>[] = [
    {
      key: "name",
      header: "Supplier",
      sortValue: (r) => r.name,
      render: (r) => (
        <Link
          href={`/suppliers/${r.id}`}
          className="flex items-center gap-3 hover:[&_span.name]:text-brand-700"
        >
          <Avatar name={r.name} />
          <span className="flex flex-col">
            <span className="name font-medium text-ink-950">{r.name}</span>
            <span className="text-[12px] text-ink-500">{r.contact}</span>
          </span>
        </Link>
      ),
    },
    {
      key: "city",
      header: "City",
      hideBelow: "md",
      sortValue: (r) => r.city,
      render: (r) => r.city,
    },
    {
      key: "lead",
      header: "Lead · actual / promised",
      align: "right",
      hideBelow: "lg",
      sortValue: (r) => r.score?.avgLead ?? r.leadTimeDays,
      render: (r) => <LeadCell promised={r.leadTimeDays} score={r.score} />,
    },
    {
      key: "ontime",
      header: "On time · 90 days",
      hideBelow: "md",
      sortValue: (r) => r.score?.onTimePct ?? -1,
      render: (r) => <OnTime score={r.score} />,
    },
    {
      key: "items",
      header: "Items",
      align: "right",
      hideBelow: "lg",
      sortValue: (r) =>
        Object.values(data.items).filter((i) => i.preferredSupplierId === r.id).length,
      render: (r) => Object.values(data.items).filter((i) => i.preferredSupplierId === r.id).length,
    },
    {
      key: "purchased",
      header: "Total purchased",
      align: "right",
      sortValue: (r) => r.totalPurchased,
      render: (r) => formatINR0(r.totalPurchased),
    },
    {
      key: "pending",
      header: "Pending POs",
      align: "right",
      sortValue: (r) => r.pendingValue,
      render: (r) =>
        r.pendingCount ? (
          <span className="inline-flex items-center gap-2">
            {r.orders.some((po) => isLate(po, now)) ? <Badge tone="danger">Late</Badge> : null}
            {r.pendingCount} · {formatINR0(r.pendingValue)}
          </span>
        ) : (
          <span className="text-ink-400">—</span>
        ),
    },
  ];

  return (
    <Page>
      <PageHeader
        title="Suppliers"
        description={`${rows.length} suppliers · lead times from ${Math.min(...rows.map((r) => r.leadTimeDays))} to ${Math.max(...rows.map((r) => r.leadTimeDays))} days`}
        actions={
          <ButtonLink variant="primary" href="/purchases/new">
            <Plus className="size-4" aria-hidden />
            New purchase order
          </ButtonLink>
        }
      />
      <Card className="overflow-hidden">
        <FilterBar className="border-b border-ink-200">
          <SearchInput
            value={q}
            onChange={(v) => set({ q: v })}
            placeholder="Name, contact or GSTIN"
            label="Search suppliers"
          />
          <FilterSelect
            label="City"
            value={city}
            onChange={(v) => set({ city: v })}
            options={cities.map((c) => ({ value: c, label: c }))}
          />
          <ClearFilters show={!!q || city !== "all"} onClick={() => clear(["q", "city"])} />
        </FilterBar>
        <DataTable
          columns={columns}
          rows={filtered}
          getKey={(r) => r.id}
          rowHref={(r) => `/suppliers/${r.id}`}
          sort={{ key: sortKey, dir: sortDir }}
          onSortChange={(key, dir) => set({ sort: key, dir })}
          totalCount={rows.length}
          footerNote={`Showing ${filtered.length} of ${rows.length}`}
          mobileRow={(r) => (
            <div className="flex items-center gap-3">
              <Avatar name={r.name} />
              <div className="min-w-0 flex-1">
                <TwoLine
                  primary={r.name}
                  secondary={`${r.city} · ${r.leadTimeDays}-day lead time`}
                />
              </div>
              {r.pendingCount ? <Badge tone="warning">{r.pendingCount} pending</Badge> : null}
            </div>
          )}
          empty={<EmptyState icon={Truck} title="No suppliers yet" />}
          noResults={
            <EmptyState
              icon={SearchX}
              title="No suppliers match"
              description="Try another name or city."
              action={<Button onClick={() => clear(["q", "city"])}>Clear filters</Button>}
            />
          }
        />
      </Card>
    </Page>
  );
}

function SupplierDetail({ id }: { id: string }) {
  const data = useInventory();
  const now = useNow();
  const s = data.suppliers[id];
  const stats = useMemo(() => (s ? supplierStats(data, s.id) : null), [data, s]);
  if (!s || !stats) {
    return (
      <NotFoundState
        title="Supplier not found"
        description="There's no supplier with this id."
        action={<ButtonLink href="/suppliers">All suppliers</ButtonLink>}
      />
    );
  }
  const items = Object.values(data.items).filter((i) => i.preferredSupplierId === s.id);
  const score = supplierScores(data, now).find((x) => x.supplierId === s.id);
  const columns: Column<PurchaseOrder>[] = [
    {
      key: "id",
      header: "PO no.",
      render: (po) => (
        <Link
          href={`/purchases/${po.id}`}
          className="font-mono text-[13px] font-medium text-brand-700"
        >
          {po.id}
        </Link>
      ),
    },
    { key: "date", header: "Order date", render: (po) => formatDate(po.orderDate) },
    {
      key: "exp",
      header: "Expected",
      hideBelow: "md",
      render: (po) =>
        po.status === "received"
          ? `Received ${formatShortDate(po.receivedAt!)}`
          : formatDate(po.expectedDate),
    },
    {
      key: "amount",
      header: "Amount",
      align: "right",
      render: (po) => formatINR(grandTotal(po.lines)),
    },
    {
      key: "status",
      header: "Status",
      render: (po) => <POBadge status={isLate(po, now) ? "late" : po.status} />,
    },
  ];
  return (
    <Page>
      <PageHeader
        title={s.name}
        description={`${s.city} · ${s.leadTimeDays}-day lead time`}
        actions={
          <ButtonLink variant="primary" href={`/purchases/new?supplier=${s.id}`}>
            <Plus className="size-4" aria-hidden />
            New purchase order
          </ButtonLink>
        }
      />
      <Card className="grid grid-cols-2 gap-5 p-5 md:grid-cols-4">
        <InfoBlock label="Contact">{s.contact}</InfoBlock>
        <InfoBlock label="Phone">
          <a
            href={`tel:${s.phone.replace(/\s/g, "")}`}
            className="inline-flex items-center gap-1.5 text-brand-700 hover:text-brand-800"
          >
            <Phone className="size-3.5" aria-hidden />
            {s.phone}
          </a>
        </InfoBlock>
        <InfoBlock label="GSTIN">
          <span className="font-mono text-[13px]">{s.gstin}</span>
        </InfoBlock>
        <InfoBlock label="Lead time · actual / promised">
          <LeadCell promised={s.leadTimeDays} score={score} />
        </InfoBlock>
      </Card>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <MiniStat
          label="Total purchased"
          value={formatINR0(stats.totalPurchased)}
          sub="received orders"
        />
        <MiniStat
          label="Pending"
          value={formatINR0(stats.pendingValue)}
          sub={plural(stats.pendingCount, "order")}
          subTone={stats.pendingCount ? "warning" : undefined}
        />
        <MiniStat
          label="On time · 90 days"
          value={score && score.pos ? `${Math.round(score.onTimePct * 100)}%` : "—"}
          sub={
            score && score.pos
              ? `${score.onTime} of ${score.pos} orders · ${score.rating}`
              : "no deliveries in 90 days"
          }
          subTone={
            score && score.pos
              ? score.rating === "Reliable"
                ? "success"
                : score.rating === "Watch"
                  ? "warning"
                  : "danger"
              : undefined
          }
        />
        <MiniStat label="Preferred for" value={items.length} sub="items reorder from here" />
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Card className="overflow-hidden">
          <CardHeader title="Purchase orders" />
          <DataTable
            columns={columns}
            rows={stats.orders}
            getKey={(po) => po.id}
            rowHref={(po) => `/purchases/${po.id}`}
            pageSize={10}
            empty={<EmptyState icon={Truck} title="No purchase orders yet" />}
          />
        </Card>
        <Card className="overflow-hidden">
          <CardHeader title="Items supplied" />
          <ul className="divide-y divide-ink-100">
            {items.map((i) => (
              <li key={i.id}>
                <Link
                  href={`/stock/${i.id}`}
                  className="flex items-center justify-between gap-3 px-5 py-2.5 hover:bg-ink-50"
                >
                  <TwoLine primary={i.name} secondary={i.sku} mono />
                  <span className="text-small text-ink-500 tabular-nums">
                    {formatINR(i.costPrice)}
                  </span>
                </Link>
              </li>
            ))}
            {!items.length ? (
              <li className="px-5 py-6 text-small text-ink-500">
                No items use this supplier as preferred.
              </li>
            ) : null}
          </ul>
        </Card>
      </div>
    </Page>
  );
}

export function SuppliersView({ id }: { id?: string }) {
  return <Hydrated>{id ? <SupplierDetail id={id} /> : <SupplierList />}</Hydrated>;
}
