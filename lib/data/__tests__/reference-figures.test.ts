/**
 * Business.md §10 — the reference figures every screen must agree with.
 * Each value is computed by the same analytics/selectors the UI uses, from the replayed seed.
 */
import { describe, expect, it } from "vitest";
import { seed } from "../seed";
import { REFERENCE_NOW } from "../../domain/clock";
import * as A from "../../domain/analytics";
import { grandTotal, subtotal } from "../../domain/money";
import { totalQty } from "../../domain/stock";
import { isOverdue } from "../../domain/selectors";

const s = seed();
const now = REFERENCE_NOW;
const NOV_1 = new Date("2026-11-01T00:00:00+05:30");
const items = Object.values(s.items);
const bySku = (sku: string) => items.find((i) => i.sku === sku)!;
const round = (n: number, dp = 0) => Math.round(n * 10 ** dp) / 10 ** dp;

describe("§10.3 stock", () => {
  it("stock value and units", () => {
    expect(items).toHaveLength(24);
    expect(items.reduce((a, i) => a + totalQty(s, i.id) * i.costPrice, 0)).toBe(1842650);
    expect(items.reduce((a, i) => a + totalQty(s, i.id), 0)).toBe(1186);
  });

  it("by godown, with space used", () => {
    const g = Object.fromEntries(A.valueByGodown(s).map((r) => [r.godown.id, r]));
    expect([g.bhw!.value, g.bhw!.units, round(g.bhw!.spaceUsed * 100)]).toEqual([1346200, 868, 62]);
    expect([g.and!.value, g.and!.units, round(g.and!.spaceUsed * 100)]).toEqual([496450, 318, 64]);
  });

  it("by category", () => {
    expect(Object.fromEntries(A.valueByCategory(s).map((c) => [c.category, c.value]))).toEqual({
      Cookware: 621400,
      Appliances: 448900,
      Storage: 326150,
      Tableware: 296300,
      Cleaning: 149900,
    });
  });

  it("by age (FIFO)", () => {
    expect(A.stockAging(s, now).map((b) => b.value)).toEqual([712400, 546300, 308750, 275200]);
  });

  it("health: 14 healthy, 6 overstock (₹2,14,800), 3 low, 1 out", () => {
    const h = items.map((i) => ({ i, h: A.health(s, i.id, now) }));
    const count = (k: string) => h.filter((x) => x.h === k).length;
    expect([count("healthy"), count("overstock"), count("low"), count("out")]).toEqual([14, 6, 3, 1]);
    const over = h.filter((x) => x.h === "overstock").reduce((a, x) => a + totalQty(s, x.i.id) * x.i.costPrice, 0);
    expect(over).toBe(214800);
  });

  it("ABC: 5 / 7 / 12 items with 70% / 20% / 10% of sales", () => {
    const sum = A.abcSummary(s, now);
    expect(sum.map((c) => c.items)).toEqual([5, 7, 12]);
    expect(sum.map((c) => round(c.share * 100))).toEqual([70, 20, 10]);
  });

  it("value change 1–23 Nov reconciles", () => {
    const v = A.valueChange(s, NOV_1, now);
    expect(v).toEqual({ open: 1796200, received: 456631, soldAtCost: 408081, adjustments: 2100, close: 1842650 });
    expect(v.open + v.received - v.soldAtCost - v.adjustments).toBe(v.close);
  });

  it("turnover 3.5× a year, 104 days of inventory", () => {
    const t = A.turnover(s, now);
    expect(round(t.overall, 1)).toBe(3.5);
    expect(round(t.daysOfInventory)).toBe(104);
  });
});

