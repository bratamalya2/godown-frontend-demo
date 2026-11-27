import { describe, expect, it } from "vitest";
import { applyMovement, onOrderQty, statusFor, suggestedReorderQty, totalQty } from "../stock";
import { cancelPurchase, createPurchase, receivePurchase } from "../purchases";
import { cancelSale, createSale, invoiceSale, markPaid, stockShortfalls } from "../sales";
import { adjustStock, transferStock } from "../transfers";
import { createItem } from "../items";
import { gst, grandTotal, round2, subtotal } from "../money";
import { mergeLines } from "../lines";
import type { InventoryState } from "../types";

const NOW = new Date("2026-11-23T09:30:00+05:30");

function base(): InventoryState {
  return {
    items: {
      a: { id: "a", sku: "A-1", name: "Tawa", category: "Cookware", unit: "pcs", costPrice: 100, sellPrice: 150, minLevel: 10, preferredSupplierId: "s1" },
      b: { id: "b", sku: "B-1", name: "Jar", category: "Storage", unit: "pcs", costPrice: 20, sellPrice: 30, minLevel: 5, preferredSupplierId: "s1" },
    },
    godowns: {
      g1: { id: "g1", code: "G1", name: "Bhiwandi", city: "Bhiwandi", label: "Main godown", kind: "Main", region: "Thane district", capacityUnits: 1400, inCharge: "Imran Shaikh" },
      g2: { id: "g2", code: "G2", name: "Andheri", city: "Mumbai", label: "City godown", kind: "City", region: "Mumbai", capacityUnits: 500, inCharge: "Sunil Patil" },
    },
    customers: { c1: { id: "c1", name: "Sharma Home Store", contact: "", phone: "", city: "Thane", gstin: "", creditDays: 15 } },
    suppliers: { s1: { id: "s1", name: "Shree Metal Works", contact: "", phone: "", city: "Rajkot", gstin: "", leadTimeDays: 8 } },
    stock: { a: { g1: 12, g2: 0 }, b: { g1: 6, g2: 2 } },
    movements: [],
    purchases: {},
    sales: {},
    transfers: {},
    activity: [],
    counters: { po: 100, so: 200, tr: 0, mv: 0, act: 0, item: 2, adj: 0 },
  };
}

function ok<T extends { ok: boolean }>(r: T): Extract<T, { ok: true }> {
  if (!r.ok) throw new Error(`Expected ok, got ${JSON.stringify(r)}`);
  return r as Extract<T, { ok: true }>;
}

describe("applyMovement", () => {
  it("never lets stock go negative", () => {
    const s = base();
    const r = applyMovement(s, { itemId: "a", godownId: "g1", qty: -13, type: "ADJUSTMENT", ref: { type: "ADJ", id: "x" }, at: NOW.toISOString() });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.code).toBe("NEGATIVE_STOCK");
    expect(s.stock.a!.g1).toBe(12);
  });

  it("records balanceAfter and appends a movement", () => {
    const r = ok(applyMovement(base(), { itemId: "a", godownId: "g1", qty: -2, type: "SALE_OUT", ref: { type: "SO", id: "SO-1" }, at: NOW.toISOString() }));
    expect(r.state.stock.a!.g1).toBe(10);
    expect(r.state.movements.at(-1)).toMatchObject({ qty: -2, balanceAfter: 10, refId: "SO-1" });
  });

  it("logs 'reached its reorder point' only on the In → Low transition", () => {
    const m = (s: InventoryState, qty: number) =>
      ok(applyMovement(s, { itemId: "a", godownId: "g1", qty, type: "SALE_OUT", ref: { type: "SO", id: "x" }, at: NOW.toISOString() })).state;
    let s = m(base(), -1); // 12 → 11, still in
    expect(s.activity.filter((a) => a.kind === "item_low")).toHaveLength(0);
    s = m(s, -1); // 11 → 10 (= min) → low
    expect(s.activity.filter((a) => a.kind === "item_low")).toHaveLength(1);
    expect(s.activity.at(-1)!.message).toContain("reached its reorder point");
    s = m(s, -3); // still low
    expect(s.activity.filter((a) => a.kind === "item_low")).toHaveLength(1);
  });
});

