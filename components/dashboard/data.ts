/**
 * Dashboard view-model: every figure on the page comes from analytics/selectors/insights,
 * computed once per (data, scope, period, day).
 */
import * as A from "@/lib/domain/analytics";
import { calendarDaysBetween, istParts } from "@/lib/domain/dates";
import { briefing } from "@/lib/domain/insights";
import { subtotal } from "@/lib/domain/money";
import {
  itemRows,
  lowStockAlerts,
  pendingPurchases,
  recentActivity,
  salesBetween,
  stockTotals,
  type LowStockAlert,
  type Scope,
} from "@/lib/domain/selectors";
import type { ID, InventoryState, Item, PurchaseOrder } from "@/lib/domain/types";

export type Period = A.DashboardPeriod;
export const PERIODS: { key: Period; label: string }[] = [
  { key: "7d", label: "7 days" },
  { key: "month", label: "This month" },
  { key: "quarter", label: "Quarter" },
];

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "vs Oct", "vs previous 7 days", "vs last quarter" */
export function compareLabel(period: Period, now: Date): string {
  if (period === "month") return `vs ${MONTHS[(istParts(now).month + 11) % 12]}`;
  if (period === "7d") return "vs previous 7 days";
  return "vs last quarter";
}

/** "1 Nov" style label for the start of the period (used in "since …"). */
export function periodStartLabel(from: Date): string {
  const p = istParts(from);
  return `${p.day} ${MONTHS[p.month]}`;
}

export function monthShort(now: Date): string {
  return MONTHS[istParts(now).month]!.toUpperCase();
}

/** Stock value at a past moment, for one godown or all (current value minus later movements). */
export function scopedValueAt(s: InventoryState, at: Date, scope: Scope): number {
  let v = 0;
  for (const item of Object.values(s.items)) {
    const row = s.stock[item.id] ?? {};
    const q = scope === "all" ? Object.values(row).reduce((a, b) => a + b, 0) : (row[scope] ?? 0);
    v += q * item.costPrice;
  }
  const t = at.getTime();
  for (const m of s.movements) {
    if (new Date(m.at).getTime() < t) continue;
    if (scope !== "all" && m.godownId !== scope) continue;
    v -= m.qty * (s.items[m.itemId]?.costPrice ?? 0);
  }
  return v;
}

export interface TopSeller {
  item: Item;
  units: number;
  net: number;
}

export function topSellers(s: InventoryState, from: Date, to: Date, scope: Scope, n = 5): TopSeller[] {
  const agg = new Map<ID, { units: number; net: number }>();
  for (const so of A.invoicesIn(s, from, to, scope)) {
    for (const l of so.lines) {
      const a = agg.get(l.itemId) ?? { units: 0, net: 0 };
      a.units += l.qty;
      a.net += l.qty * l.unitPrice;
      agg.set(l.itemId, a);
    }
  }
  return [...agg.entries()]
    .map(([id, a]) => ({ item: s.items[id]!, ...a }))
    .filter((r) => r.item)
    .sort((a, b) => b.net - a.net)
    .slice(0, n);
}

/** "84 pcs", "210 sets", "1 box", "12 boxes" */
export function unitCount(qty: number, unit: string): string {
  if (unit === "pcs" || qty === 1) return `${qty.toLocaleString("en-IN")} ${unit}`;
  if (unit.endsWith("x") || unit.endsWith("s")) return `${qty.toLocaleString("en-IN")} ${unit}es`;
  return `${qty.toLocaleString("en-IN")} ${unit}s`;
}

/* ------------------------------------------------------------------ */
/* Needs reordering rows                                               */
/* ------------------------------------------------------------------ */

export type RowNoteTone = "success" | "danger" | "warning" | "muted";

export interface ReorderRow extends LowStockAlert {
  info: A.CoverInfo;
  lead: number;
  note: string;
  noteTone: RowNoteTone;
  /** short note for the mobile list */
  shortNote: string;
  action: { kind: "reorder"; qty: number; href: string } | { kind: "view"; href: string } | { kind: "chase"; href: string; po: PurchaseOrder };
}

