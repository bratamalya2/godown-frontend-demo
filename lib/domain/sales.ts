import { addDays } from "./dates";
import { mergeLines, validateLines } from "./lines";
import { grandTotal } from "./money";
import { fail, ok, type Result } from "./result";
import { applyMovement, logActivity, nextId, qtyIn } from "./stock";
import type { ID, InventoryState, SaleLine, SalesOrder } from "./types";

export interface SaleInput {
  customerId: ID;
  godownId: ID;
  lines: SaleLine[];
  orderDate?: string;
  customerRef?: string;
  notes?: string;
}

export interface Shortfall {
  itemId: ID;
  requested: number;
  available: number;
}

/** S1 — per-item shortfalls in a godown; duplicate lines are summed. */
export function stockShortfalls(s: InventoryState, godownId: ID, lines: SaleLine[]): Shortfall[] {
  const requested = new Map<ID, number>();
  for (const l of lines) requested.set(l.itemId, (requested.get(l.itemId) ?? 0) + l.qty);
  const out: Shortfall[] = [];
  for (const [itemId, qty] of requested) {
    const available = qtyIn(s, itemId, godownId);
    if (qty > available) out.push({ itemId, requested: qty, available });
  }
  return out;
}

export function shortfallMessage(s: InventoryState, godownId: ID, available: number): string {
  const name = s.godowns[godownId]?.name ?? "this godown";
  if (available <= 0) return `None left in ${name}. Remove the line or transfer stock.`;
  return `Only ${available} left in ${name}. Reduce the quantity or transfer stock.`;
}

function validateHeader(s: InventoryState, input: SaleInput): Result | null {
  if (!input.customerId || !s.customers[input.customerId]) {
    return fail("MISSING_FIELD", "Choose a customer.", { field: "customerId" });
  }
  if (!input.godownId || !s.godowns[input.godownId]) {
    return fail("MISSING_FIELD", "Choose a godown.", { field: "godownId" });
  }
  for (const l of input.lines) {
    if (!s.items[l.itemId]) return fail("NOT_FOUND", "Item not found.", { itemId: l.itemId });
  }
  return validateLines(input.lines);
}

export function createSale(
  s: InventoryState,
  input: SaleInput,
  now: Date,
  opts: { invoice?: boolean; id?: ID } = {},
): Result {
  const { lines } = mergeLines(input.lines);
  const invalid = validateHeader(s, { ...input, lines });
  if (invalid) return invalid;

  let next = s;
  let id = opts.id;
  if (!id) {
    const gen = nextId(s, "so");
    id = gen.id;
    next = gen.state;
  }
  const at = now.toISOString();
  const so: SalesOrder = {
    id,
    customerId: input.customerId,
    godownId: input.godownId,
    lines,
    status: "draft",
    orderDate: input.orderDate ?? at,
    createdAt: at,
    customerRef: input.customerRef?.trim() || undefined,
    notes: input.notes?.trim() || undefined,
  };
  next = { ...next, sales: { ...next.sales, [id]: so } };

  if (opts.invoice) {
    const r = invoiceSale(next, id, now);
    return r.ok ? ok(r.state, id) : r;
  }
  const customer = s.customers[input.customerId]!;
  next = logActivity(next, {
    kind: "so_created",
    message: `Draft ${id} created for ${customer.name}`,
    refType: "SO",
    refId: id,
    at,
  });
  return ok(next, id);
}

export function updateSale(s: InventoryState, soId: ID, input: SaleInput): Result {
  const so = s.sales[soId];
  if (!so) return fail("NOT_FOUND", "Sales order not found.");
  if (so.status !== "draft") return fail("INVALID_STATUS", "Only drafts can be edited.");
  const { lines } = mergeLines(input.lines);
  const invalid = validateHeader(s, { ...input, lines });
  if (invalid) return invalid;
  const updated: SalesOrder = {
    ...so,
    customerId: input.customerId,
    godownId: input.godownId,
    lines,
    orderDate: input.orderDate ?? so.orderDate,
    customerRef: input.customerRef?.trim() || undefined,
    notes: input.notes?.trim() || undefined,
  };
  return ok({ ...s, sales: { ...s.sales, [soId]: updated } }, soId);
}

