"use client";

/**
 * In-house charts (Architecture.md §5): small enough that SVG/flex beats a library.
 * Sparkline · StackedBar · Donut · Heatmap · TargetBars · Timeline · TransferFlow.
 */
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useId, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Tip, ValueLegend, type LegendEntry } from "./chart-card";
import { INK, SEQ } from "./tokens";

/* ------------------------------------------------------------------ */
/* Sparkline — 8 points, no axes, last point dotted                    */
/* ------------------------------------------------------------------ */

export function Sparkline({
  values,
  color = "#0d9488",
  width = 72,
  height = 24,
  label,
  className,
}: {
  values: number[];
  color?: string;
  width?: number;
  height?: number;
  label: string;
  className?: string;
}) {
  const gid = useId().replace(/:/g, "");
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pad = 3;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * (width - pad * 2) + pad, height - pad - ((v - min) / span) * (height - pad * 2)] as const);
  const line = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
  const solid = pts.slice(0, -1).map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
  const [lx, ly] = pts[pts.length - 1]!;
  const [px, py] = pts[pts.length - 2]!;
  const area = `${line} L${lx.toFixed(1)},${height} L${pts[0]![0].toFixed(1)},${height} Z`;
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} className={cn("shrink-0 overflow-visible", className)}>
      <defs>
        <linearGradient id={gid} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity="0.18" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${gid})`} />
      <path d={solid} fill="none" stroke={color} strokeWidth={1.75} strokeLinejoin="round" strokeLinecap="round" />
      <path d={`M${px},${py} L${lx},${ly}`} fill="none" stroke={color} strokeWidth={1.75} strokeDasharray="2 2.5" strokeLinecap="round" />
      <circle cx={lx} cy={ly} r={2.5} fill={color} />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* 100% stacked bar with 2 px gaps (+ optional ₹/% legend)             */
/* ------------------------------------------------------------------ */

export interface Segment {
  key: string;
  label: string;
  value: number;
  color: string;
  href?: string;
  /** shown in the tooltip and legend instead of the raw value */
  display?: ReactNode;
}

export function StackedBar({
  segments,
  label,
  height = 10,
  legend = false,
  format = (n) => String(n),
  className,
}: {
  segments: Segment[];
  label: string;
  height?: number;
  legend?: boolean;
  format?: (n: number) => string;
  className?: string;
}) {
  const total = segments.reduce((a, s) => a + s.value, 0) || 1;
  const visible = segments.filter((s) => s.value > 0);
  const pct = (v: number) => `${((v / total) * 100).toFixed(1)}%`;
  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <div role="img" aria-label={label} className="flex w-full gap-[2px]" style={{ height }}>
        {visible.map((s, i) => {
          const bar = (
            <span
              className={cn("block h-full", i === 0 && "rounded-l-[3px]", i === visible.length - 1 && "rounded-r-[3px]")}
              style={{ background: s.color }}
            />
          );
          const text = typeof s.display === "string" ? s.display : format(s.value);
          return (
            <span key={s.key} className="block h-full min-w-[3px]" style={{ flex: `${s.value} 1 0%` }}>
              <Tip label={`${s.label}: ${text} · ${pct(s.value)}`} className="block h-full">
                {s.href ? (
                  <Link href={s.href} className="block h-full" tabIndex={-1}>
                    {bar}
                  </Link>
                ) : (
                  bar
                )}
              </Tip>
            </span>
          );
        })}
      </div>
      {legend ? (
        <ValueLegend
          items={segments.map<LegendEntry>((s) => ({
            label: s.href ? (
              <Link href={s.href} className="hover:text-brand-700 hover:underline">
                {s.label}
              </Link>
            ) : (
              s.label
            ),
            color: s.color,
            value: s.display ?? format(s.value),
            pct: pct(s.value),
          }))}
        />
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Donut (≤ 4 segments) with the total in the centre                   */
/* ------------------------------------------------------------------ */

export function Donut({
  segments,
  total,
  centerLabel,
  size = 128,
  thickness = 16,
  label,
}: {
  segments: { key: string; value: number; color: string; label: string }[];
  total?: number;
  centerLabel: string;
  size?: number;
  thickness?: number;
  label: string;
}) {
  const sum = segments.reduce((a, s) => a + s.value, 0) || 1;
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  const gap = segments.filter((s) => s.value > 0).length > 1 ? 2 : 0;
  let offset = 0;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={INK[100]} strokeWidth={thickness} />
        {segments.map((s) => {
          if (s.value <= 0) return null;
          const len = (s.value / sum) * c;
          const el = (
            <circle
              key={s.key}
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke={s.color}
              strokeWidth={thickness}
              strokeDasharray={`${Math.max(0, len - gap)} ${c}`}
              strokeDashoffset={-offset}
            >
              <title>{`${s.label}: ${s.value}`}</title>
            </circle>
          );
          offset += len;
          return el;
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-[26px] leading-8 font-semibold text-ink-950 tabular-nums">{total ?? sum}</span>
        <span className="text-[12px] text-ink-500">{centerLabel}</span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Heatmap (weekday × week), one-hue ramp, value in every cell         */
/* ------------------------------------------------------------------ */

export function Heatmap({
  rows,
  columns,
  format,
  label,
  tooltip,
}: {
  rows: { label: string; values: number[] }[];
  columns: string[];
  format: (n: number) => string;
  label: string;
  tooltip?: (row: number, col: number, v: number) => string;
}) {
  const max = Math.max(1, ...rows.flatMap((r) => r.values));
  const step = (v: number) => (v <= 0 ? 0 : Math.min(5, Math.floor((v / max) * 5.999)));
  return (
    <div role="img" aria-label={label} className="overflow-x-auto">
      <table className="w-full min-w-[520px] border-separate border-spacing-[3px] text-[12px]">
        <thead>
          <tr>
            <th className="w-16" />
            {columns.map((c) => (
              <th key={c} scope="col" className="pb-1 text-center font-medium text-ink-500">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, ri) => (
            <tr key={r.label}>
              <th scope="row" className="pr-2 text-left font-normal whitespace-nowrap text-ink-500">
                {r.label}
              </th>
              {r.values.map((v, ci) => {
                const s = step(v);
                return (
                  <td key={ci} className="p-0">
                    <Tip label={tooltip ? tooltip(ri, ci, v) : format(v)} className="block">
                      <span
                        className={cn(
                          "flex h-9 items-center justify-center rounded-[4px] tabular-nums",
                          s === 5 ? "font-medium text-white" : "text-ink-700",
                          v <= 0 && "text-ink-400",
                        )}
                        style={{ background: v <= 0 ? INK[100] : SEQ[s] }}
                      >
                        {v <= 0 ? "–" : format(v)}
                      </span>
                    </Tip>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Target bars — one bar per row, 2 px ink-950 target tick             */
/* ------------------------------------------------------------------ */

export interface TargetRow {
  key: string;
  label: ReactNode;
  sub?: ReactNode;
  value: number;
  /** 0–1 position of the bar */
  fraction: number;
  color: string;
  display: ReactNode;
  href?: string;
}

export function TargetBars({
  rows,
  target,
  targetLabel,
  label,
}: {
  rows: TargetRow[];
  /** 0–1 */
  target?: number;
  targetLabel?: string;
  label: string;
}) {
  return (
    <ul role="list" aria-label={label} className="flex flex-col gap-3">
      {rows.map((r) => (
        <li key={r.key} className="grid grid-cols-[minmax(0,9rem)_1fr_auto] items-center gap-3 text-[13px]">
          <span className="min-w-0">
            <span className="block truncate text-ink-950">
              {r.href ? (
                <Link href={r.href} className="hover:text-brand-700 hover:underline">
                  {r.label}
                </Link>
              ) : (
                r.label
              )}
            </span>
            {r.sub ? <span className="block truncate text-[12px] text-ink-500">{r.sub}</span> : null}
          </span>
          <span className="relative h-2.5 rounded-full bg-ink-100">
            <span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${Math.max(0, Math.min(1, r.fraction)) * 100}%`, background: r.color }} />
            {target !== undefined ? (
              <span
                className="absolute -top-1 h-[18px] w-[2px] rounded-full bg-ink-950"
                style={{ left: `calc(${target * 100}% - 1px)` }}
                title={targetLabel}
                aria-hidden
              />
            ) : null}
          </span>
          <span className="min-w-12 text-right font-medium text-ink-950 tabular-nums">{r.display}</span>
        </li>
      ))}
    </ul>
  );
}