describe("§10.3 sales", () => {
  const inv = A.invoicesIn(s, NOV_1, now);
  const net = inv.reduce((a, so) => a + subtotal(so.lines), 0);
  const total = inv.reduce((a, so) => a + grandTotal(so.lines), 0);
  const cost = inv.reduce((a, so) => a + so.lines.reduce((x, l) => x + l.qty * s.items[l.itemId]!.costPrice, 0), 0);

  it("1–23 Nov: net ₹5,80,441 + GST ₹1,04,479 = ₹6,84,920 · 31 invoices · margin ₹1,72,333 (29.7%)", () => {
    expect(round(net, 2)).toBe(580441);
    expect(round(total - net)).toBe(104479);
    expect(round(total)).toBe(684920);
    expect(inv).toHaveLength(31);
    expect(new Set(inv.map((so) => so.customerId)).size).toBe(9);
    expect(round(net - cost, 2)).toBe(172333);
    expect(round(((net - cost) / net) * 100, 1)).toBe(29.7);
  });

  it("+12.4% on the same days of October", () => {
    const oct = A.invoicesIn(s, new Date("2026-10-01T00:00:00+05:30"), new Date("2026-10-23T09:30:00+05:30"));
    const octTotal = oct.reduce((a, so) => a + grandTotal(so.lines), 0);
    expect(round((total / octTotal - 1) * 100, 1)).toBe(12.4);
  });

  it("margin by category sums to the margin", () => {
    const m = A.marginByCategory(s, NOV_1, now);
    expect(Object.fromEntries(m.map((r) => [r.category, round(r.pct * 100)]))).toEqual({
      Cookware: 31,
      Tableware: 33,
      Appliances: 23,
      Storage: 30,
      Cleaning: 32,
    });
    expect(round(m.reduce((a, r) => a + r.margin, 0), 2)).toBe(172333);
  });

  it("receivables ₹1,98,404: ₹1,32,914 not yet due · ₹65,490 1–15 days late (SO-1074, SO-1071)", () => {
    const r = A.receivablesByAge(s, now);
    expect(round(r.total, 2)).toBe(198404);
    expect(r.buckets.map((b) => round(b.value, 2))).toEqual([132914, 65490, 0, 0]);
    const late = Object.values(s.sales).filter((so) => isOverdue(so, now));
    expect(late.map((so) => so.id).sort()).toEqual(["SO-1071", "SO-1074"]);
  });

  it("pipeline: Draft 2 · ₹28,060 → Awaiting payment 9 · ₹1,98,404 → Paid 24 · ₹5,52,006", () => {
    const all = Object.values(s.sales);
    const drafts = all.filter((so) => so.status === "draft");
    const awaiting = all.filter((so) => so.status === "invoiced");
    const paid = inv.filter((so) => so.status === "paid");
    expect([drafts.length, round(drafts.reduce((a, so) => a + grandTotal(so.lines), 0))]).toEqual([2, 28060]);
    expect([awaiting.length, round(awaiting.reduce((a, so) => a + grandTotal(so.lines), 0))]).toEqual([9, 198404]);
    expect([paid.length, round(paid.reduce((a, so) => a + grandTotal(so.lines), 0))]).toEqual([24, 552006]);
  });

  it("customers pay in 11 days on average", () => {
    expect(round(A.avgDaysToPay(s, NOV_1, now)!)).toBe(11);
  });
});

describe("§10.3 purchases and transfers", () => {
  it("pending POs: PO-2041 · PO-2043 (late) · PO-2044 = ₹2,01,686 · 298 units", () => {
    const pending = Object.values(s.purchases)
      .filter((p) => p.status === "pending")
      .sort((a, b) => a.id.localeCompare(b.id));
    expect(pending.map((p) => [p.id, grandTotal(p.lines)])).toEqual([
      ["PO-2041", 124372],
      ["PO-2043", 26337.6],
      ["PO-2044", 50976],
    ]);
    const ist = (iso: string) => new Date(new Date(iso).getTime() + 5.5 * 3600e3).toISOString().slice(0, 10);
    expect(pending.map((p) => ist(p.expectedDate))).toEqual(["2026-11-24", "2026-11-21", "2026-12-02"]);
    expect(round(pending.reduce((a, p) => a + grandTotal(p.lines), 0))).toBe(201686);
    expect(pending.reduce((a, p) => a + p.lines.reduce((x, l) => x + l.qty, 0), 0)).toBe(298);
    expect(pending.filter((p) => new Date(p.expectedDate) < now).map((p) => p.id)).toEqual(["PO-2043"]);
  });

  it("November transfers: 86 units ₹33,120 (4) out to Andheri · 12 units ₹8,280 (1) back", () => {
    const flow = A.transferFlow(s, NOV_1, now);
    expect(flow).toEqual([
      { fromId: "bhw", toId: "and", units: 86, value: 33120, count: 4 },
      { fromId: "and", toId: "bhw", units: 12, value: 8280, count: 1 },
    ]);
  });
});

