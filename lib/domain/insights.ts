/**
 * Business.md §9 — the Dashboard briefing (up to 3 plain-language alerts, in priority order)
 * and the short computed notes shown under charts. Everything is derived from analytics/selectors;
 * nothing is written by hand.
 */
import { formatINR0, formatNumber } from "../format";
import * as A from "./analytics";
import { calendarDaysBetween } from "./dates";
import { grandTotal } from "./money";
import { isLate, isOverdue } from "./selectors";
import { totalQty } from "./stock";
import type { InventoryState } from "./types";

export type BriefingTone = "danger" | "warning" | "info";
export type BriefingIcon = "out" | "late" | "money" | "risk" | "overstock" | "supplier";

export interface BriefingItem {
  key: string;
  priority: number;
  tone: BriefingTone;
  icon: BriefingIcon;
  title: string;
  text: string;
  href: string;
}

const listNames = (names: string[]) =>
  names.length <= 1 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;

export function briefing(s: InventoryState, now: Date, limit = 3): BriefingItem[] {
  const out: BriefingItem[] = [];
  const abc = A.abcAnalysis(s, now);
  const items = Object.values(s.items);
  const scores = A.supplierScores(s, now);

  // 1 · an A-class item is out of stock
  for (const r of abc) {
    if (r.cls !== "A" || totalQty(s, r.item.id) > 0) continue;
    const pending = A.coverInfo(s, r.item.id, now).pendingPO;
    out.push({
      key: `out-${r.item.id}`,
      priority: 1,
      tone: "danger",
      icon: "out",
      title: "A best-seller is out of stock",
      text: `${r.item.name} makes ${Math.round(r.share * 100)}% of sales and has none left. ${pending ? `${pending.id} is on the way.` : "Nothing is on order."}`,
      href: `/stock/${r.item.id}`,
    });
  }

  // 2 · a pending PO is late and an item on it is Low
  for (const po of Object.values(s.purchases).filter((p) => isLate(p, now)).sort((a, b) => a.expectedDate.localeCompare(b.expectedDate))) {
    const lowLines = po.lines.filter((l) => {
      const h = A.health(s, l.itemId, now);
      return h === "low" || h === "out";
    });
    if (!lowLines.length) continue;
    const days = calendarDaysBetween(po.expectedDate, now);
    const sup = s.suppliers[po.supplierId];
    const score = scores.find((x) => x.supplierId === po.supplierId);
    const waiting = lowLines.map((l) => `${formatNumber(l.qty)} ${shortPlural(s.items[l.itemId]?.name ?? "items", l.qty)}`);
    out.push({
      key: `late-${po.id}`,
      priority: 2,
      tone: "warning",
      icon: "late",
      title: `${po.id} is ${days} ${days === 1 ? "day" : "days"} late`,
      text: `${sup?.name ?? "The supplier"} is on time for only ${Math.round((score?.onTimePct ?? 0) * 100)}% of orders. ${listNames(waiting)} ${lowLines.length === 1 && lowLines[0]!.qty === 1 ? "is" : "are"} waiting on it.`,
      href: `/purchases/${po.id}`,
    });
  }

  // 3 · overdue receivables
  const overdue = Object.values(s.sales).filter((so) => isOverdue(so, now));
  if (overdue.length) {
    const total = overdue.reduce((a, so) => a + grandTotal(so.lines), 0);
    const names = [...new Set(overdue.map((so) => s.customers[so.customerId]?.name ?? "a customer"))];
    const worst = Math.max(...overdue.map((so) => calendarDaysBetween(so.dueDate!, now)));
    out.push({
      key: "overdue",
      priority: 3,
      tone: "info",
      icon: "money",
      title: `${formatINR0(total)} is overdue`,
      text: `${overdue.length} ${overdue.length === 1 ? "invoice" : "invoices"} from ${listNames(names)}, up to ${worst} ${worst === 1 ? "day" : "days"} late.`,
      href: "/sales?status=overdue",
    });
  }

  // 4 · an item is at risk: cover shorter than the supplier's lead time and nothing on order
  for (const it of items) {
    const info = A.coverInfo(s, it.id, now);
    const lead = s.suppliers[it.preferredSupplierId]?.leadTimeDays ?? 7;
    if (totalQty(s, it.id) === 0 || info.cover === null || info.cover >= lead || info.pendingPO) continue;
    out.push({
      key: `risk-${it.id}`,
      priority: 4,
      tone: "warning",
      icon: "risk",
      title: `${it.name} runs out in ~${Math.max(1, Math.round(info.cover))} days`,
      text: `${s.suppliers[it.preferredSupplierId]?.name ?? "The supplier"} needs ${lead} days and nothing is on order.`,
      href: `/stock/${it.id}`,
    });
  }

  // 5 · overstock value > 10% of stock value
  const over = items.filter((i) => A.health(s, i.id, now) === "overstock");
  const overValue = over.reduce((a, i) => a + totalQty(s, i.id) * i.costPrice, 0);
  const stockValue = items.reduce((a, i) => a + totalQty(s, i.id) * i.costPrice, 0);
  if (over.length && overValue > stockValue * 0.1) {
    out.push({
      key: "overstock",
      priority: 5,
      tone: "info",
      icon: "overstock",
      title: `${over.length} overstocked items hold ${formatINR0(overValue)}`,
      text: "Pausing their reorders frees cash for the items running short.",
      href: "/stock?health=overstock",
    });
  }

  // 6 · a supplier on time for under 70% of orders
  for (const sc of [...scores].sort((a, b) => a.onTimePct - b.onTimePct)) {
    if (!sc.pos || sc.onTimePct >= 0.7) continue;
    const sup = s.suppliers[sc.supplierId]!;
    const extra = Math.max(1, Math.round(sc.avgLead - sc.promisedLead));
    out.push({
      key: `supplier-${sup.id}`,
      priority: 6,
      tone: "warning",
      icon: "supplier",
      title: `${sup.name} is on time for ${Math.round(sc.onTimePct * 100)}% of orders`,
      text: `Deliveries take ${sc.avgLead.toFixed(1)} days against ${sc.promisedLead} promised. Order about ${extra} ${extra === 1 ? "day" : "days"} earlier.`,
      href: `/suppliers/${sup.id}`,
    });
  }

  return out.sort((a, b) => a.priority - b.priority).slice(0, limit);
}

