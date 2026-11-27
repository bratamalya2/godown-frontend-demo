import { isValidAmount } from "./money";
import { fail, ok, type Result } from "./result";
import { logActivity, nextId } from "./stock";
import type { Category, ID, InventoryState, Item, Unit } from "./types";

export interface ItemInput {
  sku: string;
  name: string;
  category: Category;
  unit: Unit;
  costPrice: number;
  sellPrice: number;
  minLevel: number;
  preferredSupplierId: ID;
}

function validate(s: InventoryState, input: ItemInput, selfId?: ID): Result | null {
  const sku = input.sku.trim().toUpperCase();
  if (!sku) return fail("MISSING_FIELD", "Enter a SKU.", { field: "sku" });
  if (!input.name.trim()) return fail("MISSING_FIELD", "Enter a name.", { field: "name" });
  const clash = Object.values(s.items).find((i) => i.sku.toUpperCase() === sku && i.id !== selfId);
  if (clash) return fail("DUPLICATE_SKU", `SKU already used by ${clash.name}.`, { field: "sku" });
  if (!isValidAmount(input.costPrice)) {
    return fail("BAD_AMOUNT", "Enter a valid amount.", { field: "costPrice" });
  }
  if (!isValidAmount(input.sellPrice)) {
    return fail("BAD_AMOUNT", "Enter a valid amount.", { field: "sellPrice" });
  }
  if (!Number.isInteger(input.minLevel) || input.minLevel < 0) {
    return fail("BAD_QTY", "Reorder point must be a whole number.", { field: "minLevel" });
  }
  if (!s.suppliers[input.preferredSupplierId]) {
    return fail("MISSING_FIELD", "Choose a supplier.", { field: "preferredSupplierId" });
  }
  return null;
}

export function createItem(s: InventoryState, input: ItemInput, now: Date): Result {
  const invalid = validate(s, input);
  if (invalid) return invalid;
  const gen = nextId(s, "item");
  const item: Item = { id: gen.id, ...input, sku: input.sku.trim().toUpperCase(), name: input.name.trim() };
  const stockRow = Object.fromEntries(Object.keys(s.godowns).map((g) => [g, 0]));
  let next: InventoryState = {
    ...gen.state,
    items: { ...gen.state.items, [item.id]: item },
    stock: { ...gen.state.stock, [item.id]: stockRow },
  };
  next = logActivity(next, {
    kind: "item_created",
    message: `Added ${item.name} to the item list`,
    refType: "ITEM",
    refId: item.id,
    at: now.toISOString(),
  });
  return ok(next, item.id);
}

export function updateItem(s: InventoryState, itemId: ID, input: ItemInput): Result {
  const existing = s.items[itemId];
  if (!existing) return fail("NOT_FOUND", "Item not found.");
  const invalid = validate(s, input, itemId);
  if (invalid) return invalid;
  const item: Item = { ...existing, ...input, sku: input.sku.trim().toUpperCase(), name: input.name.trim() };
  return ok({ ...s, items: { ...s.items, [itemId]: item } }, itemId);
}
