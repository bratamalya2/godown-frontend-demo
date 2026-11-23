import { addDays } from "./dates";
import { mergeLines, validateLines } from "./lines";
import { fail, ok, type Result } from "./result";
import { applyMovement, logActivity, nextId } from "./stock";
import type { ID, InventoryState, PurchaseLine, PurchaseOrder } from "./types";

export interface PurchaseInput {
  supplierId: ID;
  godownId: ID;
  lines: PurchaseLine[];
  orderDate?: string;
  expectedDate?: string;
  note?: string;
  createdBy?: string;
}

function validateHeader(s: InventoryState, input: PurchaseInput): Result | null {
  if (!input.supplierId || !s.suppliers[input.supplierId]) {
    return fail("MISSING_FIELD", "Choose a supplier.", { field: "supplierId" });
  }
  if (!input.godownId || !s.godowns[input.godownId]) {
    return fail("MISSING_FIELD", "Choose a godown.", { field: "godownId" });
  }
  for (const l of input.lines) {
    if (!s.items[l.itemId]) return fail("NOT_FOUND", "Item not found.", { itemId: l.itemId });
  }
  return validateLines(input.lines);
}

export function defaultExpectedDate(s: InventoryState, supplierId: ID, from: Date): string {
  const lead = s.suppliers[supplierId]?.leadTimeDays ?? 7;
  return addDays(from, lead).toISOString();
}

export function createPurchase(
  s: InventoryState,
  input: PurchaseInput,
  now: Date,
  opts: { id?: ID } = {},
): Result {
  const { lines } = mergeLines(input.lines);
  const invalid = validateHeader(s, { ...input, lines });
  if (invalid) return invalid;

  let next = s;
  let id = opts.id;
  if (!id) {
    const gen = nextId(s, "po");
    id = gen.id;
    next = gen.state;
  }
  const at = now.toISOString();
  const po: PurchaseOrder = {
    id,
    supplierId: input.supplierId,
    godownId: input.godownId,
    lines,
    status: "pending",
    orderDate: input.orderDate ?? at,
    expectedDate: input.expectedDate ?? defaultExpectedDate(s, input.supplierId, now),
    createdAt: at,
    createdBy: input.createdBy ?? "Priya Nair",
    note: input.note,
  };
  next = { ...next, purchases: { ...next.purchases, [id]: po } };
  const supplier = s.suppliers[input.supplierId]!;
  next = logActivity(next, {
    kind: "po_created",
    message: `Created ${id} for ${supplier.name}`,
    refType: "PO",
    refId: id,
    at,
  });
  return ok(next, id);
}

export function updatePurchase(s: InventoryState, poId: ID, input: PurchaseInput): Result {
  const po = s.purchases[poId];
  if (!po) return fail("NOT_FOUND", "Purchase order not found.");
  if (po.status !== "pending") {
    return fail("INVALID_STATUS", "Only pending purchase orders can be edited.");
  }
  const { lines } = mergeLines(input.lines);
  const invalid = validateHeader(s, { ...input, lines });
  if (invalid) return invalid;
  const updated: PurchaseOrder = {
    ...po,
    supplierId: input.supplierId,
    godownId: input.godownId,
    lines,
    orderDate: input.orderDate ?? po.orderDate,
    expectedDate: input.expectedDate ?? po.expectedDate,
    note: input.note,
  };
  return ok({ ...s, purchases: { ...s.purchases, [poId]: updated } }, poId);
}

/** Architecture.md §4.2 — all lines or nothing. */
export function receivePurchase(s: InventoryState, poId: ID, now: Date): Result {
  const po = s.purchases[poId];
  if (!po) return fail("NOT_FOUND", "Purchase order not found.");
  if (po.status !== "pending") {
    return fail("INVALID_STATUS", "Only pending purchase orders can be received.");
  }
  const at = now.toISOString();
  const supplier = s.suppliers[po.supplierId];
  let next = s;
  for (const line of po.lines) {
    const r = applyMovement(next, {
      itemId: line.itemId,
      godownId: po.godownId,
      qty: line.qty,
      type: "PURCHASE_IN",
      ref: { type: "PO", id: po.id },
      at,
      note: supplier?.name ?? "",
    });
    if (!r.ok) return r;
    next = r.state;
  }
  next = {
    ...next,
    purchases: { ...next.purchases, [po.id]: { ...po, status: "received", receivedAt: at } },
  };
  const godown = s.godowns[po.godownId];
  const n = po.lines.length;
  next = logActivity(next, {
    kind: "po_received",
    message: `Received ${po.id} from ${supplier?.name ?? "supplier"} · ${n} item${n === 1 ? "" : "s"} into ${godown?.name ?? ""}`,
    refType: "PO",
    refId: po.id,
    at,
  });
  return ok(next, po.id);
}

export function cancelPurchase(s: InventoryState, poId: ID, now: Date): Result {
  const po = s.purchases[poId];
  if (!po) return fail("NOT_FOUND", "Purchase order not found.");
  if (po.status !== "pending") {
    return fail("INVALID_STATUS", "Only pending purchase orders can be cancelled.");
  }
  const at = now.toISOString();
  let next: InventoryState = {
    ...s,
    purchases: { ...s.purchases, [poId]: { ...po, status: "cancelled", cancelledAt: at } },
  };
  next = logActivity(next, {
    kind: "po_cancelled",
    message: `Cancelled ${poId}`,
    refType: "PO",
    refId: poId,
    at,
  });
  return ok(next, poId);
}
