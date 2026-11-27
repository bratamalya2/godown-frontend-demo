import type { Category, HealthStatus } from "@/lib/domain/types";

/** Design.md §8.2 / §8.5 — hex values for SVG and Recharts marks (mirrors the @theme tokens). */
export const CATEGORY_COLOR: Record<Category, string> = {
  Cookware: "#0d9488",
  Appliances: "#f47230",
  Storage: "#6366f1",
  Tableware: "#ee7fac",
  Cleaning: "#257de0",
};

export const GODOWN_COLOR: Record<string, string> = {
  bhw: "#0d9488",
  and: "#6366f1",
};
export const godownColor = (id: string, index = 0) => GODOWN_COLOR[id] ?? (index % 2 ? "#6366f1" : "#0d9488");

export const SERIES = {
  sales: "#0d9488",
  purchases: "#6366f1",
  prev: "#cbd5e1",
} as const;

export const SEQ = ["#f0fdfa", "#ccfbf1", "#99f6e4", "#5eead4", "#2dd4bf", "#0f766e"] as const;

export const STATUS_COLOR = {
  good: "#16a34a",
  warn: "#f59e0b",
  bad: "#e11d48",
  info: "#2563eb",
} as const;

export const HEALTH_COLOR: Record<HealthStatus, string> = {
  healthy: STATUS_COLOR.good,
  overstock: STATUS_COLOR.info,
  low: STATUS_COLOR.warn,
  out: STATUS_COLOR.bad,
};

export const INK = {
  950: "#0b1220",
  700: "#334155",
  500: "#64748b",
  400: "#94a3b8",
  200: "#e2e8f0",
  100: "#f1f5f9",
} as const;