describe("§10.2 suppliers (90 days)", () => {
  // Spend is not asserted: the §10.3 aging needs ₹15,67,450 of stock received in the last 90 days
  // (at cost), more than the ₹15,42,950 incl. GST in §10.2. The formula's value is shown instead.
  it("POs, on time and lead times", () => {
    const rows = Object.fromEntries(A.supplierScores(s, now).map((r) => [s.suppliers[r.supplierId]!.name, r]));
    const view = (n: string) => [rows[n]!.pos, round(rows[n]!.onTimePct * 100), round(rows[n]!.avgLead, 1), rows[n]!.promisedLead, rows[n]!.rating];
    expect(view("Apex Polymers")).toEqual([4, 100, 5.8, 6, "Reliable"]);
    expect(view("Shree Metal Works")).toEqual([7, 86, 8.3, 8, "Watch"]);
    expect(view("Kaveri Appliances")).toEqual([4, 75, 12.6, 12, "Watch"]);
    expect(view("Orbit Cleaning Co.")).toEqual([3, 67, 7.7, 7, "At risk"]);
    expect(view("Lakshmi Glassware")).toEqual([5, 40, 5.4, 3, "At risk"]);
    const t = A.supplierTotals(s, now);
    expect([t.pos, round(t.onTimePct * 100), round(t.avgLead, 1), round(t.promisedLead, 1)]).toEqual([23, 74, 7.9, 7.1]);
  });
});

describe("§10.4 deliberate states", () => {
  it("Out: Mixer Grinder, A-class, nothing on order", () => {
    const mixer = bySku("GD-AP-007");
    expect(A.health(s, mixer.id, now)).toBe("out");
    expect(A.abcClasses(s, now)[mixer.id]).toBe("A");
    expect(A.coverInfo(s, mixer.id, now).pendingPO).toBeUndefined();
  });

  it("Low: Tawa covered by PO-2041 tomorrow, Jar waiting on late PO-2043, Dinner Set with nothing on order", () => {
    const low = items.filter((i) => A.health(s, i.id, now) === "low").map((i) => i.name).sort();
    expect(low).toEqual(["Dinner Set 24pc", "Glass Jar 1L", "Non-stick Tawa 28cm"]);
    expect(A.coverInfo(s, bySku("GD-CW-014").id, now).pendingPO?.id).toBe("PO-2041");
    expect(A.coverInfo(s, bySku("GD-ST-011").id, now).pendingPO?.id).toBe("PO-2043");
    expect(A.coverInfo(s, bySku("GD-TW-005").id, now).pendingPO).toBeUndefined();
  });

  it("Overstock: 6 items, Airtight Container Set at 96 days of cover", () => {
    expect(items.filter((i) => A.health(s, i.id, now) === "overstock")).toHaveLength(6);
    expect(round(A.daysOfCover(s, bySku("GD-ST-006").id, now)!)).toBe(96);
  });

  it("documents: 2 draft SOs, 2 overdue invoices, 1 late PO, 1 cancelled PO", () => {
    const sales = Object.values(s.sales);
    const pos = Object.values(s.purchases);
    expect(sales.filter((so) => so.status === "draft")).toHaveLength(2);
    expect(sales.filter((so) => isOverdue(so, now))).toHaveLength(2);
    expect(pos.filter((p) => p.status === "pending" && new Date(p.expectedDate) < now)).toHaveLength(1);
    expect(pos.filter((p) => p.status === "cancelled").map((p) => p.id)).toEqual(["PO-2042"]);
  });
});

describe("Business.md §5 worked example", () => {
  it("Tawa: 57 sold in 56 days → suggested reorder point 12", () => {
    const w = A.reorderWorking(s, bySku("GD-CW-014").id, now);
    expect(w.current).toBe(10);
    expect(w.sold56).toBe(57);
    expect(w.suggested).toBe(12);
    expect(A.weeklyUnits(s, bySku("GD-CW-014").id, now).map((x) => x.units)).toEqual([5, 4, 4, 7, 10, 6, 12, 9]);
  });
});