export function invoiceSale(s: InventoryState, soId: ID, now: Date): Result {
  const so = s.sales[soId];
  if (!so) return fail("NOT_FOUND", "Sales order not found.");
  if (so.status !== "draft") return fail("INVALID_STATUS", "Only drafts can be invoiced.");

  const short = stockShortfalls(s, so.godownId, so.lines)[0];
  if (short) {
    return fail("INSUFFICIENT_STOCK", shortfallMessage(s, so.godownId, short.available), {
      itemId: short.itemId,
      godownId: so.godownId,
      available: short.available,
    });
  }

  const at = now.toISOString();
  const customer = s.customers[so.customerId];
  let next = s;
  for (const line of so.lines) {
    const r = applyMovement(next, {
      itemId: line.itemId,
      godownId: so.godownId,
      qty: -line.qty,
      type: "SALE_OUT",
      ref: { type: "SO", id: so.id },
      at,
      note: customer?.name ?? "",
    });
    if (!r.ok) return r;
    next = r.state;
  }
  const dueDate = addDays(now, customer?.creditDays ?? 0).toISOString();
  next = {
    ...next,
    sales: { ...next.sales, [so.id]: { ...so, status: "invoiced", invoicedAt: at, dueDate } },
  };
  next = logActivity(next, {
    kind: "so_invoiced",
    message: `Invoiced ${so.id} to ${customer?.name ?? "customer"}`,
    refType: "SO",
    refId: so.id,
    amount: grandTotal(so.lines),
    at,
  });
  return ok(next, so.id);
}

export function markPaid(s: InventoryState, soId: ID, now: Date): Result {
  const so = s.sales[soId];
  if (!so) return fail("NOT_FOUND", "Sales order not found.");
  if (so.status !== "invoiced") return fail("INVALID_STATUS", "Only invoiced orders can be marked paid.");
  const at = now.toISOString();
  let next: InventoryState = {
    ...s,
    sales: { ...s.sales, [soId]: { ...so, status: "paid", paidAt: at } },
  };
  next = logActivity(next, {
    kind: "so_paid",
    message: `${soId} marked paid`,
    refType: "SO",
    refId: soId,
    amount: grandTotal(so.lines),
    at,
  });
  return ok(next, soId);
}

export function cancelSale(s: InventoryState, soId: ID, now: Date): Result {
  const so = s.sales[soId];
  if (!so) return fail("NOT_FOUND", "Sales order not found.");
  if (so.status === "paid") {
    return fail("INVALID_STATUS", "Paid invoices can't be cancelled. Issue a credit note instead.");
  }
  if (so.status === "cancelled") return fail("INVALID_STATUS", "This order is already cancelled.");

  const at = now.toISOString();
  let next = s;
  const returnsStock = so.status === "invoiced";
  if (returnsStock) {
    for (const line of so.lines) {
      const r = applyMovement(next, {
        itemId: line.itemId,
        godownId: so.godownId,
        qty: line.qty,
        type: "SALE_REVERSAL",
        ref: { type: "SO", id: so.id },
        at,
        note: "Invoice cancelled",
      });
      if (!r.ok) return r;
      next = r.state;
    }
  }
  next = {
    ...next,
    sales: {
      ...next.sales,
      [so.id]: { ...so, status: "cancelled", cancelledAt: at, stockReturned: returnsStock },
    },
  };
  next = logActivity(next, {
    kind: "so_cancelled",
    message: returnsStock ? `Cancelled ${so.id} · stock returned` : `Cancelled draft ${so.id}`,
    refType: "SO",
    refId: so.id,
    at,
  });
  return ok(next, so.id);
}
