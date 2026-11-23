import { isValidAmount, isValidQty } from "./money";
import { fail, type DomainError, type Result } from "./result";
import type { ID } from "./types";

export interface GenericLine {
  itemId: ID;
  qty: number;
  unitPrice?: number;
  unitCost?: number;
}

/** S5 — the same item cannot appear twice; merge quantities (first price wins). */
export function mergeLines<L extends GenericLine>(lines: L[]): { lines: L[]; merged: boolean } {
  const byItem = new Map<ID, L>();
  let merged = false;
  for (const l of lines) {
    const existing = byItem.get(l.itemId);
    if (existing) {
      merged = true;
      byItem.set(l.itemId, { ...existing, qty: existing.qty + l.qty });
    } else {
      byItem.set(l.itemId, { ...l });
    }
  }
  return { lines: [...byItem.values()], merged };
}

/** S3/S4 — per-line errors for forms, keyed by line index. */
export function lineErrors(lines: GenericLine[]): Record<number, DomainError> {
  const errors: Record<number, DomainError> = {};
  lines.forEach((l, i) => {
    if (!isValidQty(l.qty)) {
      errors[i] = { code: "BAD_QTY", message: "Quantity must be at least 1.", itemId: l.itemId };
      return;
    }
    const amount = l.unitPrice ?? l.unitCost ?? 0;
    if (!isValidAmount(amount)) {
      errors[i] = { code: "BAD_AMOUNT", message: "Enter a valid amount.", itemId: l.itemId };
    }
  });
  return errors;
}

export function validateLines(lines: GenericLine[]): Result | null {
  if (lines.length === 0) return fail("NO_LINES", "Add at least one item.");
  const errs = lineErrors(lines);
  const first = Object.values(errs)[0];
  if (first) return { ok: false, error: first };
  return null;
}
