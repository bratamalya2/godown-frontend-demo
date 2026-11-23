import type { ID, InventoryState } from "./types";

export type DomainErrorCode =
  | "NOT_FOUND"
  | "NEGATIVE_STOCK"
  | "INSUFFICIENT_STOCK"
  | "INVALID_STATUS"
  | "SAME_GODOWN"
  | "NO_LINES"
  | "BAD_QTY"
  | "BAD_AMOUNT"
  | "DUPLICATE_SKU"
  | "MISSING_FIELD";

export interface DomainError {
  code: DomainErrorCode;
  message: string;
  itemId?: ID;
  godownId?: ID;
  available?: number;
  field?: string;
}

export type Result<S = InventoryState> =
  | { ok: true; state: S; id?: ID }
  | { ok: false; error: DomainError };

export function ok(state: InventoryState, id?: ID): Result {
  return id ? { ok: true, state, id } : { ok: true, state };
}

export function fail(code: DomainErrorCode, message: string, extra: Partial<DomainError> = {}): Result {
  return { ok: false, error: { code, message, ...extra } };
}
