/** Architecture.md §8 — analytics specs on small hand-built fixtures. */
import { describe, expect, it } from "vitest";
import * as A from "../analytics";
import { applyMovement } from "../stock";
import type { InventoryState, MovementType, PurchaseOrder, SalesOrder } from "../types";

const DAY = 864e5;
const NOW = new Date("2026-11-23T09:30:00+05:30");
const ago = (d: number) => new Date(NOW.getTime() - d * DAY).toISOString();

function empty(): InventoryState {
  const item = (id: string, name: string, cost: number, min: number, category: "Cookware" | "Storage" = "Cookware") => ({
    id,
    sku: `T-${id}`,
    name,
    category,
    unit: "pcs" as const,
    costPrice: cost,
    sellPrice: cost * 1.5,
    minLevel: min,
    preferredSupplierId: "s1",
  });
  return {
    items: {
      tawa: item("tawa", "Tawa", 620, 10),
      jar: item("jar", "Jar", 140, 5, "Storage"),
      mug: item("mug", "Mug", 100, 2),
      pan: item("pan", "Pan", 300, 2),
    },
    godowns: {
      g1: { id: "g1", code: "G1", name: "Bhiwandi", city: "Bhiwandi", label: "Main", kind: "Main", region: "Thane", capacityUnits: 100, inCharge: "A" },
    },
    customers: { c1: { id: "c1", name: "Customer", contact: "", phone: "", city: "", gstin: "", creditDays: 15 } },
    suppliers: { s1: { id: "s1", name: "Supplier", contact: "", phone: "", city: "", gstin: "", leadTimeDays: 8 } },
    stock: { tawa: { g1: 0 }, jar: { g1: 0 }, mug: { g1: 0 }, pan: { g1: 0 } },
    movements: [],
    purchases: {},
    sales: {},
    transfers: {},
    activity: [],
    counters: { po: 0, so: 0, tr: 0, mv: 0, act: 0, item: 4, adj: 0 },
  };
}

function mv(s: InventoryState, itemId: string, qty: number, type: MovementType, at: string, ref = "X"): InventoryState {
  const r = applyMovement(s, { itemId, godownId: "g1", qty, type, ref: { type: type === "PURCHASE_IN" ? "PO" : type === "OPENING" ? "OPENING" : "SO", id: ref }, at, skipLowCheck: true });
  if (!r.ok) throw new Error(r.error.message);
  return r.state;
}

function sale(id: string, itemId: string, qty: number, unitPrice: number, at: string, extra: Partial<SalesOrder> = {}): SalesOrder {
  return { id, customerId: "c1", godownId: "g1", lines: [{ itemId, qty, unitPrice }], status: "paid", orderDate: at, createdAt: at, invoicedAt: at, ...extra };
}

describe("health", () => {
  it("orders Out → Low → Overstock → Healthy", () => {
    let s = empty();
    s = mv(s, "tawa", 100, "OPENING", ago(80));
    s = mv(s, "jar", 4, "OPENING", ago(80)); // ≤ reorder point 5 → Low
    s = mv(s, "pan", 50, "OPENING", ago(80)); // never sold → Overstock
    s = mv(s, "tawa", -56, "SALE_OUT", ago(10)); // 44 left, 2 a day → 22 days → Healthy
    expect(A.health(s, "mug", NOW)).toBe("out");
    expect(A.health(s, "jar", NOW)).toBe("low");
    expect(A.health(s, "pan", NOW)).toBe("overstock");
    expect(A.health(s, "tawa", NOW)).toBe("healthy");
    expect(A.daysOfCover(s, "tawa", NOW)).toBeCloseTo(22, 5);
    expect(A.daysOfCover(s, "pan", NOW)).toBeNull();
  });

  it("cover over 90 days is Overstock", () => {
    let s = empty();
    s = mv(s, "tawa", 100, "OPENING", ago(80));
    s = mv(s, "tawa", -2, "SALE_OUT", ago(5)); // 98 ÷ (2/28) = 1372 days
    expect(A.health(s, "tawa", NOW)).toBe("overstock");
  });
});

describe("reorder point", () => {
  it("Tawa example: 57 sold in 56 days, 8-day lead → ceil(1.02 × 8) + ceil(1.02 × 2) = 12", () => {
    let s = empty();
    s = mv(s, "tawa", 80, "OPENING", ago(70));
    s = mv(s, "tawa", -57, "SALE_OUT", ago(30));
    const w = A.reorderWorking(s, "tawa", NOW);
    expect(w.sold56).toBe(57);
    expect(w.suggested).toBe(12);
    expect(w.current).toBe(10);
    expect(w.differs).toBe(true);
  });
});

describe("ABC", () => {
  it("shares sum to 100% and A is the first 70%", () => {
    const s = empty();
    s.sales = {
      s1: sale("s1", "tawa", 70, 100, ago(10)),
      s2: sale("s2", "jar", 20, 100, ago(10)),
      s3: sale("s3", "mug", 6, 100, ago(10)),
      s4: sale("s4", "pan", 4, 100, ago(10)),
    };
    const rows = A.abcAnalysis(s, NOW);
    expect(rows.reduce((a, r) => a + r.share, 0)).toBeCloseTo(1, 10);
    expect(rows.map((r) => [r.item.id, r.cls])).toEqual([
      ["tawa", "A"],
      ["jar", "B"],
      ["mug", "C"],
      ["pan", "C"],
    ]);
  });

  it("ignores drafts and sales older than 90 days", () => {
    const s = empty();
    s.sales = {
      s1: sale("s1", "tawa", 1, 100, ago(10)),
      s2: sale("s2", "jar", 50, 100, ago(120)),
      s3: sale("s3", "mug", 50, 100, ago(5), { status: "draft", invoicedAt: undefined }),
    };
    expect(A.abcAnalysis(s, NOW)[0]!.item.id).toBe("tawa");
    expect(A.abcAnalysis(s, NOW)[0]!.share).toBe(1);
  });
});

