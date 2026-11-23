/**
 * Calendar maths in India Standard Time (UTC+05:30, no DST), independent of the
 * viewer's machine timezone. Used for month boundaries, due dates and day counts.
 */
const IST_OFFSET_MS = 330 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

function toDate(d: Date | string): Date {
  return typeof d === "string" ? new Date(d) : d;
}

/** Calendar parts of a moment as seen in IST. */
export function istParts(d: Date | string) {
  const shifted = new Date(toDate(d).getTime() + IST_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth(), // 0-11
    day: shifted.getUTCDate(),
    weekday: shifted.getUTCDay(), // 0 = Sunday
    hours: shifted.getUTCHours(),
    minutes: shifted.getUTCMinutes(),
  };
}

/** Midnight IST of the given calendar date, as a Date. */
export function istMidnight(year: number, month: number, day: number): Date {
  return new Date(Date.UTC(year, month, day) - IST_OFFSET_MS);
}

export function startOfDayIST(d: Date | string): Date {
  const p = istParts(d);
  return istMidnight(p.year, p.month, p.day);
}

export function startOfMonthIST(d: Date | string): Date {
  const p = istParts(d);
  return istMidnight(p.year, p.month, 1);
}

export function addDays(d: Date | string, n: number): Date {
  return new Date(toDate(d).getTime() + n * DAY_MS);
}

export function addMonthsIST(d: Date | string, n: number): Date {
  const p = istParts(d);
  return istMidnight(p.year, p.month + n, p.day);
}

/** Whole calendar days from a to b in IST (b − a). */
export function calendarDaysBetween(a: Date | string, b: Date | string): number {
  return Math.round((startOfDayIST(b).getTime() - startOfDayIST(a).getTime()) / DAY_MS);
}

export function isSameMonthIST(a: Date | string, b: Date | string): boolean {
  const pa = istParts(a);
  const pb = istParts(b);
  return pa.year === pb.year && pa.month === pb.month;
}

/** Monday 00:00 IST of the week containing d. */
export function startOfWeekIST(d: Date | string): Date {
  const p = istParts(d);
  const diff = (p.weekday + 6) % 7; // days since Monday
  return istMidnight(p.year, p.month, p.day - diff);
}

export function inRange(at: Date | string, from: Date, to: Date): boolean {
  const t = toDate(at).getTime();
  return t >= from.getTime() && t < to.getTime();
}

export const DAY = DAY_MS;
