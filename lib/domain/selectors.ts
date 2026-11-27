import {
  addDays,
  calendarDaysBetween,
  inRange,
  istMidnight,
  istParts,
  startOfDayIST,
  startOfMonthIST,
  startOfWeekIST,
} from "./dates";
import { abcClasses, coverInfo, health as healthOf } from "./analytics";
import { now as clockNow } from "./clock";
import { grandTotal, round2, subtotal } from "./money";
import { onOrderQty, pendingPOsForItem, statusFor, suggestedReorderQty, totalQty } from "./stock";
import type {
  AbcClass,
  Category,
  HealthStatus,
  ID,
  InventoryState,
  Item,
  PurchaseOrder,
  SalesOrder,
  StockStatus,
} from "./types";

export type Scope = ID | "all";

/* ------------------------------------------------------------------ */
/* Document status helpers                                             */
/* ------------------------------------------------------------------ */

export function isOverdue(so: SalesOrder, now: Date): boolean {
  return so.status === "invoiced" && !!so.dueDate && calendarDaysBetween(so.dueDate, now) > 0;
}

export function daysLate(dueISO: string, now: Date): number {
  return Math.max(0, calendarDaysBetween(dueISO, now));
}

export function isLate(po: PurchaseOrder, now: Date): boolean {
  return po.status === "pending" && calendarDaysBetween(po.expectedDate, now) > 0;
}

export type SaleDisplayStatus = SalesOrder["status"] | "overdue";
export function saleDisplayStatus(so: SalesOrder, now: Date): SaleDisplayStatus {
  return isOverdue(so, now) ? "overdue" : so.status;
}

export type PurchaseDisplayStatus = PurchaseOrder["status"] | "late";

/* ------------------------------------------------------------------ */
/* Items & stock                                                       */
/* ------------------------------------------------------------------ */

export interface ItemRow {
  item: Item;
  byGodown: Record<ID, number>;
  /** total across all godowns — drives status (min level is per item, all godowns) */
  total: number;
  /** qty in the scoped godown (or total) */
  scopedQty: number;
  onOrder: number;
  status: StockStatus;
  value: number;
  shortfall: number;
  /** Healthy · Overstock · Low · Out (analytics.health) */
  health: HealthStatus;
  /** days of cover at the 28-day pace; null = no recent sales */
  cover: number | null;
  /** units a day, last 28 days */
  rate: number;
  cls: AbcClass;
}

export function itemRow(s: InventoryState, item: Item, scope: Scope = "all", now: Date = clockNow()): ItemRow {
  const info = coverInfo(s, item.id, now);
  const byGodown: Record<ID, number> = {};
  for (const g of Object.keys(s.godowns)) byGodown[g] = s.stock[item.id]?.[g] ?? 0;
  const total = totalQty(s, item.id);
  const scopedQty = scope === "all" ? total : (byGodown[scope] ?? 0);
  return {
    item,
    byGodown,
    total,
    scopedQty,
    onOrder: onOrderQty(s, item.id),
    status: statusFor(total, item.minLevel),
    value: round2(scopedQty * item.costPrice),
    shortfall: item.minLevel - total,
    health: healthOf(s, item.id, now),
    cover: info.cover,
    rate: info.rate,
    cls: abcClasses(s, now)[item.id] ?? "C",
  };
}

export function itemRows(s: InventoryState, scope: Scope = "all", now: Date = clockNow()): ItemRow[] {
  return Object.values(s.items).map((i) => itemRow(s, i, scope, now));
}

/** Out first, then by days of cover (shortest first), then name — the "Needs reordering" order. */
export function compareCover(a: ItemRow, b: ItemRow): number {
  const ca = a.total === 0 ? -1 : (a.cover ?? Infinity);
  const cb = b.total === 0 ? -1 : (b.cover ?? Infinity);
  return ca - cb || a.item.name.localeCompare(b.item.name);
}

const STATUS_RANK: Record<StockStatus, number> = { out: 0, low: 1, in: 2 };

/** Out first, then by shortfall (desc), then name. */
export function compareUrgency(a: ItemRow, b: ItemRow): number {
  return (
    STATUS_RANK[a.status] - STATUS_RANK[b.status] ||
    b.shortfall - a.shortfall ||
    a.item.name.localeCompare(b.item.name)
  );
}

export interface LowStockAlert extends ItemRow {
  suggestedQty: number;
  pendingPO?: PurchaseOrder;
}

