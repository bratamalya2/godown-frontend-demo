import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Small share bar used in report tables. */
export function ShareBar({ value }: { value: number }) {
  return (
    <div className="flex items-center justify-end gap-2">
      <div className="h-1.5 w-12 rounded-full bg-ink-100">
        <div
          className="h-1.5 rounded-full bg-brand-600"
          style={{ width: `${Math.min(100, value * 100)}%` }}
        />
      </div>
      <span className="w-8 text-right text-[12px] text-ink-500 tabular-nums">
        {Math.round(value * 100)}%
      </span>
    </div>
  );
}

/** Plain report table (sticky-less, compact) with right-aligned numeric columns. */
export function ReportTable({
  columns,
  rows,
  label,
}: {
  columns: { label: string; align?: "left" | "right"; hideBelow?: "sm" | "md" }[];
  rows: { key: string; cells: ReactNode[] }[];
  label: string;
}) {
  const hide = (h?: "sm" | "md") =>
    h === "sm" ? "hidden sm:table-cell" : h === "md" ? "hidden md:table-cell" : "";
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-[14px]" aria-label={label}>
        <thead>
          <tr>
            {columns.map((c, i) => (
              <th
                key={i}
                scope="col"
                className={cn(
                  "bg-ink-50 px-4 py-2 caption whitespace-nowrap",
                  c.align === "right" ? "text-right" : "text-left",
                  hide(c.hideBelow),
                )}
              >
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className="border-t border-ink-100">
              {r.cells.map((cell, i) => (
                <td
                  key={i}
                  className={cn(
                    "px-4 py-2.5",
                    columns[i]?.align === "right" && "text-right tabular-nums",
                    hide(columns[i]?.hideBelow),
                  )}
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export const signedINR = (n: number, fmt: (x: number) => string) =>
  `${n >= 0 ? "+" : "−"}${fmt(Math.abs(n))}`;
