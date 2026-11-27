/**
 * Analytics layer (Business.md §7.2–7.5, Architecture §4.3).
 * Pure functions over state + a clock. Nothing here is stored; every chart, table, KPI
 * and briefing reads these, so the numbers can't disagree.
 */
import { addDays, calendarDaysBetween, inRange, istMidnight, istParts, startOfDayIST, startOfMonthIST, startOfWeekIST } from "./dates";
import { grandTotal, round2, subtotal } from "./money";
import { pendingPOsForItem, statusFor, totalQty } from "./stock";
import type {
  AbcClass,
  Category,
  HealthStatus,
  ID,
  InventoryState,
  Item,
  PurchaseOrder,
  SalesOrder,
  StockMovement,
} from "./types";
import { CATEGORIES } from "./types";

const DAY = 864e5;

/* ------------------------------------------------------------------ */
/* Indexing + memo                                                     */
/* ------------------------------------------------------------------ */

const indexCache = new WeakMap<StockMovement[], Map<ID, StockMovement[]>>();

/** Movements grouped by item (oldest first). Cached per movements array. */
export function movementsByItem(s: InventoryState): Map<ID, StockMovement[]> {
  let idx = indexCache.get(s.movements);
  if (!idx) {
    idx = new Map();
    for (const m of s.movements) {
      const list = idx.get(m.itemId);
      if (list) list.push(m);
      else idx.set(m.itemId, [m]);
    }
    indexCache.set(s.movements, idx);
  }
  return idx;
}

const memo = new WeakMap<object, Map<string, unknown>>();
/** Memoise an expensive selector per state slice + key (period, minute). */
function cached<T>(anchor: object, key: string, fn: () => T): T {
  let m = memo.get(anchor);
  if (!m) {
    m = new Map();
    memo.set(anchor, m);
  }
  if (m.has(key)) return m.get(key) as T;
  const v = fn();
  m.set(key, v);
  return v;
}


/* ------------------------------------------------------------------ */
/* Selling pace (§7.2)                                                 */
/* ------------------------------------------------------------------ */

/** Units sold (SALE_OUT − SALE_REVERSAL) in [from, to). */
export function unitsSold(s: InventoryState, itemId: ID, from: Date, to: Date): number {
  const list = movementsByItem(s).get(itemId) ?? [];
  let n = 0;
  const a = from.getTime();
  const b = to.getTime();
  for (const m of list) {
    if (m.type !== "SALE_OUT" && m.type !== "SALE_REVERSAL") continue;
    const t = new Date(m.at).getTime();
    if (t >= a && t < b) n -= m.qty;
  }
  return n;
}

export function dailyRate(s: InventoryState, itemId: ID, now: Date, days = 28): number {
  return unitsSold(s, itemId, new Date(now.getTime() - days * DAY), now) / days;
}

/** totalQty ÷ dailyRate; null when nothing sold recently ("No recent sales"). */
export function daysOfCover(s: InventoryState, itemId: ID, now: Date): number | null {
  const rate = dailyRate(s, itemId, now);
  if (rate <= 0) return null;
  return totalQty(s, itemId) / rate;
}

/** Out → Low (≤ reorder point) → Overstock (> 90 days of cover, or no recent sales) → Healthy. */
export function health(s: InventoryState, itemId: ID, now: Date): HealthStatus {
  const item = s.items[itemId];
  const qty = totalQty(s, itemId);
  const base = statusFor(qty, item?.minLevel ?? 0);
  if (base === "out") return "out";
  if (base === "low") return "low";
  const cover = daysOfCover(s, itemId, now);
  if (cover === null || cover > 90) return "overstock";
  return "healthy";
}

export interface CoverInfo {
  rate: number;
  cover: number | null;
  runsOutOn: Date | null;
  /** Pending PO that arrives before the item runs out */
  coveringPO?: PurchaseOrder;
  /** First pending PO for the item (may be late / after run-out) */
  pendingPO?: PurchaseOrder;
  atRisk: boolean;
  /** Missing sales per day (₹) when out of stock — pace from the 28 days before it ran out */
  missingPerDay: number;
}