/** Low and Out items, sorted Out first, then by days of cover (Functional.md FR-14). */
export function lowStockAlerts(s: InventoryState, now: Date = clockNow()): LowStockAlert[] {
  return itemRows(s, "all", now)
    .filter((r) => r.status !== "in")
    .sort(compareCover)
    .map((r) => ({
      ...r,
      suggestedQty: suggestedReorderQty(s, r.item.id),
      pendingPO: pendingPOsForItem(s, r.item.id)[0],
    }));
}

export function stockTotals(s: InventoryState, scope: Scope = "all") {
  const rows = itemRows(s, scope);
  return {
    items: rows.length,
    units: rows.reduce((a, r) => a + r.scopedQty, 0),
    value: round2(rows.reduce((a, r) => a + r.value, 0)),
    low: rows.filter((r) => r.status === "low").length,
    out: rows.filter((r) => r.status === "out").length,
    in: rows.filter((r) => r.status === "in").length,
    healthy: rows.filter((r) => r.health === "healthy").length,
    overstock: rows.filter((r) => r.health === "overstock").length,
  };
}

/* ------------------------------------------------------------------ */
/* Sales                                                               */
/* ------------------------------------------------------------------ */

function inScope(godownId: ID, scope: Scope) {
  return scope === "all" || godownId === scope;
}

/** Invoices that count as sales (invoiced or paid, i.e. stock left). */
export function billedSales(s: InventoryState, scope: Scope = "all"): SalesOrder[] {
  return Object.values(s.sales).filter(
    (so) =>
      (so.status === "invoiced" || so.status === "paid") && so.invoicedAt && inScope(so.godownId, scope),
  );
}

export function salesBetween(s: InventoryState, from: Date, to: Date, scope: Scope = "all") {
  const list = billedSales(s, scope).filter((so) => inRange(so.invoicedAt!, from, to));
  let net = 0;
  let total = 0;
  let margin = 0;
  for (const so of list) {
    net += subtotal(so.lines);
    total += grandTotal(so.lines);
    for (const l of so.lines) {
      const cost = s.items[l.itemId]?.costPrice ?? 0;
      margin += (l.unitPrice - cost) * l.qty;
    }
  }
  return {
    invoices: list,
    count: list.length,
    net: round2(net),
    gst: round2(total - net),
    total: round2(total),
    margin: round2(margin),
  };
}

/** Same calendar days in the previous month (1st → same day/time). */
export function sameDaysLastMonth(now: Date): { from: Date; to: Date } {
  const p = istParts(now);
  const from = istMidnight(p.year, p.month - 1, 1);
  const offset = now.getTime() - startOfMonthIST(now).getTime();
  const lastMonthLen = startOfMonthIST(now).getTime() - from.getTime();
  return { from, to: new Date(from.getTime() + Math.min(offset, lastMonthLen)) };
}

export function receivables(s: InventoryState, now: Date, scope: Scope = "all") {
  const unpaid = Object.values(s.sales).filter(
    (so) => so.status === "invoiced" && inScope(so.godownId, scope),
  );
  const overdue = unpaid.filter((so) => isOverdue(so, now));
  const maxLate = overdue.reduce((m, so) => Math.max(m, daysLate(so.dueDate!, now)), 0);
  return {
    outstanding: round2(unpaid.reduce((a, so) => a + grandTotal(so.lines), 0)),
    outstandingCount: unpaid.length,
    overdue: round2(overdue.reduce((a, so) => a + grandTotal(so.lines), 0)),
    overdueCount: overdue.length,
    maxDaysLate: maxLate,
  };
}

export function saleTabCounts(list: SalesOrder[], now: Date) {
  const c = { all: list.length, draft: 0, invoiced: 0, overdue: 0, paid: 0, cancelled: 0 };
  for (const so of list) {
    c[so.status] += 1;
    if (isOverdue(so, now)) c.overdue += 1;
  }
  return c;
}

/* ------------------------------------------------------------------ */
/* Purchases                                                           */
/* ------------------------------------------------------------------ */

export function pendingPurchases(s: InventoryState, now: Date, scope: Scope = "all") {
  const list = Object.values(s.purchases)
    .filter((po) => po.status === "pending" && inScope(po.godownId, scope))
    .sort((a, b) => a.expectedDate.localeCompare(b.expectedDate));
  const late = list.filter((po) => isLate(po, now));
  return {
    list,
    count: list.length,
    value: round2(list.reduce((a, po) => a + grandTotal(po.lines), 0)),
    late,
  };
}