describe("FIFO aging", () => {
  it("sells the oldest units first and buckets sum to stock value", () => {
    let s = empty();
    s = mv(s, "tawa", 10, "OPENING", ago(120)); // 90+
    s = mv(s, "tawa", 10, "PURCHASE_IN", ago(70)); // 61–90
    s = mv(s, "tawa", 10, "PURCHASE_IN", ago(40)); // 31–60
    s = mv(s, "tawa", 10, "PURCHASE_IN", ago(5)); // 0–30
    s = mv(s, "tawa", -15, "SALE_OUT", ago(2)); // all 10 opening + 5 of the 70-day lot
    const b = A.stockAging(s, NOW).map((x) => x.value);
    expect(b).toEqual([6200, 6200, 3100, 0]);
    expect(b.reduce((a, v) => a + v, 0)).toBe(25 * 620);
  });

  it("transfers do not reset a unit's age", () => {
    let s = empty();
    s.godowns.g2 = { ...s.godowns.g1!, id: "g2", code: "G2" };
    s.stock.tawa = { g1: 0, g2: 0 };
    s = mv(s, "tawa", 5, "PURCHASE_IN", ago(100));
    const r = applyMovement(s, { itemId: "tawa", godownId: "g1", qty: -5, type: "TRANSFER_OUT", ref: { type: "TR", id: "T1" }, at: ago(1) });
    if (!r.ok) throw new Error();
    const r2 = applyMovement(r.state, { itemId: "tawa", godownId: "g2", qty: 5, type: "TRANSFER_IN", ref: { type: "TR", id: "T1" }, at: ago(1) });
    if (!r2.ok) throw new Error();
    expect(A.stockAging(r2.state, NOW).map((x) => x.value)).toEqual([0, 0, 0, 3100]);
  });
});

describe("value change waterfall", () => {
  it("opening + received − sold at cost − adjustments = closing", () => {
    let s = empty();
    s = mv(s, "tawa", 20, "OPENING", ago(40));
    s = mv(s, "tawa", 10, "PURCHASE_IN", ago(10));
    s = mv(s, "tawa", -8, "SALE_OUT", ago(8));
    s = mv(s, "tawa", 2, "SALE_REVERSAL", ago(7));
    s = mv(s, "tawa", -1, "ADJUSTMENT", ago(6));
    const v = A.valueChange(s, new Date(NOW.getTime() - 20 * DAY), NOW);
    expect(v).toEqual({ open: 12400, received: 6200, soldAtCost: 3720, adjustments: 620, close: 14260 });
    expect(v.open + v.received - v.soldAtCost - v.adjustments).toBe(v.close);
  });
});

describe("supplier scores", () => {
  const po = (id: string, status: PurchaseOrder["status"], ordered: number, expected: number, received?: number): PurchaseOrder => ({
    id,
    supplierId: "s1",
    godownId: "g1",
    lines: [{ itemId: "tawa", qty: 1, unitCost: 100 }],
    status,
    orderDate: ago(ordered),
    expectedDate: ago(expected),
    receivedAt: received === undefined ? undefined : ago(received),
    createdAt: ago(ordered),
    createdBy: "x",
  });

  it("on-time counts only received POs; lead is ordered → received", () => {
    const s = empty();
    s.purchases = {
      a: po("a", "received", 20, 12, 12), // on time, 8 days
      b: po("b", "received", 30, 22, 20), // late by 2, 10 days
      c: po("c", "pending", 10, 1), // late but not received → not counted
      d: po("d", "cancelled", 10, 2),
    };
    const sc = A.supplierScores(s, NOW)[0]!;
    expect(sc.pos).toBe(2);
    expect(sc.onTime).toBe(1);
    expect(sc.onTimePct).toBe(0.5);
    expect(sc.avgLead).toBeCloseTo(9, 5);
    expect(sc.spend).toBe(236);
    expect(sc.rating).toBe("At risk");
  });
});

describe("receivables by age", () => {
  it("buckets unpaid invoices by days past due", () => {
    const s = empty();
    const due = (d: number) => ago(d);
    s.sales = {
      a: sale("a", "tawa", 1, 1000, ago(5), { status: "invoiced", dueDate: due(-10) }),
      b: sale("b", "tawa", 1, 1000, ago(25), { status: "invoiced", dueDate: due(10) }),
      c: sale("c", "tawa", 1, 1000, ago(60), { status: "invoiced", dueDate: due(40) }),
      d: sale("d", "tawa", 1, 1000, ago(60), { status: "paid", dueDate: due(40) }),
    };
    const r = A.receivablesByAge(s, NOW);
    expect(r.count).toBe(3);
    expect(r.buckets.map((b) => b.value)).toEqual([1180, 1180, 0, 1180]);
    expect(r.overdue).toBe(2360);
  });
});