describe("status & reorder", () => {
  it("applies the thresholds", () => {
    expect(statusFor(0, 10)).toBe("out");
    expect(statusFor(10, 10)).toBe("low");
    expect(statusFor(1, 10)).toBe("low");
    expect(statusFor(11, 10)).toBe("in");
  });

  it("suggests max(min×2 − total − onOrder, min)", () => {
    const s = base();
    expect(suggestedReorderQty(s, "a")).toBe(10); // 20 − 12 − 0 = 8 → min 10
    s.stock.a = { g1: 0, g2: 0 };
    expect(suggestedReorderQty(s, "a")).toBe(20);
  });
});

describe("purchases", () => {
  it("receive adds exact quantities to the PO's godown", () => {
    let s = ok(createPurchase(base(), { supplierId: "s1", godownId: "g2", lines: [{ itemId: "a", qty: 40, unitCost: 100 }, { itemId: "b", qty: 7, unitCost: 20 }] }, NOW)).state;
    expect(onOrderQty(s, "a")).toBe(40);
    s = ok(receivePurchase(s, "PO-101", NOW)).state;
    expect(s.stock.a!.g2).toBe(40);
    expect(s.stock.b!.g2).toBe(9);
    expect(s.purchases["PO-101"]!.status).toBe("received");
    expect(onOrderQty(s, "a")).toBe(0);
    expect(receivePurchase(s, "PO-101", NOW).ok).toBe(false);
  });

  it("expected date defaults to today + lead time", () => {
    const s = ok(createPurchase(base(), { supplierId: "s1", godownId: "g1", lines: [{ itemId: "a", qty: 1, unitCost: 1 }] }, NOW)).state;
    expect(new Date(s.purchases["PO-101"]!.expectedDate).getTime() - NOW.getTime()).toBe(8 * 864e5);
  });

  it("cancel has no stock effect and only works when pending", () => {
    let s = ok(createPurchase(base(), { supplierId: "s1", godownId: "g1", lines: [{ itemId: "a", qty: 5, unitCost: 1 }] }, NOW)).state;
    s = ok(cancelPurchase(s, "PO-101", NOW)).state;
    expect(s.stock.a!.g1).toBe(12);
    expect(receivePurchase(s, "PO-101", NOW).ok).toBe(false);
  });

  it("requires at least one line with qty ≥ 1", () => {
    const r = createPurchase(base(), { supplierId: "s1", godownId: "g1", lines: [] }, NOW);
    expect(!r.ok && r.error.code).toBe("NO_LINES");
    const r2 = createPurchase(base(), { supplierId: "s1", godownId: "g1", lines: [{ itemId: "a", qty: 0, unitCost: 1 }] }, NOW);
    expect(!r2.ok && r2.error.code).toBe("BAD_QTY");
  });
});

describe("sales", () => {
  it("drafts do not touch stock", () => {
    const s = ok(createSale(base(), { customerId: "c1", godownId: "g1", lines: [{ itemId: "a", qty: 5, unitPrice: 150 }] }, NOW)).state;
    expect(s.stock.a!.g1).toBe(12);
    expect(s.sales["SO-201"]!.status).toBe("draft");
  });

  it("invoice is blocked over stock, with the S1 message", () => {
    const s = ok(createSale(base(), { customerId: "c1", godownId: "g1", lines: [{ itemId: "a", qty: 13, unitPrice: 150 }] }, NOW)).state;
    const r = invoiceSale(s, "SO-201", NOW);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error.code).toBe("INSUFFICIENT_STOCK");
      expect(r.error.message).toBe("Only 12 left in Bhiwandi. Reduce the quantity or transfer stock.");
    }
  });

  it("sums duplicate lines for the stock check (and merges them)", () => {
    const lines = [{ itemId: "a", qty: 7, unitPrice: 150 }, { itemId: "a", qty: 6, unitPrice: 150 }];
    expect(stockShortfalls(base(), "g1", lines)).toEqual([{ itemId: "a", requested: 13, available: 12 }]);
    expect(mergeLines(lines).lines).toEqual([{ itemId: "a", qty: 13, unitPrice: 150 }]);
    const r = createSale(base(), { customerId: "c1", godownId: "g1", lines }, NOW, { invoice: true });
    expect(r.ok).toBe(false);
  });

  it("is all-or-nothing across lines", () => {
    const s = ok(createSale(base(), { customerId: "c1", godownId: "g1", lines: [{ itemId: "a", qty: 2, unitPrice: 150 }, { itemId: "b", qty: 99, unitPrice: 30 }] }, NOW)).state;
    const r = invoiceSale(s, "SO-201", NOW);
    expect(r.ok).toBe(false);
    expect(s.stock.a!.g1).toBe(12);
    expect(s.movements).toHaveLength(0);
  });

  it("invoice reduces stock and sets the due date from credit days", () => {
    const s = ok(createSale(base(), { customerId: "c1", godownId: "g1", lines: [{ itemId: "a", qty: 2, unitPrice: 150 }] }, NOW, { invoice: true })).state;
    const so = s.sales["SO-201"]!;
    expect(so.status).toBe("invoiced");
    expect(s.stock.a!.g1).toBe(10);
    expect(new Date(so.dueDate!).getTime() - new Date(so.invoicedAt!).getTime()).toBe(15 * 864e5);
  });

  it("cancelling an invoiced order returns stock; paid cannot be cancelled", () => {
    let s = ok(createSale(base(), { customerId: "c1", godownId: "g1", lines: [{ itemId: "a", qty: 2, unitPrice: 150 }] }, NOW, { invoice: true })).state;
    const cancelled = ok(cancelSale(s, "SO-201", NOW)).state;
    expect(cancelled.stock.a!.g1).toBe(12);
    expect(cancelled.movements.at(-1)!.type).toBe("SALE_REVERSAL");
    s = ok(markPaid(s, "SO-201", NOW)).state;
    const r = cancelSale(s, "SO-201", NOW);
    expect(!r.ok && r.error.code).toBe("INVALID_STATUS");
  });
});

