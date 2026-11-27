import { addDays, startOfDayIST } from "@/lib/domain/dates";
import { resolveRange, type DateRange } from "@/lib/domain/selectors";
import { formatDate, formatShortDate } from "@/lib/format";

/** Report range presets (Functional.md FR-50): This month · Last month · Last 90 days · Custom. */
export type ReportPreset = "this-month" | "last-month" | "last-90" | "custom";

export const REPORT_PRESETS: { key: ReportPreset; label: string }[] = [
  { key: "this-month", label: "This month" },
  { key: "last-month", label: "Last month" },
  { key: "last-90", label: "Last 90 days" },
];

export function parsePreset(v: string, fallback: ReportPreset): ReportPreset {
  return v === "this-month" || v === "last-month" || v === "last-90" || v === "custom"
    ? v
    : fallback;
}

export function resolveReportRange(
  preset: ReportPreset,
  now: Date,
  custom?: { from?: string; to?: string },
): { range: DateRange; compare: DateRange } {
  if (preset === "last-90") {
    const to = addDays(startOfDayIST(now), 1);
    const from = addDays(to, -91);
    return { range: { from, to }, compare: { from: addDays(from, -91), to: from } };
  }
  return resolveRange(preset === "custom" ? "custom" : preset, now, custom);
}

/** "1–23 Nov 2026" / "25 Aug – 23 Nov 2026" */
export function rangeText(r: DateRange): string {
  const end = addDays(r.to, -1);
  const a = formatShortDate(r.from);
  const b = formatDate(end);
  const [ad, am] = a.split(" ");
  const [, bm] = formatShortDate(end).split(" ");
  if (am === bm) return `${ad}–${b}`;
  return `${a} – ${b}`;
}

/** "1–23 Nov" without the year, for chart subtitles. */
export function rangeShort(r: DateRange): string {
  const end = addDays(r.to, -1);
  const a = formatShortDate(r.from);
  const b = formatShortDate(end);
  const [ad, am] = a.split(" ");
  const [bd, bm] = b.split(" ");
  return am === bm ? `${ad}–${bd} ${bm}` : `${a} – ${b}`;
}

/** Whole days in the range. */
export function rangeDays(r: DateRange): number {
  return Math.max(1, Math.round((r.to.getTime() - r.from.getTime()) / 864e5));
}