export function purchaseTabCounts(list: PurchaseOrder[], now: Date) {
  const c = { all: list.length, pending: 0, late: 0, received: 0, cancelled: 0 };
  for (const po of list) {
    c[po.status] += 1;
    if (isLate(po, now)) c.late += 1;
  }
  return c;
}

/* ------------------------------------------------------------------ */
/* Dashboard                                                           */
/* ------------------------------------------------------------------ */

export function dashboardKpis(s: InventoryState, now: Date, scope: Scope = "all") {
  const stock = stockTotals(s, scope);
  const mtd = salesBetween(s, startOfMonthIST(now), now, scope);
  const prev = sameDaysLastMonth(now);
  const lastMonth = salesBetween(s, prev.from, prev.to, scope);
  const change = lastMonth.total > 0 ? ((mtd.total - lastMonth.total) / lastMonth.total) * 100 : null;
  const pos = pendingPurchases(s, now, scope);
  return {
    stock,
    salesMtd: mtd.total,
    salesMtdCount: mtd.count,
    salesChangePct: change,
    pendingPOs: pos,
  };
}

export interface WeekBucket {
  start: Date;
  sales: number;
  purchases: number;
  partial: boolean;
}

/** Last N weeks (Mon–Sun), net of GST. Sales by invoice date, purchases by order date (POs raised). */
export function weeklySalesPurchases(
  s: InventoryState,
  now: Date,
  weeks = 8,
  scope: Scope = "all",
): WeekBucket[] {
  const thisWeek = startOfWeekIST(now);
  const buckets: WeekBucket[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const start = addDays(thisWeek, -7 * i);
    buckets.push({ start, sales: 0, purchases: 0, partial: i === 0 });
  }
  const first = buckets[0]!.start;
  const idx = (iso: string) => Math.floor((new Date(iso).getTime() - first.getTime()) / (7 * 864e5));
  for (const so of billedSales(s, scope)) {
    const i = idx(so.invoicedAt!);
    const b = buckets[i];
    if (b && new Date(so.invoicedAt!) <= now) b.sales += subtotal(so.lines);
  }
  for (const po of Object.values(s.purchases)) {
    if (po.status === "cancelled" || !inScope(po.godownId, scope)) continue;
    const b = buckets[idx(po.orderDate)];
    if (b && new Date(po.orderDate) <= now) b.purchases += subtotal(po.lines);
  }
  return buckets.map((b) => ({ ...b, sales: round2(b.sales), purchases: round2(b.purchases) }));
}

export function recentActivity(s: InventoryState, limit = 10) {
  return s.activity.slice(-limit).reverse();
}

/* ------------------------------------------------------------------ */
/* Reports                                                             */
/* ------------------------------------------------------------------ */

export type RangePreset = "this-month" | "last-month" | "last-30" | "custom";

export interface DateRange {
  from: Date;
  /** exclusive */
  to: Date;
}

export function resolveRange(
  preset: RangePreset,
  now: Date,
  custom?: { from?: string; to?: string },
): { range: DateRange; compare: DateRange } {
  const p = istParts(now);
  if (preset === "last-month") {
    const from = istMidnight(p.year, p.month - 1, 1);
    const to = istMidnight(p.year, p.month, 1);
    return {
      range: { from, to },
      compare: { from: istMidnight(p.year, p.month - 2, 1), to: from },
    };
  }
  if (preset === "last-30") {
    const to = addDays(startOfDayIST(now), 1);
    const from = addDays(to, -30);
    return { range: { from, to }, compare: { from: addDays(from, -30), to: from } };
  }
  if (preset === "custom" && custom?.from && custom?.to) {
    const from = startOfDayIST(custom.from);
    const to = addDays(startOfDayIST(custom.to), 1);
    const len = Math.max(to.getTime() - from.getTime(), 864e5);
    return { range: { from, to }, compare: { from: new Date(from.getTime() - len), to: from } };
  }
  // this month (default): 1st → end of today, compared with the same days last month
  const from = startOfMonthIST(now);
  const to = addDays(startOfDayIST(now), 1);
  const cmpFrom = istMidnight(p.year, p.month - 1, 1);
  return {
    range: { from, to },
    compare: { from: cmpFrom, to: istMidnight(p.year, p.month - 1, p.day + 1) },
  };
}