/* ------------------------------------------------------------------ */
/* Timeline — day grid, "Today" line, one marker per PO                 */
/* ------------------------------------------------------------------ */

export interface TimelineMarker {
  key: string;
  day: number;
  label: string;
  sub: string;
  tone: "late" | "due" | "upcoming";
  href?: string;
}

const MARKER_TONE = {
  late: "border-danger bg-danger-bg text-danger",
  due: "border-warning-fill bg-warning-bg text-warning",
  upcoming: "border-brand-600 bg-brand-50 text-brand-700",
} as const;

export function Timeline({
  days,
  todayIndex,
  markers,
  label,
}: {
  /** labels for each day column */
  days: { label: string; weekend?: boolean }[];
  todayIndex: number;
  markers: TimelineMarker[];
  label: string;
}) {
  const n = days.length;
  const pos = (i: number) => `${((i + 0.5) / n) * 100}%`;
  // stack markers that share a day
  const lanes = new Map<number, number>();
  const placed = markers.map((m) => {
    const lane = lanes.get(m.day) ?? 0;
    lanes.set(m.day, lane + 1);
    return { ...m, lane };
  });
  const laneCount = Math.max(1, ...[...lanes.values()]);
  return (
    <div role="img" aria-label={label} className="overflow-x-auto">
      <div className="relative min-w-[560px]">
        <div className="relative" style={{ height: 24 + laneCount * 46 }}>
          {days.map((d, i) => (
            <span
              key={i}
              className={cn("absolute top-0 bottom-0 border-l border-dashed border-ink-200", d.weekend && "bg-ink-50")}
              style={{ left: `${(i / n) * 100}%`, width: `${100 / n}%` }}
            />
          ))}
          <span className="absolute top-0 bottom-0 w-px bg-ink-950" style={{ left: pos(todayIndex) }}>
            <span className="absolute -top-0.5 left-1 rounded bg-ink-950 px-1 text-[11px] leading-4 font-medium text-white">Today</span>
          </span>
          {placed.map((m) => {
            const inner = (
              <span className={cn("flex flex-col rounded-md border px-2 py-1 text-[12px] leading-4 whitespace-nowrap shadow-xs", MARKER_TONE[m.tone])}>
                <span className="font-semibold">{m.label}</span>
                <span className="opacity-90">{m.sub}</span>
              </span>
            );
            const style = { left: pos(m.day), top: 22 + m.lane * 46 };
            return m.href ? (
              <Link key={m.key} href={m.href} className="absolute -translate-x-1/2 hover:z-10" style={style}>
                {inner}
              </Link>
            ) : (
              <span key={m.key} className="absolute -translate-x-1/2" style={style}>
                {inner}
              </span>
            );
          })}
        </div>
        <div className="mt-1 grid text-[11px] text-ink-500" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
          {days.map((d, i) => (
            <span key={i} className={cn("text-center tabular-nums", i === todayIndex && "font-semibold text-ink-950")}>
              {d.label}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Transfer flow — two godown boxes, arrows sized by units              */
/* ------------------------------------------------------------------ */

export function TransferFlow({
  left,
  right,
  forward,
  back,
  label,
}: {
  left: { name: string; sub: string; color: string };
  right: { name: string; sub: string; color: string };
  forward: { units: number; value: string; count: number };
  back: { units: number; value: string; count: number };
  label: string;
}) {
  const max = Math.max(1, forward.units, back.units);
  const w = (u: number) => Math.max(2, Math.round((u / max) * 14));
  const Box = ({ g }: { g: typeof left }) => (
    <div className="flex min-w-0 flex-col rounded-lg border border-ink-200 bg-white px-4 py-3" style={{ borderTop: `3px solid ${g.color}` }}>
      <span className="font-semibold text-ink-950">{g.name}</span>
      <span className="text-[12px] text-ink-500">{g.sub}</span>
    </div>
  );
  const Arrow = ({ units, value, count, dir }: { units: number; value: string; count: number; dir: "right" | "left" }) => (
    <div className="flex flex-col items-center gap-1">
      <span className="text-[13px] font-semibold text-ink-950 tabular-nums">
        {units} units · {value}
      </span>
      <span className={cn("flex w-full items-center", dir === "left" && "flex-row-reverse")}>
        <span className="flex-1 rounded-full bg-ink-400" style={{ height: w(units) }} />
        <ArrowRight className={cn("-mx-1 size-5 shrink-0 text-ink-400", dir === "left" && "rotate-180")} strokeWidth={2.25} aria-hidden />
      </span>
      <span className="text-[12px] text-ink-500">
        {count} {count === 1 ? "transfer" : "transfers"}
      </span>
    </div>
  );
  return (
    <div role="img" aria-label={label} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_minmax(0,1fr)] items-center gap-3">
      <Box g={left} />
      <div className="flex flex-col gap-3">
        <Arrow {...forward} dir="right" />
        <Arrow {...back} dir="left" />
      </div>
      <Box g={right} />
    </div>
  );
}
