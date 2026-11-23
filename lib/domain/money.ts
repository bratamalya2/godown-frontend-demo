export const GST_RATE = 0.18;

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

interface PricedLine {
  qty: number;
  unitPrice?: number;
  unitCost?: number;
}

export function lineTotal(line: PricedLine): number {
  return round2(line.qty * (line.unitPrice ?? line.unitCost ?? 0));
}

export function subtotal(lines: PricedLine[]): number {
  return round2(lines.reduce((sum, l) => sum + lineTotal(l), 0));
}

export function gst(sub: number): number {
  return round2(sub * GST_RATE);
}

export function grandTotal(lines: PricedLine[]): number {
  const sub = subtotal(lines);
  return round2(sub + gst(sub));
}

export function totals(lines: PricedLine[]) {
  const sub = subtotal(lines);
  const tax = gst(sub);
  return {
    units: lines.reduce((s, l) => s + l.qty, 0),
    subtotal: sub,
    gst: tax,
    total: round2(sub + tax),
  };
}

/** S4: amount ≥ 0 with at most 2 decimals */
export function isValidAmount(n: number): boolean {
  return Number.isFinite(n) && n >= 0 && Math.abs(round2(n) - n) < 1e-9;
}

/** S3: whole number ≥ 1 */
export function isValidQty(n: number): boolean {
  return Number.isInteger(n) && n >= 1;
}