export function salesReport(s: InventoryState, range: DateRange, compare: DateRange, now: Date, scope: Scope = "all") {
  const cur = salesBetween(s, range.from, range.to, scope);
  const prev = salesBetween(s, compare.from, compare.to, scope);

  // 7-day buckets from range start
  const buckets: { from: Date; to: Date; net: number; prevNet: number }[] = [];
  const shift = range.from.getTime() - compare.from.getTime();
  for (let start = range.from; start < range.to; start = addDays(start, 7)) {
    const end = new Date(Math.min(addDays(start, 7).getTime(), range.to.getTime()));
    buckets.push({ from: start, to: end, net: 0, prevNet: 0 });
  }
  for (const b of buckets) {
    b.net = salesBetween(s, b.from, b.to, scope).net;
    b.prevNet = salesBetween(s, new Date(b.from.getTime() - shift), new Date(b.to.getTime() - shift), scope).net;
  }

  const itemAgg = new Map<ID, { units: number; net: number }>();
  const custAgg = new Map<ID, { invoices: number; net: number }>();
  for (const so of cur.invoices) {
    const c = custAgg.get(so.customerId) ?? { invoices: 0, net: 0 };
    c.invoices += 1;
    c.net += subtotal(so.lines);
    custAgg.set(so.customerId, c);
    for (const l of so.lines) {
      const a = itemAgg.get(l.itemId) ?? { units: 0, net: 0 };
      a.units += l.qty;
      a.net += round2(l.qty * l.unitPrice);
      itemAgg.set(l.itemId, a);
    }
  }
  const rec = receivables(s, now, scope);
  const outstandingByCustomer = new Map<ID, number>();
  for (const so of Object.values(s.sales)) {
    if (so.status !== "invoiced" || !inScope(so.godownId, scope)) continue;
    outstandingByCustomer.set(so.customerId, (outstandingByCustomer.get(so.customerId) ?? 0) + grandTotal(so.lines));
  }

  const topItems = [...itemAgg.entries()]
    .map(([itemId, a]) => ({
      item: s.items[itemId]!,
      units: a.units,
      net: round2(a.net),
      share: cur.net > 0 ? a.net / cur.net : 0,
    }))
    .sort((a, b) => b.net - a.net);
  const topCustomers = [...custAgg.entries()]
    .map(([customerId, c]) => ({
      customer: s.customers[customerId]!,
      invoices: c.invoices,
      net: round2(c.net),
      outstanding: round2(outstandingByCustomer.get(customerId) ?? 0),
    }))
    .sort((a, b) => b.net - a.net);

  return {
    ...cur,
    prevNet: prev.net,
    changePct: prev.net > 0 ? ((cur.net - prev.net) / prev.net) * 100 : null,
    marginPct: cur.net > 0 ? (cur.margin / cur.net) * 100 : 0,
    buckets,
    topItems,
    topCustomers,
    receivables: rec,
  };
}

export function stockReport(s: InventoryState, filters: { godown: Scope; category: Category | "all" }) {
  const godowns = Object.values(s.godowns);
  const categories = new Map<Category, { units: number; value: number; byGodown: Record<ID, number> }>();
  const rows = itemRows(s, filters.godown).filter(
    (r) => filters.category === "all" || r.item.category === filters.category,
  );
  for (const r of rows) {
    const c = categories.get(r.item.category) ?? {
      units: 0,
      value: 0,
      byGodown: Object.fromEntries(godowns.map((g) => [g.id, 0])),
    };
    c.units += r.scopedQty;
    c.value += r.value;
    for (const g of godowns) c.byGodown[g.id]! += round2((r.byGodown[g.id] ?? 0) * r.item.costPrice);
    categories.set(r.item.category, c);
  }
  const byCategory = [...categories.entries()]
    .map(([category, c]) => ({ category, units: c.units, value: round2(c.value), byGodown: c.byGodown }))
    .sort((a, b) => b.value - a.value);
  const totalValue = round2(rows.reduce((a, r) => a + r.value, 0));
  const byGodown = godowns.map((g) => ({
    godown: g,
    units: rows.reduce((a, r) => a + (r.byGodown[g.id] ?? 0), 0),
    value: round2(rows.reduce((a, r) => a + (r.byGodown[g.id] ?? 0) * r.item.costPrice, 0)),
  }));
  return {
    rows: rows.sort(compareUrgency),
    byCategory,
    byGodown,
    totalValue,
    totalUnits: rows.reduce((a, r) => a + r.scopedQty, 0),
    low: rows.filter((r) => r.status === "low").length,
    out: rows.filter((r) => r.status === "out").length,
  };
}

