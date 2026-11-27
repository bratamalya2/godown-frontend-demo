"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeftRight,
  ChevronRight,
  CircleCheck,
  Download,
  History,
  MoreHorizontal,
  Package,
  PenLine,
  Pencil,
  ReceiptText,
  ShoppingCart,
  TrendingDown,
  TrendingUp,
  TriangleAlert,
  Truck,
} from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { ChartCard, SERIES, SimpleBars, StepLine } from "@/components/charts";
import { Hydrated, NotFoundState, Page } from "@/components/layout/page";
import { FilterSelect } from "@/components/shared/filters";
import { ClassBadge, HealthBadge, MOVEMENT_TYPE, StatusBadge } from "@/components/ui/badge";
import { Button, ButtonLink, buttonClass } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { DataTable, type Column } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/misc";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/ui/menu";
import { downloadCSV } from "@/lib/csv";
import * as A from "@/lib/domain/analytics";
import { calendarDaysBetween } from "@/lib/domain/dates";
import { lastPurchase } from "@/lib/domain/selectors";
import { onOrderQty, pendingPOsForItem, suggestedReorderQty, totalQty } from "@/lib/domain/stock";
import type { InventoryState, Item, MovementType, PurchaseOrder, StockMovement } from "@/lib/domain/types";
import { formatDate, formatINR, formatINR0, formatNumber, formatShortDate, formatSigned, formatTime } from "@/lib/format";
import { useNow } from "@/lib/hooks/use-now";
import { useUrlFilters } from "@/lib/hooks/use-url-filters";
import { useInventory } from "@/lib/store/inventory-store";
import { useUI } from "@/lib/store/ui-store";
import { cn } from "@/lib/utils";
import { HealthLevelBar, paceText, roughDuration } from "./stock-parts";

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

const DAY = 864e5;
const unitShort = (u: string) => (u === "pcs" ? "pc" : u);

/** "today", "tomorrow", "on 2 Dec", "2 days late" */
function arrival(po: PurchaseOrder, now: Date) {
  const d = calendarDaysBetween(now, po.expectedDate);
  if (d < 0) return { text: `${-d} ${d === -1 ? "day" : "days"} late`, late: true, short: `${-d}d late` };
  if (d === 0) return { text: "arriving today", late: false, short: "today" };
  if (d === 1) return { text: "arriving tomorrow", late: false, short: "tomorrow" };
  return { text: `arriving ${formatShortDate(po.expectedDate)}`, late: false, short: formatShortDate(po.expectedDate) };
}

/** Everything the item page shows, computed once per state/clock change. */
function useItemView(data: InventoryState, item: Item | undefined, now: Date) {
  return useMemo(() => {
    if (!item) return null;
    const id = item.id;
    const total = totalQty(data, id);
    const info = A.coverInfo(data, id, now);
    const health = A.health(data, id, now);
    const cls = A.abcClasses(data, now)[id] ?? "C";
    const pending = pendingPOsForItem(data, id);
    const onOrder = onOrderQty(data, id);
    const sold28 = A.unitsSold(data, id, new Date(now.getTime() - 28 * DAY), now);
    const soldPrev = A.unitsSold(data, id, new Date(now.getTime() - 56 * DAY), new Date(now.getTime() - 28 * DAY));
    // margin this month, from invoices
    let mQty = 0;
    let mNet = 0;
    for (const so of A.invoicesIn(data, A.startOfMonthIST(now), now)) {
      for (const l of so.lines) {
        if (l.itemId !== id) continue;
        mQty += l.qty;
        mNet += l.qty * l.unitPrice;
      }
    }
    const mMargin = mNet - mQty * item.costPrice;
    const series = A.stockSeries(data, id, now, 60);
    const working = A.reorderWorking(data, id, now);
    const weekly = A.weeklyUnits(data, id, now);
    const score = A.supplierScores(data, now).find((x) => x.supplierId === item.preferredSupplierId);
    return {
      total,
      info,
      health,
      cls,
      pending,
      onOrder,
      sold28,
      soldPrev,
      month: { qty: mQty, net: mNet, margin: mMargin },
      series,
      working,
      weekly,
      score,
      last: lastPurchase(data, id),
      suggested: suggestedReorderQty(data, id),
    };
  }, [data, item, now]);
}