/** "Glass Jar 1L" × 48 → "Glass Jars"; keeps names readable in a sentence. */
function shortPlural(name: string, qty: number): string {
  const base = name.replace(/\s+\d[\w.()-]*$/u, "").replace(/\s+\(\d+\)$/u, "");
  if (qty === 1) return base;
  return /s$/i.test(base) ? base : `${base}s`;
}

/* ------------------------------------------------------------------ */
/* Chart notes (one per chart, at most two sentences)                  */
/* ------------------------------------------------------------------ */

const WEEKDAYS = ["Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays", "Sundays"];

export function weekdayNote(grid: ReturnType<typeof A.salesByWeekday>) {
  const sums = [0, 0, 0, 0, 0, 0, 0];
  for (const w of grid) w.days.forEach((v, i) => (sums[i]! += v));
  const avg = sums.map((v) => v / Math.max(1, grid.length));
  const best = avg.indexOf(Math.max(...avg));
  const worst = avg.indexOf(Math.min(...avg));
  return {
    best: WEEKDAYS[best]!,
    bestAvg: avg[best]!,
    worst: WEEKDAYS[worst]!,
    worstAvg: avg[worst]!,
  };
}

export function marginNote(rows: ReturnType<typeof A.marginByCategory>) {
  const live = rows.filter((r) => r.net > 0);
  const low = [...live].sort((a, b) => a.pct - b.pct)[0];
  const high = [...live].sort((a, b) => b.pct - a.pct)[0];
  return { low, high };
}

export function abcNote(s: InventoryState, now: Date) {
  const rows = A.abcAnalysis(s, now);
  const a = rows.filter((r) => r.cls === "A");
  const outA = a.filter((r) => totalQty(s, r.item.id) === 0).map((r) => r.item);
  return { aCount: a.length, total: rows.length, aShare: a.reduce((x, r) => x + r.share, 0), outA };
}

export function supplierNote(s: InventoryState, now: Date) {
  const scores = A.supplierScores(s, now).filter((x) => x.pos > 0);
  const worst = [...scores].sort((a, b) => a.onTimePct - b.onTimePct)[0];
  if (!worst) return null;
  return {
    supplier: s.suppliers[worst.supplierId]!,
    onTimePct: worst.onTimePct,
    extraDays: Math.max(1, Math.round(worst.avgLead - worst.promisedLead)),
    avgLead: worst.avgLead,
    promised: worst.promisedLead,
  };
}