export function purchaseReport(s: InventoryState, range: DateRange, now: Date, scope: Scope = "all") {
  const list = Object.values(s.purchases).filter(
    (po) => po.status !== "cancelled" && inScope(po.godownId, scope) && inRange(po.orderDate, range.from, range.to),
  );
  const bySupplier = new Map<ID, { count: number; total: number; received: number; pending: number }>();
  let total = 0;
  let received = 0;
  let pending = 0;
  for (const po of list) {
    const v = grandTotal(po.lines);
    total += v;
    if (po.status === "received") received += v;
    else pending += v;
    const a = bySupplier.get(po.supplierId) ?? { count: 0, total: 0, received: 0, pending: 0 };
    a.count += 1;
    a.total += v;
    if (po.status === "received") a.received += v;
    else a.pending += v;
    bySupplier.set(po.supplierId, a);
  }
  const allPending = pendingPurchases(s, now, scope);
  return {
    count: list.length,
    total: round2(total),
    received: round2(received),
    pending: round2(pending),
    receivedCount: list.filter((p) => p.status === "received").length,
    pendingCount: list.filter((p) => p.status === "pending").length,
    bySupplier: [...bySupplier.entries()]
      .map(([supplierId, a]) => ({
        supplier: s.suppliers[supplierId]!,
        count: a.count,
        total: round2(a.total),
        received: round2(a.received),
        pending: round2(a.pending),
      }))
      .sort((a, b) => b.total - a.total),
    late: allPending.late,
    orders: list.sort((a, b) => b.orderDate.localeCompare(a.orderDate)),
  };
}

/* ------------------------------------------------------------------ */
/* Directory                                                           */
/* ------------------------------------------------------------------ */

export function customerStats(s: InventoryState, customerId: ID, now: Date) {
  const orders = Object.values(s.sales)
    .filter((so) => so.customerId === customerId)
    .sort((a, b) => b.orderDate.localeCompare(a.orderDate));
  const billed = orders.filter((so) => so.status === "invoiced" || so.status === "paid");
  const unpaid = orders.filter((so) => so.status === "invoiced");
  return {
    orders,
    totalBilled: round2(billed.reduce((a, so) => a + grandTotal(so.lines), 0)),
    outstanding: round2(unpaid.reduce((a, so) => a + grandTotal(so.lines), 0)),
    overdue: round2(unpaid.filter((so) => isOverdue(so, now)).reduce((a, so) => a + grandTotal(so.lines), 0)),
    lastOrder: orders[0]?.orderDate,
  };
}

export function supplierStats(s: InventoryState, supplierId: ID) {
  const orders = Object.values(s.purchases)
    .filter((po) => po.supplierId === supplierId)
    .sort((a, b) => b.orderDate.localeCompare(a.orderDate));
  const received = orders.filter((po) => po.status === "received");
  const pending = orders.filter((po) => po.status === "pending");
  return {
    orders,
    totalPurchased: round2(received.reduce((a, po) => a + grandTotal(po.lines), 0)),
    pendingCount: pending.length,
    pendingValue: round2(pending.reduce((a, po) => a + grandTotal(po.lines), 0)),
    lastOrder: orders[0]?.orderDate,
  };
}

export function godownStats(s: InventoryState, godownId: ID) {
  const rows = itemRows(s, godownId);
  const stocked = rows.filter((r) => r.scopedQty > 0);
  return {
    items: stocked.length,
    units: rows.reduce((a, r) => a + r.scopedQty, 0),
    value: round2(rows.reduce((a, r) => a + r.value, 0)),
    low: rows.filter((r) => r.status !== "in").length,
    emptyHere: rows.filter((r) => r.scopedQty === 0).length,
  };
}

/** Last purchase of an item (received PO), for "Last bought" on item detail. */
export function lastPurchase(s: InventoryState, itemId: ID) {
  return Object.values(s.purchases)
    .filter((po) => po.status === "received" && po.lines.some((l) => l.itemId === itemId))
    .sort((a, b) => (b.receivedAt ?? "").localeCompare(a.receivedAt ?? ""))
    .map((po) => ({ po, line: po.lines.find((l) => l.itemId === itemId)! }))[0];
}
