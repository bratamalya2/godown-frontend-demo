import { fail, ok, type Result } from "./result";
import type {
  Activity,
  DocRef,
  ID,
  InventoryState,
  MovementType,
  StockMovement,
  StockStatus,
} from "./types";

/* ------------------------------------------------------------------ */
/* Reads                                                               */
/* ------------------------------------------------------------------ */

export function qtyIn(s: InventoryState, itemId: ID, godownId: ID): number {
  return s.stock[itemId]?.[godownId] ?? 0;
}

export function totalQty(s: InventoryState, itemId: ID, godownId?: ID | "all"): number {
  if (godownId && godownId !== "all") return qtyIn(s, itemId, godownId);
  const row = s.stock[itemId];
  if (!row) return 0;
  return Object.values(row).reduce((a, b) => a + b, 0);
}

/** Business.md §7 — qty = 0 → out; 0 < qty ≤ min → low; otherwise in. */
export function statusFor(qty: number, minLevel: number): StockStatus {
  if (qty <= 0) return "out";
  if (qty <= minLevel) return "low";
  return "in";
}

export function stockStatus(s: InventoryState, itemId: ID): StockStatus {
  const item = s.items[itemId];
  return statusFor(totalQty(s, itemId), item?.minLevel ?? 0);
}

/** Sum of qty on Pending POs for an item (optionally only POs into one godown). */
export function onOrderQty(s: InventoryState, itemId: ID, godownId?: ID | "all"): number {
  let sum = 0;
  for (const po of Object.values(s.purchases)) {
    if (po.status !== "pending") continue;
    if (godownId && godownId !== "all" && po.godownId !== godownId) continue;
    for (const l of po.lines) if (l.itemId === itemId) sum += l.qty;
  }
  return sum;
}

/** Pending POs that include an item, oldest expected first. */
export function pendingPOsForItem(s: InventoryState, itemId: ID) {
  return Object.values(s.purchases)
    .filter((po) => po.status === "pending" && po.lines.some((l) => l.itemId === itemId))
    .sort((a, b) => a.expectedDate.localeCompare(b.expectedDate));
}

/** Business.md §7 — max(min × 2 − total − onOrder, min), whole units. */
export function suggestedReorderQty(s: InventoryState, itemId: ID): number {
  const item = s.items[itemId];
  if (!item) return 0;
  const raw = item.minLevel * 2 - totalQty(s, itemId) - onOrderQty(s, itemId);
  return Math.ceil(Math.max(raw, item.minLevel));
}

/* ------------------------------------------------------------------ */
/* Writes                                                              */
/* ------------------------------------------------------------------ */

function pad(n: number, w: number) {
  return String(n).padStart(w, "0");
}

export function logActivity(
  s: InventoryState,
  entry: Omit<Activity, "id">,
): InventoryState {
  const n = s.counters.act + 1;
  return {
    ...s,
    counters: { ...s.counters, act: n },
    activity: [...s.activity, { id: `A-${pad(n, 5)}`, ...entry }],
  };
}

export interface MovementInput {
  itemId: ID;
  godownId: ID;
  /** signed */
  qty: number;
  type: MovementType;
  ref: DocRef;
  at: string;
  note?: string;
  /** Skip the "goes low" check — used by transfers, which don't change the item total. */
  skipLowCheck?: boolean;
}

/**
 * THE golden rule (Business.md §2): stock only changes here.
 * Rejects results below zero, updates stock, appends a movement with balanceAfter
 * and logs a "goes low" activity when the item crosses from In stock to Low/Out.
 */
export function applyMovement(s: InventoryState, m: MovementInput): Result {
  const item = s.items[m.itemId];
  if (!item) return fail("NOT_FOUND", "Item not found.", { itemId: m.itemId });
  if (!s.godowns[m.godownId]) return fail("NOT_FOUND", "Godown not found.", { godownId: m.godownId });
  if (!Number.isInteger(m.qty) || m.qty === 0) {
    return fail("BAD_QTY", "Quantity must be a whole number.", { itemId: m.itemId });
  }

  const before = qtyIn(s, m.itemId, m.godownId);
  const after = before + m.qty;
  if (after < 0) {
    return fail("NEGATIVE_STOCK", "This would take stock below zero.", {
      itemId: m.itemId,
      godownId: m.godownId,
      available: before,
    });
  }

  const totalBefore = totalQty(s, m.itemId);
  const statusBefore = statusFor(totalBefore, item.minLevel);

  const n = s.counters.mv + 1;
  const movement: StockMovement = {
    id: `MV-${pad(n, 5)}`,
    itemId: m.itemId,
    godownId: m.godownId,
    type: m.type,
    qty: m.qty,
    balanceAfter: after,
    refType: m.ref.type,
    refId: m.ref.id,
    note: m.note ?? "",
    at: m.at,
  };

  let next: InventoryState = {
    ...s,
    stock: { ...s.stock, [m.itemId]: { ...s.stock[m.itemId], [m.godownId]: after } },
    movements: [...s.movements, movement],
    counters: { ...s.counters, mv: n },
  };

  const totalAfter = totalBefore + m.qty;
  const statusAfter = statusFor(totalAfter, item.minLevel);
  if (!m.skipLowCheck && statusBefore === "in" && statusAfter !== "in") {
    next = logActivity(next, {
      kind: "item_low",
      message:
        statusAfter === "out"
          ? `${item.name} is out of stock (min ${item.minLevel})`
          : `${item.name} is low on stock · ${totalAfter} left, min ${item.minLevel}`,
      refType: "ITEM",
      refId: item.id,
      at: m.at,
    });
  }
  return ok(next);
}

/** Apply several movements all-or-nothing. */
export function applyMovements(s: InventoryState, list: MovementInput[]): Result {
  let next = s;
  for (const m of list) {
    const r = applyMovement(next, m);
    if (!r.ok) return r;
    next = r.state;
  }
  return ok(next);
}

export function nextId(s: InventoryState, key: "po" | "so" | "tr" | "item" | "adj") {
  const n = s.counters[key] + 1;
  const formatted =
    key === "po"
      ? `PO-${n}`
      : key === "so"
        ? `SO-${n}`
        : key === "tr"
          ? `TR-${pad(n, 4)}`
          : key === "adj"
            ? `ADJ-${pad(n, 4)}`
            : `i${n}`;
  return { id: formatted, state: { ...s, counters: { ...s.counters, [key]: n } } };
}