export function coverInfo(s: InventoryState, itemId: ID, now: Date): CoverInfo {
  const item = s.items[itemId]!;
  const rate = dailyRate(s, itemId, now);
  const qty = totalQty(s, itemId);
  const cover = rate > 0 ? qty / rate : null;
  const runsOutOn = cover !== null ? addDays(now, cover) : null;
  const pending = pendingPOsForItem(s, itemId);
  const pendingPO = pending[0];
  const coveringPO = pending.find((po) => runsOutOn && new Date(po.expectedDate) <= runsOutOn && calendarDaysBetween(po.expectedDate, now) <= 0);
  const lead = s.suppliers[item.preferredSupplierId]?.leadTimeDays ?? 7;
  const lateCover = !!pendingPO && calendarDaysBetween(pendingPO.expectedDate, now) > 0;
  const atRisk = qty > 0 && ((cover !== null && cover < lead && !coveringPO) || lateCover);
  let missingPerDay = 0;
  if (qty === 0) {
    const lastOut = lastStockOutAt(s, itemId);
    if (lastOut) {
      const r = unitsSold(s, itemId, new Date(lastOut.getTime() - 28 * DAY), new Date(lastOut.getTime() + 1)) / 28;
      missingPerDay = r * item.sellPrice;
    }
  }
  return { rate, cover, runsOutOn, coveringPO, pendingPO, atRisk, missingPerDay };
}

/** When the item's total last hit zero (null if it never did). */
export function lastStockOutAt(s: InventoryState, itemId: ID): Date | null {
  const list = movementsByItem(s).get(itemId) ?? [];
  const byGodown: Record<ID, number> = {};
  let at: Date | null = null;
  for (const m of list) {
    byGodown[m.godownId] = m.balanceAfter;
    const total = Object.values(byGodown).reduce((a, b) => a + b, 0);
    if (total === 0) at = new Date(m.at);
  }
  return at;
}

/* ------------------------------------------------------------------ */
/* Reorder point (§7.3)                                                */
/* ------------------------------------------------------------------ */

export interface ReorderWorking {
  /** Current reorder point (item.minLevel) */
  current: number;
  /** Explanation of the current value: rate × lead + buffer */
  shownRate: number;
  lead: number;
  buffer: number;
  /** Suggested from the last 56 days */
  suggested: number;
  rate56: number;
  sold56: number;
  safety: number;
  /** Average actual delivery days of the preferred supplier (90 days), if known */
  actualLead: number | null;
  /** True when suggestion differs from current by ≥ 20% */
  differs: boolean;
}

export function reorderWorking(s: InventoryState, itemId: ID, now: Date): ReorderWorking {
  const item = s.items[itemId]!;
  const supplier = s.suppliers[item.preferredSupplierId];
  const lead = supplier?.leadTimeDays ?? 7;
  const sold56 = unitsSold(s, itemId, new Date(now.getTime() - 56 * DAY), now);
  const rate56 = sold56 / 56;
  const safety = item.safetyStock ?? Math.ceil(rate56 * 2);
  const suggested = Math.ceil(rate56 * lead) + safety;
  const buffer = Math.max(1, Math.round(item.minLevel * 0.2));
  const shownRate = Math.max(0, (item.minLevel - buffer) / lead);
  const score = supplierScores(s, now).find((x) => x.supplierId === item.preferredSupplierId);
  return {
    current: item.minLevel,
    shownRate,
    lead,
    buffer,
    suggested,
    rate56,
    sold56,
    safety,
    actualLead: score && score.pos > 0 ? score.avgLead : null,
    differs: item.minLevel > 0 && Math.abs(suggested - item.minLevel) / item.minLevel >= 0.2,
  };
}

/* ------------------------------------------------------------------ */
/* Sales value helpers                                                 */
/* ------------------------------------------------------------------ */