describe("transfers & adjustments", () => {
  it("transfer is two-sided", () => {
    const s = ok(transferStock(base(), { itemId: "a", fromGodownId: "g1", toGodownId: "g2", qty: 4 }, NOW)).state;
    expect(s.stock.a).toEqual({ g1: 8, g2: 4 });
    expect(totalQty(s, "a")).toBe(12);
    expect(s.movements.map((m) => m.type)).toEqual(["TRANSFER_OUT", "TRANSFER_IN"]);
    expect(s.transfers["TR-0001"]).toBeDefined();
  });

  it("does not log 'goes low' (the item total is unchanged)", () => {
    const s = ok(transferStock(base(), { itemId: "a", fromGodownId: "g1", toGodownId: "g2", qty: 10 }, NOW)).state;
    expect(s.activity.filter((a) => a.kind === "item_low")).toHaveLength(0);
  });

  it("rejects same godown and over-available qty", () => {
    const same = transferStock(base(), { itemId: "a", fromGodownId: "g1", toGodownId: "g1", qty: 1 }, NOW);
    expect(!same.ok && same.error.message).toBe("Choose a different destination godown.");
    expect(transferStock(base(), { itemId: "a", fromGodownId: "g2", toGodownId: "g1", qty: 1 }, NOW).ok).toBe(false);
  });

  it("adjustment needs a reason and cannot go negative", () => {
    expect(adjustStock(base(), { itemId: "b", godownId: "g2", qty: -1, reason: "" }, NOW).ok).toBe(false);
    expect(adjustStock(base(), { itemId: "b", godownId: "g2", qty: -3, reason: "Damaged" }, NOW).ok).toBe(false);
    const s = ok(adjustStock(base(), { itemId: "b", godownId: "g2", qty: -2, reason: "Damaged", note: "cracked" }, NOW)).state;
    expect(s.stock.b!.g2).toBe(0);
    expect(s.movements.at(-1)!.note).toBe("Damaged · cracked");
  });
});

describe("items", () => {
  it("requires a unique SKU", () => {
    const r = createItem(base(), { sku: "a-1", name: "X", category: "Cookware", unit: "pcs", costPrice: 1, sellPrice: 2, minLevel: 1, preferredSupplierId: "s1" }, NOW);
    expect(!r.ok && r.error.code).toBe("DUPLICATE_SKU");
  });
});

describe("money", () => {
  it("rounds GST to 2 decimals", () => {
    expect(gst(48686)).toBe(8763.48);
    expect(round2(0.1 + 0.2)).toBe(0.3);
    const lines = [{ qty: 30, unitPrice: 595 }, { qty: 10, unitPrice: 2150 }, { qty: 24, unitPrice: 389 }];
    expect(subtotal(lines)).toBe(48686);
    expect(grandTotal(lines)).toBe(57449.48);
  });
});