function ItemDetailContent({ id }: { id: string }) {
  const data = useInventory();
  const now = useNow();
  const openTransfer = useUI((s) => s.openTransfer);
  const openAdjust = useUI((s) => s.openAdjust);
  const { get, set } = useUrlFilters();
  const router = useRouter();
  const item = data.items[id];
  const v = useItemView(data, item, now);

  const hg = get("hg", "all");
  const ht = get("ht", "all");
  const page = Number(get("page", "1")) || 1;

  const movements = useMemo(() => data.movements.filter((m) => m.itemId === id).reverse(), [data.movements, id]);

  if (!item || !v) {
    return (
      <NotFoundState
        title="Item not found"
        description="This item doesn't exist in this browser's data. It may have been created before a reset."
        action={<ButtonLink href="/stock">Back to stock</ButtonLink>}
      />
    );
  }

  const supplier = data.suppliers[item.preferredSupplierId];
  const godowns = Object.values(data.godowns);
  const po = v.pending[0];
  const poQty = po ? po.lines.filter((l) => l.itemId === id).reduce((a, l) => a + l.qty, 0) : 0;
  const reorderHref = `/purchases/new?item=${id}&qty=${v.suggested}`;
  const unitMargin = item.sellPrice - item.costPrice;
  const marginPct = item.sellPrice > 0 ? (unitMargin / item.sellPrice) * 100 : 0;
  const coverDays = v.info.cover;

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
      render: (m) => <span className={cn("font-semibold", m.qty > 0 ? "text-success" : "text-danger")}>{formatSigned(m.qty)}</span>,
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

  /* ---------------- chart data ---------------- */
  const points = v.series.points.map((p) => ({ label: formatShortDate(p.day), qty: p.qty, tooltipLabel: formatDate(p.day) }));
  const dayKey = (d: Date) => d.getTime();
  const indexOf = new Map(v.series.points.map((p, i) => [dayKey(p.day), i]));
  const events = v.series.events
    .map((e) => ({ index: indexOf.get(dayKey(e.day)) ?? -1, label: `+${e.qty} received` }))
    .filter((e) => e.index >= 0);
  const projection = po && poQty > 0 ? { qty: poQty, label: `${po.id} · +${poQty} ${arrival(po, now).short}` } : undefined;
  const avgWeek = v.weekly.reduce((a, w) => a + w.units, 0) / Math.max(1, v.weekly.length);
  const trend = v.sold28 - v.soldPrev;

  /* ---------------- shared pieces ---------------- */
  const actions = (
    <>
      <Button onClick={() => openAdjust({ itemId: id })}>
        <PenLine className="size-4" aria-hidden />
        Adjust
      </Button>
      <Button onClick={() => openTransfer({ itemId: id })}>
        <ArrowLeftRight className="size-4" aria-hidden />
        Transfer
      </Button>
      <ButtonLink variant="primary" href={reorderHref}>
        <ShoppingCart className="size-4" aria-hidden />
        Reorder
      </ButtonLink>
    </>
  );

  const banner = po ? (
    <div className="hidden flex-wrap items-center justify-between gap-3 rounded-lg border border-info/15 bg-info-bg px-4 py-3 md:flex">
      <span className="flex items-start gap-2.5 text-[14px] text-info">
        <Truck className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} aria-hidden />
        <span>
          <b className="font-semibold">{formatNumber(v.onOrder)} on order</b> in{" "}
          {v.pending.map((p, i) => (
            <span key={p.id}>
              {i > 0 ? ", " : ""}
              <Link href={`/purchases/${p.id}`} className="font-mono text-[13px] font-medium underline underline-offset-2">
                {p.id}
              </Link>
            </span>
          ))}
          , {arrival(po, now).text}. That brings stock to {formatNumber(v.total + v.onOrder)}
          {v.info.rate > 0 ? `, ${roughDuration((v.total + v.onOrder) / v.info.rate)} of cover at ${paceText(v.info.rate)}` : ""}.
        </span>
      </span>
      <ButtonLink size="sm" href={`/purchases/${po.id}`}>
        Open PO
      </ButtonLink>
    </div>
  ) : v.health === "low" || v.health === "out" ? (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-warning-border bg-warning-bg px-4 py-3">
      <span className="flex items-start gap-2.5 text-[14px] text-warning">
        <TriangleAlert className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} aria-hidden />
        <span>
          <b className="font-semibold">{v.total === 0 ? "Out of stock" : "At the reorder point"}</b> and nothing is on order.{" "}
          {v.info.missingPerDay > 0 ? `Missing about ${formatINR0(v.info.missingPerDay)} of sales a day. ` : ""}
          Reorder {v.suggested} {item.unit} from {supplier?.name ?? "the preferred supplier"}
          {supplier ? `; they need ${supplier.leadTimeDays} days` : ""}.
        </span>
      </span>
      <ButtonLink size="sm" variant="primary" href={reorderHref}>
        Reorder {v.suggested}
      </ButtonLink>
    </div>
  ) : null;

  return (
    <Page>
      {/* ---------------- header ---------------- */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <span className="hidden size-14 shrink-0 items-center justify-center rounded-lg border border-ink-200 bg-ink-50 text-ink-500 sm:inline-flex">
            <Package className="size-6" strokeWidth={1.5} aria-hidden />
          </span>
          <div className="flex min-w-0 flex-col gap-1">
            <div className="md:hidden">
              <HealthBadge status={v.health} />
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-h1">{item.name}</h1>
              <span className="hidden items-center gap-2 md:inline-flex">
                <HealthBadge status={v.health} />
                <ClassBadge cls={v.cls} size="md" />
              </span>
            </div>
            <span className="text-[14px] text-ink-500">
              <span className="font-mono text-[13px] font-medium">{item.sku}</span> · {item.category} · {item.unit}
              {supplier ? (
                <span className="max-md:hidden">
                  {" "}
                  · preferred supplier{" "}
                  <Link href={`/suppliers/${supplier.id}`} className="hover:text-brand-700 hover:underline">
                    {supplier.name}
                  </Link>
                </span>
              ) : null}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 max-md:hidden">
          <Menu>
            <MenuTrigger className={buttonClass("ghost", "icon")} aria-label="More actions">
              <MoreHorizontal className="size-4" aria-hidden />
            </MenuTrigger>
            <MenuContent>
              <MenuItem icon={<Pencil />} onSelect={() => router.push(`/stock/${id}/edit`)}>
                Edit item
              </MenuItem>
              <MenuItem icon={<Download />} onSelect={exportCsv}>
                Export history (CSV)
              </MenuItem>
            </MenuContent>
          </Menu>
          {actions}
        </div>
      </div>

      {banner}

      {/* mobile: total stock card + PO pill (15.png) */}
      <Card className="flex flex-col gap-3 p-4 md:hidden">
        <div className="flex items-center justify-between">
          <span className="caption">Total stock</span>
          <span className={cn("text-[13px]", v.health === "low" || v.health === "out" ? "text-warning" : "text-ink-500")}>
            {v.total <= item.minLevel ? `${item.minLevel - v.total} below reorder point` : `${v.total - item.minLevel} above reorder point`}
          </span>
        </div>
        <span className="text-display text-ink-950 tabular-nums">
          {formatNumber(v.total)} <span className="text-[16px] font-medium tracking-normal text-ink-500">/ reorder {item.minLevel}</span>
        </span>
        <HealthLevelBar qty={v.total} min={item.minLevel} health={v.health} />
        <div className="grid grid-cols-2 gap-2">
          {godowns.map((g) => (
            <Link key={g.id} href={`/godowns/${g.id}`} className="rounded-md bg-ink-50 px-3 py-2">
              <span className="block text-[12px] text-ink-500">{g.name}</span>
              <span className="text-[17px] font-semibold text-ink-950 tabular-nums">{formatNumber(data.stock[id]?.[g.id] ?? 0)}</span>
            </Link>
          ))}
        </div>
      </Card>
      {po ? (
        <Link
          href={`/purchases/${po.id}`}
          className="flex items-center gap-2 rounded-lg border border-info/15 bg-info-bg px-4 py-3 text-[14px] text-info md:hidden"
        >
          <Truck className="size-4 shrink-0" strokeWidth={1.75} aria-hidden />
          <span className="flex-1">
            <b className="font-semibold">{formatNumber(v.onOrder)} on order</b> · <span className="font-mono text-[13px]">{po.id}</span>, due{" "}
            {formatShortDate(po.expectedDate)}
          </span>
          <ChevronRight className="size-4" aria-hidden />
        </Link>
      ) : null}

      {/* desktop KPIs */}
      <div className="hidden gap-4 md:grid md:grid-cols-2 xl:grid-cols-4">
        <Kpi label="In stock">
          <span className="text-display text-ink-950 tabular-nums">
            {formatNumber(v.total)} <span className="text-[15px] font-medium tracking-normal text-ink-500">/ reorder at {item.minLevel}</span>
          </span>
          <span className="text-small text-ink-500">{godowns.map((g) => `${g.name} ${formatNumber(data.stock[id]?.[g.id] ?? 0)}`).join(" · ")}</span>
        </Kpi>
        <Kpi label="Days of cover">
          <span
            className={cn(
              "text-display tabular-nums",
              v.total === 0 ? "text-danger" : coverDays !== null && coverDays < 8 ? "text-warning" : coverDays !== null && coverDays > 90 ? "text-info" : "text-ink-950",
            )}
          >
            {v.total === 0 ? "None left" : coverDays === null ? "—" : `~${Math.max(1, Math.round(coverDays))} days`}
          </span>
          <span className="text-small text-ink-500">
            {v.total === 0
              ? v.info.missingPerDay > 0
                ? `missing ~${formatINR0(v.info.missingPerDay)} of sales a day`
                : "nothing to sell"
              : v.info.rate > 0
                ? `selling about ${paceText(v.info.rate)}`
                : "no sales in the last 4 weeks"}
          </span>
        </Kpi>
        <Kpi label="Sold, last 4 weeks">
          <span className="text-display text-ink-950 tabular-nums">
            {formatNumber(v.sold28)} {item.unit}
          </span>
          <span className={cn("inline-flex items-center gap-1 text-small", trend > 0 ? "text-success" : trend < 0 ? "text-danger" : "text-ink-500")}>
            {trend > 0 ? <TrendingUp className="size-3.5" aria-hidden /> : trend < 0 ? <TrendingDown className="size-3.5" aria-hidden /> : null}
            {trend === 0 ? `same as the 4 weeks before` : `${trend > 0 ? "up" : "down"} from ${formatNumber(v.soldPrev)} the 4 weeks before`}
          </span>
        </Kpi>
        <Kpi label="Margin this month">
          <span className="text-display text-ink-950 tabular-nums">{formatINR0(v.month.margin)}</span>
          <span className="text-small text-ink-500">
            {v.month.qty
              ? `${formatNumber(v.month.qty)} sold × ${formatINR0(v.month.margin / v.month.qty)} each · ${((v.month.margin / v.month.net) * 100).toFixed(1)}%`
              : "nothing sold yet this month"}
          </span>
        </Kpi>
      </div>

      {/* chart + reorder working */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <ChartCard
          title="Stock level, last 60 days"
          subtitle={
            <>
              <span className="max-md:hidden">Total across both godowns{projection ? " · dashed line shows the expected delivery" : ""}</span>
              <span className="md:hidden">Dashed amber line is the reorder point</span>
            </>
          }
          legend={
            <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-ink-700">
              <li className="inline-flex items-center gap-1.5">
                <span className="h-0.5 w-3.5 rounded-full bg-brand-600" aria-hidden />
                Stock
              </li>
              <li className="inline-flex items-center gap-1.5">
                <span className="w-3.5 border-t-2 border-dashed border-[#d97706]" aria-hidden />
                Reorder point
              </li>
              <li className="inline-flex items-center gap-1.5">
                <span className="size-2.5 rounded-full bg-status-good" aria-hidden />
                Purchase received
              </li>
            </ul>
          }
          table={{
            columns: [{ label: "Day" }, { label: "In stock", align: "right" }],
            rows: [
              ...points.map((p) => [p.tooltipLabel, formatNumber(p.qty)]),
              ...(projection ? [[`Expected (${projection.label})`, formatNumber(v.total + projection.qty)]] : []),
            ],
          }}
        >
          <StepLine
            points={points}
            reorderPoint={item.minLevel}
            events={events}
            projection={projection}
            height={250}
            label={`Stock of ${item.name} over the last 60 days: now ${v.total}, reorder point ${item.minLevel}${
              projection ? `; ${projection.label}` : ""
            }.`}
          />
        </ChartCard>

        <ReorderCard item={item} v={v} supplierName={supplier?.name} />
      </div>

      {/* mobile action grid */}
      <div className="grid grid-cols-3 gap-2 md:hidden">
        <MobileAction icon={<PenLine className="size-[18px]" />} label="Adjust" onClick={() => openAdjust({ itemId: id })} />
        <MobileAction icon={<ArrowLeftRight className="size-[18px]" />} label="Transfer" onClick={() => openTransfer({ itemId: id })} />
        <Link
          href={reorderHref}
          className="flex h-14 flex-col items-center justify-center gap-1 rounded-lg bg-brand-700 text-[13px] font-medium text-white hover:bg-brand-800"
        >
          <ShoppingCart className="size-[18px]" strokeWidth={1.75} aria-hidden />
          Reorder
        </Link>
      </div>

      {/* units per week + pricing */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <ChartCard
          className="max-md:hidden"
          title="Units sold per week"
          subtitle={`Last 8 weeks · average ${avgWeek.toFixed(1)} a week`}
          table={{
            columns: [{ label: "Week of" }, { label: "Units", align: "right" }],
            rows: v.weekly.map((w) => [formatDate(w.start), formatNumber(w.units)]),
          }}
        >
          <SimpleBars
            data={v.weekly.map((w) => ({ label: formatShortDate(w.start), value: w.units, tooltipLabel: `Week of ${formatShortDate(w.start)}` }))}
            color={SERIES.sales}
            formatValue={(n) => `${formatNumber(n)} ${item.unit}`}
            height={150}
            label={`Units of ${item.name} sold per week, last 8 weeks: ${v.weekly.map((w) => w.units).join(", ")}. Average ${avgWeek.toFixed(1)} a week.`}
          />
        </ChartCard>

        <Card className="flex flex-col">
          <CardHeader title="Pricing and supplier" className="border-0 pb-0 max-md:hidden" />
          <div className="flex flex-col gap-4 p-5">
            <div className="flex flex-col gap-2 max-md:hidden">
              <div className="flex justify-between text-[13px] text-ink-500">
                <span>Cost {formatINR0(item.costPrice)}</span>
                <span>Price {formatINR0(item.sellPrice)}</span>
              </div>
              <div className="flex h-2.5 gap-[2px]" role="img" aria-label={`Cost ${formatINR0(item.costPrice)}, margin ${formatINR0(unitMargin)} of a ${formatINR0(item.sellPrice)} price`}>
                <span className="rounded-l-[3px] bg-ink-300" style={{ flex: `${Math.max(0, item.costPrice)} 1 0%` }} />
                <span className="rounded-r-[3px] bg-brand-600" style={{ flex: `${Math.max(0, unitMargin)} 1 0%` }} />
              </div>
              <span className="text-right text-[13px] font-semibold text-success">
                {formatINR0(unitMargin)} margin · {marginPct.toFixed(1)}%
              </span>
            </div>
            <dl className="flex flex-col divide-y divide-ink-100 text-[14px] md:border-t md:border-ink-100">
              <Row label="Cost / selling" className="md:hidden">
                {formatINR0(item.costPrice)} / {formatINR0(item.sellPrice)}
              </Row>
              <Row label="Margin" className="md:hidden">
                <span className="font-semibold text-success">{marginPct.toFixed(1)}%</span>
              </Row>
              <Row label="Supplier">
                {supplier ? (
                  <Link href={`/suppliers/${supplier.id}`} className="font-medium text-brand-700 hover:text-brand-800">
                    {supplier.name}
                  </Link>
                ) : (
                  <span className="text-ink-400">Not set</span>
                )}
              </Row>
              <Row label="On time" className="max-md:hidden">
                {v.score && v.score.pos ? `${Math.round(v.score.onTimePct * 100)}% · ${v.score.pos} orders` : <span className="text-ink-400">No deliveries yet</span>}
              </Row>
              <Row label="Last bought" className="max-md:hidden">
                {v.last ? (
                  `${formatShortDate(v.last.po.receivedAt!)} · ${formatINR(v.last.line.unitCost)} / ${unitShort(item.unit)}`
                ) : (
                  <span className="text-ink-400">No purchases yet</span>
                )}
              </Row>
            </dl>
          </div>
        </Card>
      </div>

      {/* stock history */}
      <Card className="overflow-hidden">
        <CardHeader
          title="Stock history"
          description={<span className="max-md:hidden">Every change, with the document that caused it</span>}
          action={
            <>
              <span className="max-md:hidden">
                <FilterSelect label="Godown" value={hg} onChange={(val) => set({ hg: val })} options={godowns.map((g) => ({ value: g.id, label: g.name }))} />
              </span>
              <FilterSelect label="Type" value={ht} onChange={(val) => set({ ht: val })} options={TYPE_FILTER} />
              <Button size="md" onClick={exportCsv} disabled={!filtered.length} className="max-md:hidden">
                <Download className="size-4" aria-hidden />
                CSV
              </Button>
            </>
          }
        />
        <div className="max-md:hidden">
          <DataTable
            columns={columns}
            rows={filtered}
            getKey={(m) => m.id}
            page={page}
            pageSize={10}
            onPageChange={(p) => set({ page: p })}
            caption={`Stock history for ${item.name}`}
            totalCount={movements.length}
            footerNote={filtered.length <= 10 ? `${filtered.length} of ${movements.length} movements · balances are per godown` : undefined}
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
        </div>
        <MobileHistory movements={filtered} data={data} />
      </Card>
    </Page>
  );
}

/* ------------------------------------------------------------------ */

type View = NonNullable<ReturnType<typeof useItemView>>;

function Kpi({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Card className="flex flex-col gap-2 p-5">
      <span className="caption">{label}</span>
      {children}
    </Card>
  );
}

function Row({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn("flex items-center justify-between gap-3 py-2.5 first:pt-0 md:first:pt-2.5", className)}>
      <dt className="text-ink-500">{label}</dt>
      <dd className="text-right text-ink-950 tabular-nums">{children}</dd>
    </div>
  );
}

function MobileAction({ icon, label, onClick }: { icon: ReactNode; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-14 flex-col items-center justify-center gap-1 rounded-lg border border-ink-200 bg-white text-[13px] font-medium text-ink-950 hover:bg-ink-50 [&_svg]:stroke-[1.75]"
    >
      {icon}
      {label}
    </button>
  );
}

/** "Why the reorder point is 10": rate × lead + safety, with the suggestion from the last 8 weeks. */
function ReorderCard({ item, v, supplierName }: { item: Item; v: View; supplierName?: string }) {
  const w = v.working;
  const tiles = [
    { value: w.shownRate.toFixed(1), label: "sold a day", short: "a day" },
    { value: String(w.lead), label: "days lead time", short: "lead days" },
    { value: String(w.buffer), label: "safety stock", short: "buffer" },
  ];
  const slow = w.actualLead !== null && w.actualLead > w.lead * 1.2;
  const direction = w.suggested > w.current ? "rising" : "slowing";
  return (
    <Card className="flex flex-col gap-4 p-5">
      <div className="flex flex-col gap-0.5">
        <h2 className="text-h2 text-ink-950">
          <span className="max-md:hidden">Why the reorder point is {w.current}</span>
          <span className="md:hidden">Why reorder at {w.current}</span>
        </h2>
        <p className="text-[13px] text-ink-500 max-md:hidden">Sales during the supplier&apos;s lead time, plus a buffer</p>
      </div>
      <div className="flex items-center gap-1.5">
        {tiles.map((t, i) => (
          <div key={t.label} className="contents">
            {i > 0 ? (
              <span className="text-ink-400" aria-hidden>
                {i === 1 ? "×" : "+"}
              </span>
            ) : null}
            <div className="flex min-w-0 flex-1 flex-col items-center rounded-md border border-ink-200 px-2 py-2 md:flex-none md:px-4">
              <span className="text-[20px] leading-7 font-semibold text-ink-950 tabular-nums">{t.value}</span>
              <span className="text-[11px] whitespace-nowrap text-ink-500">
                <span className="max-md:hidden">{t.label}</span>
                <span className="md:hidden">{t.short}</span>
              </span>
            </div>
          </div>
        ))}
        <span className="text-ink-400 md:hidden" aria-hidden>
          =
        </span>
        <div className="flex min-w-0 flex-1 flex-col items-center rounded-md border border-warning-border bg-warning-bg px-2 py-2 md:hidden">
          <span className="text-[20px] leading-7 font-semibold text-warning tabular-nums">{w.current}</span>
          <span className="text-[11px] text-warning">reorder</span>
        </div>
      </div>
      <div className="flex items-center justify-between rounded-md border border-warning-border bg-warning-bg px-4 py-3 max-md:hidden">
        <span className="text-[14px] text-warning">Reorder when stock reaches</span>
        <span className="text-[22px] font-semibold text-warning tabular-nums">{w.current}</span>
      </div>
      <ul className="flex flex-col gap-2 text-[13px] text-ink-700 max-md:hidden">
        <Check ok>
          Uses the last 8 weeks of sales: {formatNumber(w.sold56)} sold in 56 days.
        </Check>
        {w.actualLead !== null ? (
          <Check ok={!slow}>
            {supplierName ?? "The supplier"} has delivered in {w.actualLead.toFixed(1)} days on average
            {slow ? `, slower than the ${w.lead} promised` : ""}.
          </Check>
        ) : null}
        {w.differs ? (
          <Check ok={false}>
            Sales are {direction}. Godown would suggest {w.suggested > w.current ? "raising" : "lowering"} the reorder point to {w.suggested}.
          </Check>
        ) : (
          <Check ok>The reorder point matches the current selling pace.</Check>
        )}
      </ul>
      <p className="text-[13px] text-ink-700 md:hidden">
        {w.differs
          ? `Sales are ${direction} (${formatNumber(v.sold28)} in the last 4 weeks, ${v.sold28 >= v.soldPrev ? "up" : "down"} from ${formatNumber(
              v.soldPrev,
            )}), so Godown suggests ${w.suggested}.`
          : `${formatNumber(w.sold56)} sold in the last 8 weeks; ${item.minLevel} still fits that pace.`}
      </p>
    </Card>
  );
}

function Check({ ok, children }: { ok: boolean; children: ReactNode }) {
  return (
    <li className="flex items-start gap-2">
      {ok ? (
        <CircleCheck className="mt-0.5 size-3.5 shrink-0 text-success" strokeWidth={1.75} aria-hidden />
      ) : (
        <TriangleAlert className="mt-0.5 size-3.5 shrink-0 text-warning" strokeWidth={1.75} aria-hidden />
      )}
      <span>{children}</span>
    </li>
  );
}

/* ---------------- mobile history: transfer legs merged into one row ---------------- */

const MOBILE_ICON: Record<string, { icon: typeof Package; cls: string; label: string }> = {
  PURCHASE_IN: { icon: Package, cls: "bg-success-bg text-success", label: "Purchase" },
  SALE_OUT: { icon: ReceiptText, cls: "bg-info-bg text-info", label: "Sale" },
  SALE_REVERSAL: { icon: ReceiptText, cls: "bg-info-bg text-info", label: "Sale reversed" },
  TRANSFER: { icon: ArrowLeftRight, cls: "bg-ink-100 text-ink-700", label: "Transfer" },
  ADJUSTMENT: { icon: PenLine, cls: "bg-warning-bg text-warning", label: "Adjustment" },
  OPENING: { icon: History, cls: "bg-ink-100 text-ink-700", label: "Opening" },
};

function MobileHistory({ movements, data }: { movements: StockMovement[]; data: InventoryState }) {
  const [limit, setLimit] = useState(10);
  const merged = useMemo(() => {
    const out: { key: string; type: string; m: StockMovement; route?: string; units?: number }[] = [];
    const seen = new Set<string>();
    for (const m of movements) {
      if (m.type === "TRANSFER_IN" || m.type === "TRANSFER_OUT") {
        if (seen.has(m.refId)) continue;
        seen.add(m.refId);
        const legs = movements.filter((x) => x.refId === m.refId && (x.type === "TRANSFER_IN" || x.type === "TRANSFER_OUT"));
        const from = legs.find((x) => x.type === "TRANSFER_OUT");
        const to = legs.find((x) => x.type === "TRANSFER_IN");
        out.push({
          key: m.refId,
          type: "TRANSFER",
          m,
          units: Math.abs(m.qty),
          route: `${data.godowns[from?.godownId ?? ""]?.name ?? "?"} → ${data.godowns[to?.godownId ?? ""]?.name ?? "?"}`,
        });
      } else out.push({ key: m.id, type: m.type, m });
    }
    return out;
  }, [movements, data.godowns]);

  if (!merged.length) return <p className="px-4 py-6 text-center text-small text-ink-500 md:hidden">No movements match.</p>;
  return (
    <div className="md:hidden">
      <ul className="divide-y divide-ink-100">
        {merged.slice(0, limit).map((e) => {
          const cfg = MOBILE_ICON[e.type] ?? MOBILE_ICON.OPENING!;
          const Icon = cfg.icon;
          const href = refHref(e.m);
          const ref = e.m.refType === "ADJ" || e.m.refType === "OPENING" ? null : e.m.refId;
          return (
            <li key={e.key} className="flex items-center gap-3 px-4 py-3">
              <span className={cn("inline-flex size-9 shrink-0 items-center justify-center rounded-full", cfg.cls)}>
                <Icon className="size-4" strokeWidth={1.75} aria-hidden />
              </span>
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="text-[14px] text-ink-950">
                  {cfg.label}
                  {ref ? (
                    <>
                      {" · "}
                      {href ? (
                        <Link href={href} className="font-mono text-[13px] font-medium text-brand-700">
                          {ref}
                        </Link>
                      ) : (
                        <span className="font-mono text-[13px]">{ref}</span>
                      )}
                    </>
                  ) : null}
                </span>
                <span className="truncate text-[12px] text-ink-500">
                  {formatShortDate(e.m.at)} · {e.route ?? `${data.godowns[e.m.godownId]?.name} · bal ${e.m.balanceAfter}`}
                </span>
              </div>
              <span
                className={cn(
                  "font-semibold tabular-nums",
                  e.type === "TRANSFER" ? "text-ink-700" : e.m.qty > 0 ? "text-success" : "text-danger",
                )}
              >
                {e.type === "TRANSFER" ? formatNumber(e.units!) : formatSigned(e.m.qty)}
              </span>
            </li>
          );
        })}
      </ul>
      {merged.length > limit ? (
        <div className="border-t border-ink-100 p-3">
          <Button className="w-full" onClick={() => setLimit((l) => l + 10)}>
            Show more
          </Button>
        </div>
      ) : null}
    </div>
  );
}

export function ItemDetailView({ id }: { id: string }) {
  return (
    <Hydrated>
      <ItemDetailContent id={id} />
    </Hydrated>
  );
}
