import type { ID, InventoryState } from "@/lib/domain/types";

const DAY = 864e5;

/** Average days from invoice to payment over a customer's paid invoices (null if none). */
export function customerDaysToPay(s: InventoryState, customerId: ID): number | null {
  const paid = Object.values(s.sales).filter(
    (so) => so.customerId === customerId && so.paidAt && so.invoicedAt,
  );
  if (!paid.length) return null;
  return (
    paid.reduce(
      (a, so) => a + (new Date(so.paidAt!).getTime() - new Date(so.invoicedAt!).getTime()) / DAY,
      0,
    ) / paid.length
  );
}

/** "Bhiwandi → Andheri" style short item name for sentences: drops trailing size tokens. */
export function shortItemName(name: string): string {
  return name
    .replace(/\s+\(\d+\)$/u, "")
    .replace(/\s+\d[\w.]*$/u, "")
    .replace(/^Non-stick\s+/u, "");
}
