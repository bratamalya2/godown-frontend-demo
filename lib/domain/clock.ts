/**
 * The seed's "today" is 23 Nov 2026 (Business.md §9). `now()` returns that reference
 * moment advanced by real elapsed time since the module loaded, so new actions get
 * sensible, ordered timestamps while reports and "overdue" stay meaningful.
 * Switch to real time by returning `new Date()`.
 */
export const REFERENCE_NOW = new Date("2026-11-23T09:30:00+05:30");

const loadedAt = Date.now();

export function now(): Date {
  return new Date(REFERENCE_NOW.getTime() + (Date.now() - loadedAt));
}

export function nowISO(): string {
  return now().toISOString();
}