function reorderRow(s: InventoryState, a: LowStockAlert, now: Date): ReorderRow {
  const info = A.coverInfo(s, a.item.id, now);
  const lead = s.suppliers[a.item.preferredSupplierId]?.leadTimeDays ?? 7;
  const po = a.pendingPO;
  const poLate = !!po && calendarDaysBetween(po.expectedDate, now) > 0;
  const when = (iso: string) => {
    const n = calendarDaysBetween(now, iso);
    return n === 0 ? "today" : n === 1 ? "tomorrow" : `in ${n} days`;
  };
  let note: string;
  let shortNote: string;
  let noteTone: RowNoteTone;
  if (a.total === 0) {
    const missing = Math.round(info.missingPerDay / 100) * 100;
    note = missing > 0 ? `Missing ~₹${missing.toLocaleString("en-IN")} of sales a day` : "Nothing left to sell";
    shortNote = `${a.cls}-class`;
    noteTone = "muted";
  } else if (info.coveringPO) {
    note = `Covered · ${info.coveringPO.id} arrives ${when(info.coveringPO.expectedDate)}`;
    shortNote = `PO arrives ${when(info.coveringPO.expectedDate)}`;
    noteTone = "success";
  } else if (po && poLate) {
    note = `At risk · ${po.id} is late`;
    shortNote = "Its PO is late";
    noteTone = "danger";
  } else if (po) {
    note = `At risk · ${po.id} arrives ${when(po.expectedDate)}`;
    shortNote = `PO arrives ${when(po.expectedDate)}`;
    noteTone = "warning";
  } else if (info.cover !== null && info.cover < lead) {
    note = `At risk · supplier needs ${lead} days`;
    shortNote = "Nothing on order";
    noteTone = "danger";
  } else {
    note = `Supplier needs ${lead} days`;
    shortNote = "Nothing on order";
    noteTone = "muted";
  }
  const action: ReorderRow["action"] = !po
    ? { kind: "reorder", qty: a.suggestedQty, href: `/purchases/new?item=${a.item.id}&qty=${a.suggestedQty}` }
    : poLate
      ? { kind: "chase", href: `/suppliers/${po.supplierId}`, po }
      : { kind: "view", href: `/purchases/${po.id}` };
  return { ...a, info, lead, note, shortNote, noteTone, action };
}

/* ------------------------------------------------------------------ */
/* The model                                                           */
/* ------------------------------------------------------------------ */

export function dashboardModel(s: InventoryState, now: Date, scope: Scope, period: Period) {
  const range = A.periodRange(period, now);
  const prev = A.previousPeriod(period, now);
  const end = new Date(now.getTime() + 1);

  const stock = stockTotals(s, scope);
  const valueFrom = scopedValueAt(s, range.from, scope);
  const stockDeltaPct = valueFrom > 0 ? ((stock.value - valueFrom) / valueFrom) * 100 : null;

  const sales = salesBetween(s, range.from, now, scope);
  const prevSales = salesBetween(s, prev.from, prev.to, scope);
  const salesChangePct = prevSales.total > 0 ? ((sales.total - prevSales.total) / prevSales.total) * 100 : null;

  const pending = pendingPurchases(s, now, scope);
  const spark = A.kpiSparklines(s, now);

  const turnover = A.turnover(s, now);
  const suppliers = A.supplierTotals(s, now);
  const aging = A.stockAging(s, now);
  const totalValueAll = aging.reduce((a, b) => a + b.value, 0);
  const aged = aging[3]?.value ?? 0;

  const alerts = lowStockAlerts(s, now).map((a) => reorderRow(s, a, now));
  const rows = itemRows(s, "all", now);
  const health = {
    healthy: rows.filter((r) => r.health === "healthy").length,
    overstock: rows.filter((r) => r.health === "overstock").length,
    low: rows.filter((r) => r.health === "low").length,
    out: rows.filter((r) => r.health === "out").length,
    overstockValue: rows.filter((r) => r.health === "overstock").reduce((a, r) => a + r.total * r.item.costPrice, 0),
    total: rows.length,
  };

  const change = A.valueChange(s, range.from, end);
  const byGodown = A.valueByGodown(s);
  const byCategory = A.valueByCategory(s, scope);
  const weeks = A.weeklySeries(s, now, 8);
  const receivables = A.receivablesByAge(s, now, scope);
  const top = topSellers(s, range.from, now, scope);
  const activity = recentActivity(s, 6);
  const brief = briefing(s, now, 3);

  return {
    range,
    prev,
    stock,
    stockDeltaPct,
    sales,
    salesNet: sales.invoices.reduce((a, so) => a + subtotal(so.lines), 0),
    salesChangePct,
    pending,
    spark,
    turnover,
    suppliers,
    aged,
    agedPct: totalValueAll > 0 ? aged / totalValueAll : 0,
    alerts,
    health,
    change,
    byGodown,
    byCategory,
    weeks,
    receivables,
    top,
    activity,
    brief,
  };
}

export type DashboardModel = ReturnType<typeof dashboardModel>;
