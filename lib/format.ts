import { calendarDaysBetween, istParts } from "./domain/dates";

const TZ = "Asia/Kolkata";

const inr2 = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const inr0 = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});
const num = new Intl.NumberFormat("en-IN");

/** "₹1,24,500.00" — documents and tables */
export function formatINR(n: number): string {
  return inr2.format(n);
}

/** "₹1,24,500" — KPI tiles and summaries */
export function formatINR0(n: number): string {
  return inr0.format(Math.round(n));
}

/** "₹1.25L" / "₹2.4Cr" / "₹48K" — KPI tiles and chart axes only */
export function formatLakh(n: number, digits = 2): string {
  const abs = Math.abs(n);
  if (abs >= 1e7) return `₹${(n / 1e7).toFixed(digits)}Cr`;
  if (abs >= 1e5) return `₹${(n / 1e5).toFixed(digits)}L`;
  if (abs >= 1e3) return `₹${(n / 1e3).toFixed(abs >= 1e4 ? 0 : 1)}K`;
  return `₹${Math.round(n)}`;
}

/** Chart axis: "₹2L", "₹1.5L", "0" */
export function formatAxis(n: number): string {
  if (n === 0) return "0";
  if (n >= 1e5) return `₹${+(n / 1e5).toFixed(1)}L`;
  if (n >= 1e3) return `₹${Math.round(n / 1e3)}K`;
  return `₹${n}`;
}

export function formatNumber(n: number): string {
  return num.format(n);
}

export function formatSigned(n: number): string {
  return n > 0 ? `+${formatNumber(n)}` : n < 0 ? `−${formatNumber(Math.abs(n))}` : "0";
}

export function formatPct(n: number, digits = 1): string {
  return `${n.toFixed(digits)}%`;
}

const dateFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: TZ });
const shortFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: TZ });
const timeFmt = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: TZ });
const weekdayFmt = new Intl.DateTimeFormat("en-GB", { weekday: "long", timeZone: TZ });

/** "23 Nov 2026" */
export function formatDate(d: string | Date): string {
  return dateFmt.format(new Date(d)).replace("Sept", "Sep");
}

/** "23 Nov" */
export function formatShortDate(d: string | Date): string {
  return shortFmt.format(new Date(d)).replace("Sept", "Sep");
}

/** "4:12 PM" */
export function formatTime(d: string | Date): string {
  return timeFmt.format(new Date(d));
}

/** "23 Nov 2026, 4:12 PM" */
export function formatDateTime(d: string | Date): string {
  return `${formatDate(d)}, ${formatTime(d)}`;
}

/** "Monday, 23 Nov 2026" */
export function formatLongDate(d: string | Date): string {
  return `${weekdayFmt.format(new Date(d))}, ${formatDate(d)}`;
}

/** Activity-feed style: "25 min ago", "Yesterday, 4:12 PM", "21 Nov, 3:40 PM". */
export function formatRelative(d: string | Date, now: Date): string {
  const t = new Date(d);
  const diffMin = Math.floor((now.getTime() - t.getTime()) / 60000);
  const days = calendarDaysBetween(t, now);
  if (days === 0) {
    if (diffMin < 1) return "Just now";
    if (diffMin < 60) return `${diffMin} min ago`;
    const h = Math.floor(diffMin / 60);
    return `${h}h ago`;
  }
  if (days === 1) return `Yesterday, ${formatTime(t)}`;
  return `${formatShortDate(t)}, ${formatTime(t)}`;
}

/** "in 1 day", "tomorrow", "2 days ago" — relative day count against today. */
export function formatDayDistance(d: string | Date, now: Date): string {
  const n = calendarDaysBetween(now, d);
  if (n === 0) return "today";
  if (n === 1) return "tomorrow";
  if (n === -1) return "yesterday";
  return n > 0 ? `in ${n} days` : `${-n} days ago`;
}

export function greeting(now: Date): string {
  const h = istParts(now).hours;
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

/** YYYY-MM-DD in IST (for <input type="date">) */
export function toDateInput(d: string | Date): string {
  const p = istParts(d);
  return `${p.year}-${String(p.month + 1).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

/** <input type="date"> value → ISO at 12:00 IST */
export function fromDateInput(v: string): string {
  return new Date(`${v}T12:00:00+05:30`).toISOString();
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${formatNumber(n)} ${n === 1 ? one : many}`;
}

export function initials(name: string): string {
  return name
    .replace(/&/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
}
