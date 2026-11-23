"use client";

import { useInventory } from "@/lib/store/inventory-store";
import { useUrlFilters } from "./use-url-filters";

/**
 * The godown filter on lists defaults to the global godown scope (sidebar switcher).
 * URL `godown=<id>` overrides it; `godown=*` means "all godowns" even when a scope is set.
 */
export function useGodownFilter(param = "godown") {
  const scope = useInventory((s) => s.godownScope);
  const { get, set } = useUrlFilters();
  const raw = get(param);
  const value = raw === "*" ? "all" : raw || scope;
  const setValue = (v: string) =>
    set({ [param]: v === scope ? null : v === "all" ? "*" : v });
  return { value, set: setValue, isDefault: value === scope, scope };
}
