"use client";

import { CircleAlert, CircleCheck, Info, Table2, ChartColumn } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/* Insight note (Design.md §7)                                         */
/* ------------------------------------------------------------------ */

const NOTE_TONE = {
  info: { cls: "bg-info-bg text-info", icon: Info },
  warning: { cls: "bg-warning-bg text-warning", icon: CircleAlert },
  success: { cls: "bg-success-bg text-success", icon: CircleCheck },
} as const;

export type NoteTone = keyof typeof NOTE_TONE;

export function InsightNote({ tone = "info", children, className }: { tone?: NoteTone; children: ReactNode; className?: string }) {
  const t = NOTE_TONE[tone];
  return (
    <p className={cn("flex gap-2 rounded-lg px-3.5 py-3 text-[13px] leading-[19px]", t.cls, className)}>
      <t.icon className="mt-0.5 size-3.5 shrink-0" strokeWidth={1.75} aria-hidden />
      <span className="[&_b]:font-semibold">{children}</span>
    </p>
  );
}

/* ------------------------------------------------------------------ */
/* Legend                                                              */
/* ------------------------------------------------------------------ */

export interface LegendEntry {
  label: ReactNode;
  color: string;
  value?: ReactNode;
  pct?: ReactNode;
  /** "line" | "dash" | "dot" swatches for line charts */
  shape?: "box" | "line" | "dash" | "dot";
}

function Swatch({ color, shape = "box" }: { color: string; shape?: LegendEntry["shape"] }) {
  if (shape === "line") return <span className="h-0.5 w-3.5 rounded-full" style={{ background: color }} aria-hidden />;
  if (shape === "dash")
    return <span className="h-0 w-3.5 border-t-2 border-dashed" style={{ borderColor: color }} aria-hidden />;
  if (shape === "dot") return <span className="size-2.5 rounded-full" style={{ background: color }} aria-hidden />;
  return <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: color }} aria-hidden />;
}

/** Inline legend (series) */
export function Legend({ items, className }: { items: LegendEntry[]; className?: string }) {
  return (
    <ul className={cn("flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-ink-700", className)}>
      {items.map((it, i) => (
        <li key={i} className="inline-flex items-center gap-1.5">
          <Swatch color={it.color} shape={it.shape} />
          {it.label}
        </li>
      ))}
    </ul>
  );
}

/** Stacked legend with ₹ and % in tabular figures (split bars). */
export function ValueLegend({ items, className }: { items: LegendEntry[]; className?: string }) {
  return (
    <ul className={cn("flex flex-col gap-1.5 text-[13px]", className)}>
      {items.map((it, i) => (
        <li key={i} className="flex items-center gap-2">
          <Swatch color={it.color} shape={it.shape} />
          <span className="min-w-0 flex-1 truncate text-ink-700">{it.label}</span>
          {it.value !== undefined ? <span className="font-medium text-ink-950 tabular-nums">{it.value}</span> : null}
          {it.pct !== undefined ? <span className="w-12 text-right text-ink-500 tabular-nums">{it.pct}</span> : null}
        </li>
      ))}
    </ul>
  );
}

/* ------------------------------------------------------------------ */
/* Chart card with "View as table"                                     */
/* ------------------------------------------------------------------ */

export interface ChartTable {
  columns: { label: string; align?: "left" | "right" }[];
  rows: ReactNode[][];
}

export function ChartCard({
  title,
  subtitle,
  action,
  legend,
  note,
  table,
  children,
  className,
  bodyClassName,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  action?: ReactNode;
  legend?: ReactNode;
  note?: ReactNode;
  /** Same data as the chart; shown by the "View as table" toggle. */
  table?: ChartTable;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  const [asTable, setAsTable] = useState(false);
  const id = useId();
  return (
    <Card className={cn("flex min-w-0 flex-col", className)}>
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2 px-5 pt-5">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2 id={id} className="text-h2 text-ink-950">
            {title}
          </h2>
          {subtitle ? <p className="text-[13px] text-ink-500">{subtitle}</p> : null}
        </div>
        <div className="flex items-center gap-3">
          {legend && !asTable ? <div className="hidden sm:block">{legend}</div> : null}
          {action}
          {table ? (
            <button
              type="button"
              onClick={() => setAsTable((v) => !v)}
              aria-pressed={asTable}
              className="inline-flex size-8 items-center justify-center rounded-md text-ink-500 transition-colors hover:bg-ink-100 hover:text-ink-950"
              title={asTable ? "View as chart" : "View as table"}
              aria-label={asTable ? "View as chart" : "View as table"}
            >
              {asTable ? <ChartColumn className="size-4" strokeWidth={1.75} /> : <Table2 className="size-4" strokeWidth={1.75} />}
            </button>
          ) : null}
        </div>
      </div>
      {legend && !asTable ? <div className="px-5 pt-3 sm:hidden">{legend}</div> : null}
      <div className={cn("flex flex-1 flex-col gap-4 px-5 pt-4 pb-5", bodyClassName)}>
        {asTable && table ? <DataTableView table={table} labelledBy={id} /> : children}
        {note}
      </div>
    </Card>
  );
}

function DataTableView({ table, labelledBy }: { table: ChartTable; labelledBy: string }) {
  return (
    <div className="max-h-[360px] overflow-auto rounded-md border border-ink-200">
      <table className="w-full text-[13px]" aria-labelledby={labelledBy}>
        <thead className="sticky top-0 bg-ink-50">
          <tr>
            {table.columns.map((c, i) => (
              <th key={i} scope="col" className={cn("caption px-3 py-2 font-medium", c.align === "right" ? "text-right" : "text-left")}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((r, i) => (
            <tr key={i} className="border-t border-ink-100">
              {r.map((cell, j) => (
                <td key={j} className={cn("px-3 py-2 text-ink-700", table.columns[j]?.align === "right" && "text-right tabular-nums")}>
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

/* ------------------------------------------------------------------ */
/* Tooltip for in-house marks (hover and keyboard focus)               */
/* ------------------------------------------------------------------ */

export function Tip({
  label,
  children,
  className,
  side = "top",
}: {
  label: ReactNode;
  children: ReactNode;
  className?: string;
  side?: "top" | "bottom";
}) {
  return (
    <span tabIndex={0} className={cn("group/tip relative outline-none", className)}>
      {children}
      <span
        role="tooltip"
        className={cn(
          "pointer-events-none absolute left-1/2 z-20 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-ink-950 px-2 py-1 text-[12px] font-medium text-white shadow-md group-hover/tip:block group-focus-visible/tip:block",
          side === "top" ? "bottom-[calc(100%+6px)]" : "top-[calc(100%+6px)]",
        )}
      >
        {label}
      </span>
    </span>
  );
}
