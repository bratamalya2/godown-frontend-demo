"use client";

import Link from "next/link";
import { ArrowLeftRight, Download, History, Package, PenLine, Pencil, ShoppingCart, Truck } from "lucide-react";
import { useMemo } from "react";
import { Hydrated, NotFoundState, Page } from "@/components/layout/page";
import { FilterSelect } from "@/components/shared/filters";
import { Badge, MOVEMENT_TYPE, StatusBadge, StockBadge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { DataTable, type Column } from "@/components/ui/data-table";
import { EmptyState, StockLevelBar } from "@/components/ui/misc";
import { downloadCSV } from "@/lib/csv";
import { lastPurchase } from "@/lib/domain/selectors";
import { onOrderQty, pendingPOsForItem, statusFor, suggestedReorderQty, totalQty } from "@/lib/domain/stock";
import type { MovementType, StockMovement } from "@/lib/domain/types";
import { formatDate, formatINR, formatNumber, formatShortDate, formatSigned, formatTime } from "@/lib/format";
import { useUrlFilters } from "@/lib/hooks/use-url-filters";
import { useInventory } from "@/lib/store/inventory-store";
import { useUI } from "@/lib/store/ui-store";
import { cn } from "@/lib/utils";

export function refHref(m: { refType: string; refId: string }): string | undefined {
  if (m.refType === "PO") return `/purchases/${m.refId}`;
  if (m.refType === "SO") return `/sales/${m.refId}`;
  if (m.refType === "TR") return `/transfers?q=${m.refId}`;
  return undefined;
}

export function RefCell({ m }: { m: StockMovement }) {
  const href = refHref(m);
  if (m.refType === "OPENING") return <span className="text-ink-500">Opening</span>;
  if (m.refType === "ADJ") return <span className="text-ink-400">—</span>;
  return href ? (
    <Link href={href} className="font-mono text-[13px] font-medium text-brand-700 hover:text-brand-800">
      {m.refId}
    </Link>
  ) : (
    <span className="font-mono text-[13px]">{m.refId}</span>
  );
}

const TYPE_FILTER: { value: string; label: string; types: MovementType[] }[] = [
  { value: "purchase", label: "Purchases", types: ["PURCHASE_IN"] },
  { value: "sale", label: "Sales", types: ["SALE_OUT", "SALE_REVERSAL"] },
  { value: "transfer", label: "Transfers", types: ["TRANSFER_IN", "TRANSFER_OUT"] },
  { value: "adjustment", label: "Adjustments", types: ["ADJUSTMENT"] },
  { value: "opening", label: "Opening", types: ["OPENING"] },
];

function ItemDetailContent({ id }: { id: string }) {
  const data = useInventory();
  const openTransfer = useUI((s) => s.openTransfer);
  const openAdjust = useUI((s) => s.openAdjust);
  const { get, set } = useUrlFilters();
  const item = data.items[id];

  const hg = get("hg", "all");
  const ht = get("ht", "all");
  const page = Number(get("page", "1")) || 1;

  const movements = useMemo(
    () => data.movements.filter((m) => m.itemId === id).reverse(),
    [data.movements, id],
  );

  if (!item) {
    return (
      <NotFoundState
        title="Item not found"
        description="This item doesn't exist in this browser's data. It may have been created before a reset."
        action={<ButtonLink href="/stock">Back to stock</ButtonLink>}
      />
    );
  }

  const total = totalQty(data, id);
  const status = statusFor(total, item.minLevel);
  const onOrder = onOrderQty(data, id);
  const pending = pendingPOsForItem(data, id);
  const supplier = data.suppliers[item.preferredSupplierId];
  const last = lastPurchase(data, id);
  const margin = item.sellPrice > 0 ? ((item.sellPrice - item.costPrice) / item.sellPrice) * 100 : 0;
  const suggested = suggestedReorderQty(data, id);
  const godowns = Object.values(data.godowns);

  const typeSet = TYPE_FILTER.find((t) => t.value === ht)?.types;
  const filtered = movements.filter((m) => (hg === "all" || m.godownId === hg) && (!typeSet || typeSet.includes(m.type)));

  const columns: Column<StockMovement>[] = [
    {
      key: "date",
      header: "Date",
      render: (m) => (
        <div className="flex flex-col">
          <span className="text-ink-950">{formatDate(m.at)}</span>
          <span className="text-[12px] text-ink-500">{formatTime(m.at)}</span>
        </div>
      ),
    },
    { key: "type", header: "Type", render: (m) => <StatusBadge config={MOVEMENT_TYPE[m.type]} /> },
    { key: "godown", header: "Godown", render: (m) => data.godowns[m.godownId]?.name },
    {
      key: "change",
      header: "Change",
      align: "right",
      render: (m) => (
        <span className={cn("font-semibold", m.qty > 0 ? "text-success" : "text-danger")}>{formatSigned(m.qty)}</span>
      ),
    },
    { key: "bal", header: "Balance after", align: "right", render: (m) => <span className="text-ink-950">{formatNumber(m.balanceAfter)}</span> },
    { key: "ref", header: "Reference", render: (m) => <RefCell m={m} /> },
    {
      key: "note",
      header: "Note",
      hideBelow: "lg",
      className: "max-w-[260px] truncate",
      render: (m) => (m.note ? <span title={m.note}>{m.note}</span> : <span className="text-ink-400">—</span>),
    },
  ];

  const exportCsv = () =>
    downloadCSV(`${item.sku}-stock-history`, [
      ["Date", "Time", "Type", "Godown", "Change", "Balance after", "Reference", "Note"],
      ...filtered.map((m) => [
        formatDate(m.at),
        formatTime(m.at),
        MOVEMENT_TYPE[m.type].label,
        data.godowns[m.godownId]?.name ?? "",
        m.qty,
        m.balanceAfter,
        m.refType === "ADJ" || m.refType === "OPENING" ? "" : m.refId,
        m.note,
      ]),
    ]);

  return (
    <Page>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <span className="hidden size-12 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700 sm:inline-flex">
            <Package className="size-6" strokeWidth={1.5} aria-hidden />
          </span>
          <div className="flex min-w-0 flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-h1">{item.name}</h1>
              <StockBadge status={status} />
            </div>
            <span className="text-[14px] text-ink-500">
              <span className="font-mono text-[13px] font-medium">{item.sku}</span> · {item.category} · {item.unit}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <ButtonLink href={`/stock/${id}/edit`} variant="ghost" aria-label="Edit item">
            <Pencil className="size-4" aria-hidden />
            <span className="max-sm:sr-only">Edit</span>
          </ButtonLink>
          <Button onClick={() => openAdjust({ itemId: id })}>
            <PenLine className="size-4" aria-hidden />
            Adjust
          </Button>
          <Button onClick={() => openTransfer({ itemId: id })}>
            <ArrowLeftRight className="size-4" aria-hidden />
            Transfer
          </Button>
          <ButtonLink variant="primary" href={`/purchases/new?item=${id}&qty=${suggested}`}>
            <ShoppingCart className="size-4" aria-hidden />
            Reorder
          </ButtonLink>
        </div>
      </div>

      {pending[0] ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-info/20 bg-info-bg px-4 py-3">
          <span className="text-[14px] text-ink-700">
            <b className="font-semibold text-ink-950">{onOrder} on order</b> in{" "}
            {pending.map((po, i) => (
              <span key={po.id}>
                {i > 0 ? ", " : ""}
                <Link href={`/purchases/${po.id}`} className="font-mono text-[13px] font-medium text-brand-700 hover:text-brand-800">
                  {po.id}
                </Link>
              </span>
            ))}{" "}
            from {data.suppliers[pending[0].supplierId]?.name}, expected {formatShortDate(pending[0].expectedDate)}. Receiving it brings stock to{" "}
            {formatNumber(total + onOrder)}.
          </span>
          <ButtonLink size="sm" href={`/purchases/${pending[0].id}`}>
            Open PO
          </ButtonLink>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="flex flex-col gap-3 p-5">
          <span className="caption">Total stock</span>
          <span className="text-display text-ink-950">
            {formatNumber(total)} <span className="text-[16px] font-medium tracking-normal text-ink-500">/ min {item.minLevel}</span>
          </span>
          <StockLevelBar qty={total} min={item.minLevel} status={status} />
          <span className={cn("text-small", status === "in" ? "text-ink-500" : status === "low" ? "text-warning" : "text-danger")}>
            {status === "in"
              ? `${formatNumber(total - item.minLevel)} above minimum`
              : total === item.minLevel
                ? "At minimum level"
                : `${formatNumber(item.minLevel - total)} below minimum`}
          </span>
        </Card>
        <Card className="flex flex-col gap-3 p-5">
          <span className="caption">By godown</span>
          {godowns.map((g, i) => (
            <div key={g.id} className={cn("flex items-center justify-between text-[14px]", i > 0 && "border-t border-ink-100 pt-3")}>
              <Link href={`/godowns/${g.id}`} className="text-ink-700 hover:text-brand-700">
                {g.name}
              </Link>
              <span className="font-semibold text-ink-950 tabular-nums">{formatNumber(data.stock[id]?.[g.id] ?? 0)}</span>
            </div>
          ))}
        </Card>
        <Card className="flex flex-col gap-2.5 p-5">
          <span className="caption">Pricing</span>
          <div className="flex justify-between text-[14px]">
            <span className="text-ink-500">Cost</span>
            <span className="text-ink-950 tabular-nums">{formatINR(item.costPrice)}</span>
          </div>
          <div className="flex justify-between text-[14px]">
            <span className="text-ink-500">Selling price</span>
            <span className="text-ink-950 tabular-nums">{formatINR(item.sellPrice)}</span>
          </div>
          <div className="flex justify-between text-[14px]">
            <span className="text-ink-500">Margin</span>
            <span className="font-semibold text-success tabular-nums">{margin.toFixed(1)}%</span>
          </div>
        </Card>
        <Card className="flex flex-col gap-1.5 p-5">
          <span className="caption">Supplier</span>
          {supplier ? (
            <>
              <Link href={`/suppliers/${supplier.id}`} className="inline-flex items-center gap-1.5 text-[15px] font-semibold text-brand-700 hover:text-brand-800">
                <Truck className="size-4" aria-hidden />
                {supplier.name}
              </Link>
              <span className="text-small text-ink-500">
                {supplier.city} · {supplier.leadTimeDays}-day lead time
              </span>
              {last ? (
                <span className="text-small text-ink-500">
                  Last bought {formatShortDate(last.po.receivedAt!)} · {formatINR(last.line.unitCost)} / {item.unit === "pcs" ? "pc" : item.unit}
                </span>
              ) : (
                <span className="text-small text-ink-500">No purchases yet</span>
              )}
            </>
          ) : (
            <span className="text-small text-ink-500">Not set</span>
          )}
        </Card>
      </div>

      <Card className="overflow-hidden">
        <CardHeader
          title="Stock history"
          description="Every change, with the document that caused it"
          action={
            <>
              <FilterSelect
                label="Godown"
                value={hg}
                onChange={(v) => set({ hg: v })}
                options={godowns.map((g) => ({ value: g.id, label: g.name }))}
              />
              <FilterSelect label="Type" value={ht} onChange={(v) => set({ ht: v })} options={TYPE_FILTER} />
              <Button size="md" onClick={exportCsv} disabled={!filtered.length}>
                <Download className="size-4" aria-hidden />
                CSV
              </Button>
            </>
          }
        />
        <DataTable
          columns={columns}
          rows={filtered}
          getKey={(m) => m.id}
          page={page}
          pageSize={10}
          onPageChange={(p) => set({ page: p })}
          caption={`Stock history for ${item.name}`}
          totalCount={movements.length}
          footerNote={
            filtered.length <= 10 ? `${filtered.length} of ${movements.length} movements · balances are per godown` : undefined
          }
          mobileRow={(m) => (
            <div className="flex items-center gap-3">
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="text-[14px] font-medium text-ink-950">
                  {MOVEMENT_TYPE[m.type].short ?? MOVEMENT_TYPE[m.type].label}
                  {m.refType !== "ADJ" && m.refType !== "OPENING" ? (
                    <span className="font-mono text-[13px] text-ink-500"> · {m.refId}</span>
                  ) : null}
                </span>
                <span className="text-[12px] text-ink-500">
                  {formatShortDate(m.at)} · {data.godowns[m.godownId]?.name} · bal {m.balanceAfter}
                </span>
              </div>
              <span className={cn("font-semibold tabular-nums", m.qty > 0 ? "text-success" : "text-danger")}>{formatSigned(m.qty)}</span>
            </div>
          )}
          empty={<EmptyState icon={History} title="No movements yet" description="Stock changes for this item will appear here." />}
          noResults={
            <EmptyState
              icon={History}
              title="No movements match"
              description="Try another godown or type."
              action={<Button onClick={() => set({ hg: null, ht: null })}>Clear filters</Button>}
            />
          }
        />
      </Card>
      {status !== "in" && !pending.length ? (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-warning-border bg-warning-bg px-4 py-3 text-[14px] text-warning">
          <Badge tone="warning">Suggested</Badge>
          Reorder {suggested} {item.unit} from {supplier?.name ?? "the preferred supplier"} to get back above minimum.
          <ButtonLink size="sm" variant="primary" href={`/purchases/new?item=${id}&qty=${suggested}`} className="ml-auto">
            Reorder {suggested}
          </ButtonLink>
        </div>
      ) : null}
    </Page>
  );
}

export function ItemDetailView({ id }: { id: string }) {
  return (
    <Hydrated>
      <ItemDetailContent id={id} />
    </Hydrated>
  );
}
