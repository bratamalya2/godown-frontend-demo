"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { seed } from "@/lib/data/seed";
import { now } from "@/lib/domain/clock";
import * as items from "@/lib/domain/items";
import * as purchases from "@/lib/domain/purchases";
import type { Result } from "@/lib/domain/result";
import * as sales from "@/lib/domain/sales";
import type { Scope } from "@/lib/domain/selectors";
import * as transfers from "@/lib/domain/transfers";
import type { ID, InventoryState } from "@/lib/domain/types";

interface Actions {
  createPurchase: (input: purchases.PurchaseInput) => Result;
  updatePurchase: (id: ID, input: purchases.PurchaseInput) => Result;
  receivePurchase: (id: ID) => Result;
  cancelPurchase: (id: ID) => Result;
  createSale: (input: sales.SaleInput, opts?: { invoice?: boolean }) => Result;
  updateSale: (id: ID, input: sales.SaleInput) => Result;
  /** Save draft changes and invoice in one all-or-nothing step. */
  updateAndInvoiceSale: (id: ID, input: sales.SaleInput) => Result;
  invoiceSale: (id: ID) => Result;
  markPaid: (id: ID) => Result;
  cancelSale: (id: ID) => Result;
  transferStock: (input: transfers.TransferInput) => Result;
  adjustStock: (input: transfers.AdjustInput) => Result;
  createItem: (input: items.ItemInput) => Result;
  updateItem: (id: ID, input: items.ItemInput) => Result;
  setGodownScope: (scope: Scope) => void;
  reset: () => void;
}

export interface Store extends InventoryState, Actions {
  godownScope: Scope;
}

const DATA_KEYS = [
  "items",
  "godowns",
  "customers",
  "suppliers",
  "stock",
  "movements",
  "purchases",
  "sales",
  "transfers",
  "activity",
  "counters",
] as const satisfies readonly (keyof InventoryState)[];

function dataOf(s: Store): InventoryState {
  const out = {} as Record<string, unknown>;
  for (const k of DATA_KEYS) out[k] = s[k];
  return out as unknown as InventoryState;
}

function pickData(s: InventoryState): InventoryState {
  const out = {} as Record<string, unknown>;
  for (const k of DATA_KEYS) out[k] = s[k];
  return out as unknown as InventoryState;
}

export const STORAGE_KEY = "godown:v2";

export const useInventory = create<Store>()(
  persist(
    (set, get) => {
      /** Run a pure domain workflow; commit only on success (NFR-04). */
      const commit = (fn: (s: InventoryState) => Result): Result => {
        const r = fn(dataOf(get()));
        if (r.ok) set(pickData(r.state));
        return r;
      };
      return {
        ...seed(),
        godownScope: "all",
        createPurchase: (input) => commit((s) => purchases.createPurchase(s, input, now())),
        updatePurchase: (id, input) => commit((s) => purchases.updatePurchase(s, id, input)),
        receivePurchase: (id) => commit((s) => purchases.receivePurchase(s, id, now())),
        cancelPurchase: (id) => commit((s) => purchases.cancelPurchase(s, id, now())),
        createSale: (input, opts) => commit((s) => sales.createSale(s, input, now(), opts)),
        updateSale: (id, input) => commit((s) => sales.updateSale(s, id, input)),
        updateAndInvoiceSale: (id, input) =>
          commit((s) => {
            const u = sales.updateSale(s, id, input);
            return u.ok ? sales.invoiceSale(u.state, id, now()) : u;
          }),
        invoiceSale: (id) => commit((s) => sales.invoiceSale(s, id, now())),
        markPaid: (id) => commit((s) => sales.markPaid(s, id, now())),
        cancelSale: (id) => commit((s) => sales.cancelSale(s, id, now())),
        transferStock: (input) => commit((s) => transfers.transferStock(s, input, now())),
        adjustStock: (input) => commit((s) => transfers.adjustStock(s, input, now())),
        createItem: (input) => commit((s) => items.createItem(s, input, now())),
        updateItem: (id, input) => commit((s) => items.updateItem(s, id, input)),
        setGodownScope: (scope) => set({ godownScope: scope }),
        reset: () => set({ ...seed(), godownScope: "all" }),
      };
    },
    {
      name: STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      partialize: (s) => ({ ...dataOf(s), godownScope: s.godownScope }),
      // Any older shape is discarded in favour of fresh sample data.
      migrate: () => ({ ...seed(), godownScope: "all" }) as unknown as Store,
    },
  ),
);

/** Current data snapshot (for selectors). */
export function useData(): InventoryState {
  return useInventory((s) => s) as InventoryState;
}
