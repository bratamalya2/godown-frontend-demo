import { describe, expect, it } from "vitest";
import { buildSeed } from "../seed";
import { REFERENCE_NOW } from "../../domain/clock";
import {
  dashboardKpis,
  isOverdue,
  lowStockAlerts,
  saleTabCounts,
  stockTotals,
} from "../../domain/selectors";
import { grandTotal } from "../../domain/money";
import { suggestedReorderQty } from "../../domain/stock";

const s = buildSeed();
const now = REFERENCE_NOW;

describe("seed", () => {
  it("replays movements exactly to current stock", () => {
    const replay: Record<string, number> = {};
    for (const m of s.movements) {
      const key = `${m.itemId}|${m.godownId}`;
      replay[key] = (replay[key] ?? 0) + m.qty;
      expect(m.balanceAfter).toBe(replay[key]);
      expect(m.balanceAfter).toBeGreaterThanOrEqual(0);
    }
    for (const [itemId, row] of Object.entries(s.stock)) {
      for (const [g, qty] of Object.entries(row)) expect(replay[`${itemId}|${g}`] ?? 0).toBe(qty);
    }
  });

  it("matches the dashboard mockup", () => {
    const totals = stockTotals(s);
    expect(totals.items).toBe(24);
    expect(totals.units).toBe(1186);
    expect(totals.value).toBe(1842650);
    expect(totals.low).toBe(3);
    expect(totals.out).toBe(1);

    const k = dashboardKpis(s, now);
    expect(Math.round(k.salesMtd)).toBe(684920);
    expect(k.salesChangePct!.toFixed(1)).toBe("12.4");
    expect(k.pendingPOs.count).toBe(3);
    expect((k.pendingPOs.value / 1e5).toFixed(2)).toBe("2.02");
    expect(k.pendingPOs.late.map((p) => p.id)).toEqual(["PO-2043"]);
  });

  it("orders low-stock alerts like the mockup", () => {
    const alerts = lowStockAlerts(s);
    expect(alerts.map((a) => a.item.name)).toEqual([
      "Mixer Grinder 750W",
      "Glass Jar 1L",
      "Non-stick Tawa 28cm",
      "Dinner Set 24pc",
    ]);
    expect(alerts[0]!.suggestedQty).toBe(16);
    expect(alerts[3]!.suggestedQty).toBe(12);
    expect(alerts[1]!.pendingPO?.id).toBe("PO-2043");
    expect(alerts[2]!.pendingPO?.id).toBe("PO-2041");
    expect(suggestedReorderQty(s, "i1")).toBe(16);
  });

  it("has the deliberate document states", () => {
    const sales = Object.values(s.sales);
    const c = saleTabCounts(sales, now);
    expect(c.draft).toBe(2);
    expect(c.invoiced).toBe(9);
    expect(c.overdue).toBe(2);
    expect(c.cancelled).toBe(2);
    expect(sales.filter((so) => isOverdue(so, now)).map((so) => so.id).sort()).toEqual(["SO-1071", "SO-1074"]);

    expect(grandTotal(s.sales["SO-1087"]!.lines)).toBe(48380);
    expect(grandTotal(s.sales["SO-1086"]!.lines)).toBe(12980);
    expect(grandTotal(s.sales["SO-1085"]!.lines)).toBe(27612);
    expect(grandTotal(s.sales["SO-1083"]!.lines)).toBe(64310);
    expect(grandTotal(s.sales["SO-1079"]!.lines)).toBe(21240);
    expect(grandTotal(s.sales["SO-1074"]!.lines)).toBe(41890);
    expect(grandTotal(s.sales["SO-1071"]!.lines)).toBe(23600);
    expect(grandTotal(s.sales["SO-1088"]!.lines)).toBe(18644);
    expect(grandTotal(s.purchases["PO-2041"]!.lines)).toBe(124372);
  });

  it("reproduces the Tawa history from the item mockup", () => {
    const tawa = s.movements.filter((m) => m.itemId === "i3").slice(-7).reverse();
    expect(tawa.map((m) => [m.type, m.godownId, m.qty, m.balanceAfter, m.refId])).toEqual([
      ["SALE_OUT", "bhw", -6, 3, "SO-1087"],
      ["SALE_OUT", "and", -3, 1, "SO-1086"],
      ["TRANSFER_IN", "and", 4, 4, "TR-0312"],
      ["TRANSFER_OUT", "bhw", -4, 9, "TR-0312"],
      ["SALE_OUT", "bhw", -12, 13, "SO-1079"],
      ["ADJUSTMENT", "bhw", -1, 25, "ADJ-0003"],
      ["PURCHASE_IN", "bhw", 20, 26, "PO-2036"],
    ]);
    expect(s.movements.filter((m) => m.itemId === "i3")).toHaveLength(14);
    expect(s.activity.some((a) => a.message === "Non-stick Tawa 28cm is low on stock · 10 left, min 10")).toBe(true);
  });

  it("is deterministic", () => {
    expect(JSON.stringify(buildSeed())).toBe(JSON.stringify(s));
  });
});
