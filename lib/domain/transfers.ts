import { isValidQty } from "./money";
import { fail, ok, type Result } from "./result";
import { applyMovement, logActivity, nextId, qtyIn } from "./stock";
import type { AdjustmentReason, ID, InventoryState, Transfer } from "./types";

export interface TransferInput {
  itemId: ID;
  fromGodownId: ID;
  toGodownId: ID;
  qty: number;
  note?: string;
}

export function transferStock(
  s: InventoryState,
  input: TransferInput,
  now: Date,
  opts: { id?: ID } = {},
): Result {
  const item = s.items[input.itemId];
  if (!item) return fail("MISSING_FIELD", "Choose an item.", { field: "itemId" });
  const from = s.godowns[input.fromGodownId];
  const to = s.godowns[input.toGodownId];
  if (!from || !to) return fail("MISSING_FIELD", "Choose both godowns.", { field: "toGodownId" });
  if (from.id === to.id) {
    return fail("SAME_GODOWN", "Choose a different destination godown.", { field: "toGodownId" });
  }
  if (!isValidQty(input.qty)) return fail("BAD_QTY", "Quantity must be at least 1.", { field: "qty" });
  const available = qtyIn(s, item.id, from.id);
  if (input.qty > available) {
    return fail(
      "INSUFFICIENT_STOCK",
      available === 0
        ? `No stock of this item in ${from.name}.`
        : `Only ${available} available in ${from.name}.`,
      { field: "qty", available, itemId: item.id, godownId: from.id },
    );
  }

  let next = s;
  let id = opts.id;
  if (!id) {
    const gen = nextId(s, "tr");
    id = gen.id;
    next = gen.state;
  }
  const at = now.toISOString();
  const out = applyMovement(next, {
    itemId: item.id,
    godownId: from.id,
    qty: -input.qty,
    type: "TRANSFER_OUT",
    ref: { type: "TR", id },
    at,
    note: `To ${to.name}`,
    skipLowCheck: true,
  });
  if (!out.ok) return out;
  const inn = applyMovement(out.state, {
    itemId: item.id,
    godownId: to.id,
    qty: input.qty,
    type: "TRANSFER_IN",
    ref: { type: "TR", id },
    at,
    note: `From ${from.name}`,
    skipLowCheck: true,
  });
  if (!inn.ok) return inn;

  const transfer: Transfer = {
    id,
    itemId: item.id,
    fromGodownId: from.id,
    toGodownId: to.id,
    qty: input.qty,
    at,
    note: input.note?.trim() ?? "",
  };
  next = { ...inn.state, transfers: { ...inn.state.transfers, [id]: transfer } };
  next = logActivity(next, {
    kind: "transfer",
    message: `Moved ${input.qty} × ${item.name} from ${from.name} to ${to.name}`,
    refType: "TR",
    refId: id,
    at,
  });
  return ok(next, id);
}

export interface AdjustInput {
  itemId: ID;
  godownId: ID;
  /** signed, non-zero */
  qty: number;
  reason: AdjustmentReason | "";
  note?: string;
}

export function adjustStock(s: InventoryState, input: AdjustInput, now: Date): Result {
  const item = s.items[input.itemId];
  if (!item) return fail("MISSING_FIELD", "Choose an item.", { field: "itemId" });
  const godown = s.godowns[input.godownId];
  if (!godown) return fail("MISSING_FIELD", "Choose a godown.", { field: "godownId" });
  if (!Number.isInteger(input.qty) || input.qty === 0) {
    return fail("BAD_QTY", "Enter a whole number other than zero.", { field: "qty" });
  }
  if (!input.reason) return fail("MISSING_FIELD", "Choose a reason.", { field: "reason" });

  const gen = nextId(s, "adj");
  const at = now.toISOString();
  const note = [input.reason, input.note?.trim()].filter(Boolean).join(" · ");
  const r = applyMovement(gen.state, {
    itemId: item.id,
    godownId: godown.id,
    qty: input.qty,
    type: "ADJUSTMENT",
    ref: { type: "ADJ", id: gen.id },
    at,
    note,
  });
  if (!r.ok) return { ok: false, error: { ...r.error, field: "qty" } };
  const sign = input.qty > 0 ? "+" : "−";
  const next = logActivity(r.state, {
    kind: "adjustment",
    message: `Adjusted ${item.name} in ${godown.name} by ${sign}${Math.abs(input.qty)} · ${input.reason}`,
    refType: "ITEM",
    refId: item.id,
    delta: input.qty,
    at,
  });
  return ok(next, gen.id);
}
