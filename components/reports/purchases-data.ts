import { leadDays, ratingFor, wasOnTime, type SupplierRating } from "@/lib/domain/analytics";
import { inRange } from "@/lib/domain/dates";
import { grandTotal } from "@/lib/domain/money";
import type { DateRange } from "@/lib/domain/selectors";
import type { InventoryState, PurchaseOrder, Supplier } from "@/lib/domain/types";

export interface ScoreRow {
  supplier: Supplier;
  pos: number;
  onTime: number;
  onTimePct: number;
  avgLead: number;
  promisedLead: number;
  spend: number;
  rating: SupplierRating;
}

/** Supplier delivery record for POs received in the range (same rules as analytics.supplierScores). */
export function scoresInRange(s: InventoryState, range: DateRange) {
  const received = Object.values(s.purchases).filter(
    (po) =>
      po.status === "received" && po.receivedAt && inRange(po.receivedAt, range.from, range.to),
  );
  const rows: ScoreRow[] = Object.values(s.suppliers).map((sup) => {
    const mine = received.filter((po) => po.supplierId === sup.id);
    const onTime = mine.filter(wasOnTime).length;
    const pct = mine.length ? onTime / mine.length : 0;
    return {
      supplier: sup,
      pos: mine.length,
      onTime,
      onTimePct: pct,
      avgLead: mine.length ? mine.reduce((a, po) => a + (leadDays(po) ?? 0), 0) / mine.length : 0,
      promisedLead: sup.leadTimeDays,
      spend: mine.reduce((a, po) => a + grandTotal(po.lines), 0),
      rating: ratingFor(pct),
    };
  });
  const pos = received.length;
  const onTime = received.filter(wasOnTime).length;
  return {
    rows,
    received,
    totals: {
      pos,
      onTime,
      onTimePct: pos ? onTime / pos : 0,
      avgLead: pos ? received.reduce((a, po) => a + (leadDays(po) ?? 0), 0) / pos : 0,
      promisedLead: pos
        ? received.reduce((a, po) => a + (s.suppliers[po.supplierId]?.leadTimeDays ?? 0), 0) / pos
        : 0,
      spend: received.reduce((a, po) => a + grandTotal(po.lines), 0),
    },
  };
}

export const units = (po: PurchaseOrder) => po.lines.reduce((a, l) => a + l.qty, 0);