/** Invoices that count as sales (invoiced or paid) with invoicedAt in [from, to). */
export function invoicesIn(s: InventoryState, from: Date, to: Date, godown: ID | "all" = "all"): SalesOrder[] {
  return Object.values(s.sales).filter(
    (so) =>
      (so.status === "invoiced" || so.status === "paid") &&
      !!so.invoicedAt &&
      inRange(so.invoicedAt, from, to) &&
      (godown === "all" || so.godownId === godown),
  );
}

/** Net sales value per item over [from, to). */
export function salesValueByItem(s: InventoryState, from: Date, to: Date): Map<ID, { units: number; net: number }> {
  const out = new Map<ID, { units: number; net: number }>();
  for (const so of invoicesIn(s, from, to)) {
    for (const l of so.lines) {
      const a = out.get(l.itemId) ?? { units: 0, net: 0 };
      a.units += l.qty;
      a.net += l.qty * l.unitPrice;
      out.set(l.itemId, a);
    }
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* ABC (§7.4)                                                          */
/* ------------------------------------------------------------------ */

export interface AbcRow {
  item: Item;
  net: number;
  share: number;
  cumulative: number;
  cls: AbcClass;
}

export function abcAnalysis(s: InventoryState, now: Date, days = 90): AbcRow[] {
  return cached(s.sales, `abc|${days}|${Math.floor(now.getTime() / DAY)}|${Object.keys(s.items).length}`, () => {
    const values = salesValueByItem(s, new Date(now.getTime() - days * DAY), now);
    const total = [...values.values()].reduce((a, v) => a + v.net, 0) || 1;
    const rows = Object.values(s.items)
      .map((item) => ({ item, net: values.get(item.id)?.net ?? 0 }))
      .sort((a, b) => b.net - a.net || a.item.name.localeCompare(b.item.name));
    let cum = 0;
    return rows.map((r) => {
      const before = cum;
      cum += r.net / total;
      // A: the items that make up the first 70% of sales; B: the next 20%; C: the rest.
      const cls: AbcClass = before < 0.7 - 1e-9 && cum <= 0.705 ? "A" : before < 0.9 - 1e-9 && cum <= 0.905 ? "B" : "C";
      return { item: r.item, net: r.net, share: r.net / total, cumulative: cum, cls };
    });
  });
}

export function abcClasses(s: InventoryState, now: Date): Record<ID, AbcClass> {
  const out: Record<ID, AbcClass> = {};
  for (const r of abcAnalysis(s, now)) out[r.item.id] = r.cls;
  return out;
}

export function abcSummary(s: InventoryState, now: Date) {
  const rows = abcAnalysis(s, now);
  const sum = (c: AbcClass) => rows.filter((r) => r.cls === c).reduce((a, r) => a + r.share, 0);
  const count = (c: AbcClass) => rows.filter((r) => r.cls === c).length;
  return (["A", "B", "C"] as AbcClass[]).map((cls) => ({ cls, items: count(cls), share: sum(cls) }));
}

/* ------------------------------------------------------------------ */
/* Stock value over time, FIFO aging (§7.4)                            */
/* ------------------------------------------------------------------ */

/** Stock qty per item at a moment (replaying movements strictly before `at`). */
export function stockAt(s: InventoryState, at: Date): Map<ID, number> {
  const t = at.getTime();
  const out = new Map<ID, number>();
  for (const m of s.movements) {
    if (new Date(m.at).getTime() >= t) continue;
    out.set(m.itemId, (out.get(m.itemId) ?? 0) + m.qty);
  }
  return out;
}

export function stockValueAt(s: InventoryState, at: Date, filter?: (item: Item) => boolean): number {
  let v = 0;
  for (const [itemId, qty] of stockAt(s, at)) {
    const item = s.items[itemId];
    if (!item || (filter && !filter(item))) continue;
    v += qty * item.costPrice;
  }
  return round2(v);
}

export const AGE_BUCKETS = ["0–30 days", "31–60 days", "61–90 days", "90+ days"] as const;

/** FIFO aging per item (transfers ignored — they don't change the item's lots). */
export function stockAging(s: InventoryState, now: Date): { bucket: (typeof AGE_BUCKETS)[number]; value: number }[] {
  return cached(s.movements, `aging|${Math.floor(now.getTime() / DAY)}`, () => {
    const buckets = [0, 0, 0, 0];
    for (const [itemId, list] of movementsByItem(s)) {
      const item = s.items[itemId];
      if (!item) continue;
      const lots: { at: number; qty: number }[] = [];
      for (const m of list) {
        if (m.type === "TRANSFER_IN" || m.type === "TRANSFER_OUT") continue;
        const t = new Date(m.at).getTime();
        if (t > now.getTime()) continue;
        if (m.qty > 0) lots.push({ at: t, qty: m.qty });
        else {
          let need = -m.qty;
          while (need > 0 && lots.length) {
            const lot = lots[0]!;
            const take = Math.min(lot.qty, need);
            lot.qty -= take;
            need -= take;
            if (lot.qty === 0) lots.shift();
          }
        }
      }
      for (const lot of lots) {
        const age = (now.getTime() - lot.at) / DAY;
        const i = age <= 30 ? 0 : age <= 60 ? 1 : age <= 90 ? 2 : 3;
        buckets[i]! += lot.qty * item.costPrice;
      }
    }
    return AGE_BUCKETS.map((bucket, i) => ({ bucket, value: round2(buckets[i]!) }));
  });
}

/* ------------------------------------------------------------------ */
/* Value change (waterfall) and turnover (§7.4)                        */
/* ------------------------------------------------------------------ */

export interface ValueChange {
  open: number;
  received: number;
  soldAtCost: number;
  adjustments: number;
  close: number;
}

/** opening + received − sold at cost − adjustments (losses positive) = close. Transfers net to zero. */
export function valueChange(s: InventoryState, from: Date, to: Date): ValueChange {
  let received = 0;
  let sold = 0;
  let adj = 0;
  for (const m of s.movements) {
    if (!inRange(m.at, from, to)) continue;
    const cost = s.items[m.itemId]?.costPrice ?? 0;
    if (m.type === "PURCHASE_IN") received += m.qty * cost;
    else if (m.type === "SALE_OUT" || m.type === "SALE_REVERSAL") sold -= m.qty * cost;
    else if (m.type === "ADJUSTMENT") adj -= m.qty * cost;
  }
  return {
    open: stockValueAt(s, from),
    received: round2(received),
    soldAtCost: round2(sold),
    adjustments: round2(adj),
    close: stockValueAt(s, to),
  };
}

/** Cost of goods sold over [from, to), optionally for one category. */
export function cogs(s: InventoryState, from: Date, to: Date, category?: Category): number {
  let v = 0;
  for (const m of s.movements) {
    if (m.type !== "SALE_OUT" && m.type !== "SALE_REVERSAL") continue;
    if (!inRange(m.at, from, to)) continue;
    const item = s.items[m.itemId];
    if (!item || (category && item.category !== category)) continue;
    v -= m.qty * item.costPrice;
  }
  return v;
}

/** Average of daily closing stock values over [from, to). */
export function averageStockValue(s: InventoryState, from: Date, to: Date, category?: Category): number {
  const days = Math.max(1, Math.round((to.getTime() - from.getTime()) / DAY));
  // Walk movements once, sampling the value at each day boundary.
  const sorted = s.movements;
  const qty = new Map<ID, number>();
  let i = 0;
  let total = 0;
  const value = () => {
    let v = 0;
    for (const [itemId, q] of qty) {
      const item = s.items[itemId];
      if (!item || (category && item.category !== category)) continue;
      v += q * item.costPrice;
    }
    return v;
  };
  for (let d = 1; d <= days; d++) {
    const t = from.getTime() + d * DAY;
    while (i < sorted.length && new Date(sorted[i]!.at).getTime() < t) {
      const m = sorted[i]!;
      qty.set(m.itemId, (qty.get(m.itemId) ?? 0) + m.qty);
      i++;
    }
    total += value();
  }
  return total / days;
}

export interface Turnover {
  overall: number;
  daysOfInventory: number;
  byCategory: { category: Category; turnover: number; days: number }[];
}

/** Annualised COGS ÷ average stock value at cost, over the last `days` days. */
export function turnover(s: InventoryState, now: Date, days = 90): Turnover {
  return cached(s.movements, `turnover|${days}|${Math.floor(now.getTime() / DAY)}`, () => {
    const from = new Date(now.getTime() - days * DAY);
    const calc = (category?: Category) => {
      const avg = averageStockValue(s, from, now, category);
      return avg > 0 ? (cogs(s, from, now, category) * (365 / days)) / avg : 0;
    };
    const overall = calc();
    return {
      overall,
      daysOfInventory: overall > 0 ? 365 / overall : 0,
      byCategory: CATEGORIES.map((category) => {
        const t = calc(category);
        return { category, turnover: t, days: t > 0 ? 365 / t : 0 };
      }),
    };
  });
}

/* ------------------------------------------------------------------ */
/* Value splits                                                        */
/* ------------------------------------------------------------------ */

export function valueByCategory(s: InventoryState, godown: ID | "all" = "all") {
  const totals = new Map<Category, number>();
  for (const item of Object.values(s.items)) {
    const q = godown === "all" ? totalQty(s, item.id) : (s.stock[item.id]?.[godown] ?? 0);
    totals.set(item.category, (totals.get(item.category) ?? 0) + q * item.costPrice);
  }
  return CATEGORIES.map((category) => ({ category, value: round2(totals.get(category) ?? 0) }));
}

export function valueByGodown(s: InventoryState) {
  return Object.values(s.godowns).map((g) => {
    let value = 0;
    let units = 0;
    let items = 0;
    for (const item of Object.values(s.items)) {
      const q = s.stock[item.id]?.[g.id] ?? 0;
      value += q * item.costPrice;
      units += q;
      if (q > 0) items++;
    }
    return { godown: g, value: round2(value), units, items, spaceUsed: g.capacityUnits ? units / g.capacityUnits : 0 };
  });
}

/* ------------------------------------------------------------------ */
/* Godown movement (§7.4)                                              */
/* ------------------------------------------------------------------ */

export function godownInOut(s: InventoryState, godownId: ID, from: Date, to: Date) {
  let inUnits = 0;
  let outUnits = 0;
  const pos = new Set<string>();
  const sos = new Set<string>();
  const trIn = new Set<string>();
  const trOut = new Set<string>();
  for (const m of s.movements) {
    if (m.godownId !== godownId || !inRange(m.at, from, to)) continue;
    if (m.qty > 0) inUnits += m.qty;
    else outUnits -= m.qty;
    if (m.type === "PURCHASE_IN") pos.add(m.refId);
    if (m.type === "SALE_OUT") sos.add(m.refId);
    if (m.type === "TRANSFER_IN") trIn.add(m.refId);
    if (m.type === "TRANSFER_OUT") trOut.add(m.refId);
  }
  return { inUnits, outUnits, pos: pos.size, invoices: sos.size, transfersIn: trIn.size, transfersOut: trOut.size };
}

export function transferFlow(s: InventoryState, from: Date, to: Date) {
  const flows = new Map<string, { fromId: ID; toId: ID; units: number; value: number; count: number }>();
  for (const t of Object.values(s.transfers)) {
    if (!inRange(t.at, from, to)) continue;
    const key = `${t.fromGodownId}>${t.toGodownId}`;
    const f = flows.get(key) ?? { fromId: t.fromGodownId, toId: t.toGodownId, units: 0, value: 0, count: 0 };
    f.units += t.qty;
    f.value += t.qty * (s.items[t.itemId]?.costPrice ?? 0);
    f.count += 1;
    flows.set(key, f);
  }
  return [...flows.values()];
}

/** Items whose qty in the godown is under half the item's reorder point. */
export function belowHalfMin(s: InventoryState, godownId: ID) {
  return Object.values(s.items)
    .filter((i) => (s.stock[i.id]?.[godownId] ?? 0) < i.minLevel / 2)
    .map((i) => ({ item: i, qty: s.stock[i.id]?.[godownId] ?? 0 }));
}

/* ------------------------------------------------------------------ */
/* Suppliers (§7.5)                                                    */
/* ------------------------------------------------------------------ */

export type SupplierRating = "Reliable" | "Watch" | "At risk";

export interface SupplierScore {
  supplierId: ID;
  pos: number;
  onTime: number;
  onTimePct: number;
  avgLead: number;
  promisedLead: number;
  spend: number;
  rating: SupplierRating;
}

export function leadDays(po: PurchaseOrder): number | null {
  if (!po.receivedAt) return null;
  return (new Date(po.receivedAt).getTime() - new Date(po.orderDate).getTime()) / DAY;
}

/** Received on or before the expected date (calendar day, IST). */
export function wasOnTime(po: PurchaseOrder): boolean {
  return !!po.receivedAt && calendarDaysBetween(po.expectedDate, po.receivedAt) <= 0;
}

export function ratingFor(pct: number): SupplierRating {
  return pct >= 0.9 ? "Reliable" : pct >= 0.7 ? "Watch" : "At risk";
}

export function supplierScores(s: InventoryState, now: Date, days = 90): SupplierScore[] {
  return cached(s.purchases, `suppliers|${days}|${Math.floor(now.getTime() / DAY)}`, () => {
    const from = new Date(now.getTime() - days * DAY);
    return Object.values(s.suppliers).map((sup) => {
      const received = Object.values(s.purchases).filter(
        (po) => po.supplierId === sup.id && po.status === "received" && po.receivedAt && inRange(po.receivedAt, from, now),
      );
      const onTime = received.filter(wasOnTime).length;
      const pct = received.length ? onTime / received.length : 0;
      const avgLead = received.length ? received.reduce((a, po) => a + (leadDays(po) ?? 0), 0) / received.length : 0;
      return {
        supplierId: sup.id,
        pos: received.length,
        onTime,
        onTimePct: pct,
        avgLead,
        promisedLead: sup.leadTimeDays,
        spend: round2(received.reduce((a, po) => a + grandTotal(po.lines), 0)),
        rating: ratingFor(pct),
      };
    });
  });
}

export function supplierTotals(s: InventoryState, now: Date) {
  const rows = supplierScores(s, now);
  const pos = rows.reduce((a, r) => a + r.pos, 0);
  const onTime = rows.reduce((a, r) => a + r.onTime, 0);
  const lead = rows.reduce((a, r) => a + r.avgLead * r.pos, 0);
  const promised = rows.reduce((a, r) => a + r.promisedLead * r.pos, 0);
  return {
    pos,
    onTime,
    onTimePct: pos ? onTime / pos : 0,
    avgLead: pos ? lead / pos : 0,
    promisedLead: pos ? promised / pos : 0,
    spend: round2(rows.reduce((a, r) => a + r.spend, 0)),
  };
}

/* ------------------------------------------------------------------ */
/* Receivables (§7.5)                                                  */
/* ------------------------------------------------------------------ */

export const RECEIVABLE_BUCKETS = ["Not yet due", "1–15 days late", "16–30 days late", "30+ days late"] as const;

export function receivablesByAge(s: InventoryState, now: Date, godown: ID | "all" = "all") {
  const totals = [0, 0, 0, 0];
  let count = 0;
  for (const so of Object.values(s.sales)) {
    if (so.status !== "invoiced" || !so.dueDate || (godown !== "all" && so.godownId !== godown)) continue;
    count++;
    const late = calendarDaysBetween(so.dueDate, now);
    const i = late <= 0 ? 0 : late <= 15 ? 1 : late <= 30 ? 2 : 3;
    totals[i]! += grandTotal(so.lines);
  }
  const total = totals.reduce((a, b) => a + b, 0);
  return {
    total: round2(total),
    count,
    overdue: round2(totals[1]! + totals[2]! + totals[3]!),
    buckets: RECEIVABLE_BUCKETS.map((bucket, i) => ({ bucket, value: round2(totals[i]!) })),
  };
}

/** Mean (paidAt − invoicedAt) in days for invoices paid in [from, to). */
export function avgDaysToPay(s: InventoryState, from: Date, to: Date): number | null {
  const paid = Object.values(s.sales).filter((so) => so.paidAt && so.invoicedAt && inRange(so.paidAt, from, to));
  if (!paid.length) return null;
  return paid.reduce((a, so) => a + (new Date(so.paidAt!).getTime() - new Date(so.invoicedAt!).getTime()) / DAY, 0) / paid.length;
}

/* ------------------------------------------------------------------ */
/* Sales patterns (§7.5)                                               */
/* ------------------------------------------------------------------ */

/** Net sales per day for the last `weeks` complete Mon–Sun weeks: rows = weeks, cols = Mon..Sun. */
export function salesByWeekday(s: InventoryState, now: Date, weeks = 6) {
  const thisWeek = startOfWeekIST(now);
  const first = addDays(thisWeek, -7 * weeks);
  const grid = Array.from({ length: weeks }, (_, w) => ({ start: addDays(first, 7 * w), days: [0, 0, 0, 0, 0, 0, 0], total: 0 }));
  for (const so of invoicesIn(s, first, thisWeek)) {
    const d = Math.floor((startOfDayIST(so.invoicedAt!).getTime() - first.getTime()) / DAY);
    const row = grid[Math.floor(d / 7)];
    if (!row) continue;
    const net = subtotal(so.lines);
    row.days[d % 7]! += net;
    row.total += net;
  }
  return grid;
}

export function marginByCategory(s: InventoryState, from: Date, to: Date) {
  const agg = new Map<Category, { net: number; margin: number }>();
  for (const so of invoicesIn(s, from, to)) {
    for (const l of so.lines) {
      const item = s.items[l.itemId];
      if (!item) continue;
      const a = agg.get(item.category) ?? { net: 0, margin: 0 };
      a.net += l.qty * l.unitPrice;
      a.margin += (l.unitPrice - item.costPrice) * l.qty;
      agg.set(item.category, a);
    }
  }
  return CATEGORIES.map((category) => {
    const a = agg.get(category) ?? { net: 0, margin: 0 };
    return { category, net: round2(a.net), margin: round2(a.margin), pct: a.net > 0 ? a.margin / a.net : 0 };
  });
}

/* ------------------------------------------------------------------ */
/* Weekly series                                                       */
/* ------------------------------------------------------------------ */

export interface WeekPoint {
  start: Date;
  sales: number;
  purchases: number;
}

/** Last N complete weeks: sales net of GST (by invoice date), purchases received at cost. */
export function weeklySeries(s: InventoryState, now: Date, weeks = 8): WeekPoint[] {
  const end = startOfWeekIST(now);
  const first = addDays(end, -7 * weeks);
  const out: WeekPoint[] = Array.from({ length: weeks }, (_, i) => ({ start: addDays(first, 7 * i), sales: 0, purchases: 0 }));
  for (const so of invoicesIn(s, first, end)) {
    const i = Math.floor((new Date(so.invoicedAt!).getTime() - first.getTime()) / (7 * DAY));
    if (out[i]) out[i].sales += subtotal(so.lines);
  }
  for (const m of s.movements) {
    if (m.type !== "PURCHASE_IN" || !inRange(m.at, first, end)) continue;
    const i = Math.floor((new Date(m.at).getTime() - first.getTime()) / (7 * DAY));
    if (out[i]) out[i].purchases += m.qty * (s.items[m.itemId]?.costPrice ?? 0);
  }
  return out.map((w) => ({ ...w, sales: round2(w.sales), purchases: round2(w.purchases) }));
}

/** Units sold per complete week for one item. */
export function weeklyUnits(s: InventoryState, itemId: ID, now: Date, weeks = 8) {
  const end = startOfWeekIST(now);
  const first = addDays(end, -7 * weeks);
  return Array.from({ length: weeks }, (_, i) => {
    const start = addDays(first, 7 * i);
    return { start, units: unitsSold(s, itemId, start, addDays(start, 7)) };
  });
}

/** Daily total-stock series for one item over the last `days` days (value at end of each day). */
export function stockSeries(s: InventoryState, itemId: ID, now: Date, days = 60) {
  const list = movementsByItem(s).get(itemId) ?? [];
  const startDay = addDays(startOfDayIST(now), -(days - 1));
  const points: { day: Date; qty: number }[] = [];
  const events: { day: Date; qty: number; refId: string; type: string }[] = [];
  let qty = 0;
  let i = 0;
  for (let d = 0; d < days; d++) {
    const dayStart = addDays(startDay, d);
    const dayEnd = d === days - 1 ? new Date(now.getTime() + 1) : addDays(dayStart, 1);
    while (i < list.length && new Date(list[i]!.at).getTime() < dayEnd.getTime()) {
      const m = list[i]!;
      qty += m.qty;
      if (m.type === "PURCHASE_IN" && new Date(m.at).getTime() >= startDay.getTime()) {
        events.push({ day: dayStart, qty: m.qty, refId: m.refId, type: m.type });
      }
      i++;
    }
    points.push({ day: dayStart, qty });
  }
  return { points, events };
}

/* ------------------------------------------------------------------ */
/* Sparklines (8 weeks)                                                */
/* ------------------------------------------------------------------ */

export function kpiSparklines(s: InventoryState, now: Date) {
  return cached(s.movements, `spark|${Math.floor(now.getTime() / DAY)}|${Object.keys(s.sales).length}|${Object.keys(s.purchases).length}`, () => {
    const end = startOfDayIST(now);
    const points = Array.from({ length: 8 }, (_, i) => addDays(end, -7 * (7 - i)));
    const weeks = weeklySeries(s, now, 8);
    const stockValue = points.map((p, i) => (i === 7 ? stockValueAt(s, new Date(now.getTime() + 1)) : stockValueAt(s, p)));
    const pending = points.map((p) =>
      Object.values(s.purchases)
        .filter((po) => new Date(po.orderDate) <= p && (po.status === "pending" ? true : po.receivedAt ? new Date(po.receivedAt) > p : po.cancelledAt ? new Date(po.cancelledAt) > p : false))
        .reduce((a, po) => a + grandTotal(po.lines), 0),
    );
    const lowCount = points.map((p, idx) => {
      const at = idx === 7 ? new Date(now.getTime() + 1) : p;
      const q = stockAt(s, at);
      return Object.values(s.items).filter((it) => (q.get(it.id) ?? 0) <= it.minLevel).length;
    });
    return { stockValue, sales: weeks.map((w) => w.sales), pending, lowCount };
  });
}

/* ------------------------------------------------------------------ */
/* Period helpers                                                      */
/* ------------------------------------------------------------------ */

export type DashboardPeriod = "7d" | "month" | "quarter";

export function periodRange(period: DashboardPeriod, now: Date): { from: Date; to: Date; label: string } {
  if (period === "7d") return { from: addDays(startOfDayIST(now), -6), to: now, label: "last 7 days" };
  if (period === "quarter") {
    const p = istParts(now);
    const q = Math.floor(p.month / 3) * 3;
    return { from: istMidnight(p.year, q, 1), to: now, label: "this quarter" };
  }
  return { from: startOfMonthIST(now), to: now, label: "this month" };
}

/** Same-length period immediately comparable (same days last month / previous 7 days / previous quarter). */
export function previousPeriod(period: DashboardPeriod, now: Date): { from: Date; to: Date } {
  const { from, to } = periodRange(period, now);
  if (period === "month") {
    const p = istParts(now);
    const pf = istMidnight(p.year, p.month - 1, 1);
    return { from: pf, to: new Date(pf.getTime() + (to.getTime() - from.getTime())) };
  }
  if (period === "quarter") {
    const p = istParts(now);
    const q = Math.floor(p.month / 3) * 3;
    const pf = istMidnight(p.year, q - 3, 1);
    return { from: pf, to: new Date(pf.getTime() + (to.getTime() - from.getTime())) };
  }
  const len = to.getTime() - from.getTime();
  return { from: new Date(from.getTime() - len), to: from };
}

export { startOfMonthIST };
