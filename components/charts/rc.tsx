"use client";

/**
 * Recharts-based charts (Architecture.md §5). Loaded with next/dynamic from ./index so the
 * library only ships on Dashboard, Item detail and Reports.
 */
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  LabelList,
  Line,
  ReferenceArea,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from "recharts";
import type { NameType, ValueType } from "recharts/types/component/DefaultTooltipContent";
import type { ReactNode } from "react";
import { INK } from "./tokens";

const AXIS = { fontSize: 12, fill: INK[500] } as const;

function TipBox({ title, rows }: { title?: ReactNode; rows: { label: ReactNode; value: ReactNode; color?: string }[] }) {
  return (
    <div className="rounded-md bg-ink-950 px-2.5 py-1.5 text-[12px] text-white shadow-md">
      {title ? <div className="mb-0.5 font-medium text-white/80">{title}</div> : null}
      {rows.map((r, i) => (
        <div key={i} className="flex items-center gap-2">
          {r.color ? <span className="size-2 rounded-[2px]" style={{ background: r.color }} /> : null}
          <span>{r.label}</span>
          <span className="ml-auto pl-3 font-semibold tabular-nums">{r.value}</span>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Grouped bars — 2 series max                                         */
/* ------------------------------------------------------------------ */

export interface GroupedBarsProps {
  data: { label: string; tooltipLabel?: string; [k: string]: number | string | undefined }[];
  series: { key: string; name: string; color: string }[];
  formatAxis: (n: number) => string;
  formatValue: (n: number) => string;
  height?: number;
  label: string;
}

export function GroupedBars({ data, series, formatAxis, formatValue, height = 220, label }: GroupedBarsProps) {
  const max = Math.max(1, ...data.flatMap((d) => series.map((s) => Number(d[s.key] ?? 0))));
  return (
    <div role="img" aria-label={label} style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} barGap={4} barCategoryGap="28%" margin={{ top: 8, right: 4, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke={INK[200]} strokeDasharray="3 3" />
          <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={{ stroke: INK[200] }} />
          <YAxis
            tick={AXIS}
            tickLine={false}
            axisLine={false}
            width={48}
            ticks={[0, max / 2, max]}
            domain={[0, max]}
            tickFormatter={(v: number) => (v === 0 ? "0" : formatAxis(v))}
          />
          <Tooltip
            cursor={{ fill: INK[100] }}
            content={(p: TooltipContentProps<ValueType, NameType>) =>
              p.active && p.payload?.length ? (
                <TipBox
                  title={(p.payload[0]?.payload as { tooltipLabel?: string }).tooltipLabel ?? p.label}
                  rows={p.payload.map((x) => ({ label: x.name, value: formatValue(Number(x.value)), color: x.color }))}
                />
              ) : null
            }
          />
          {series.map((s) => (
            <Bar key={s.key} dataKey={s.key} name={s.name} fill={s.color} maxBarSize={18} radius={[4, 4, 0, 0]} isAnimationActive={false} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Single-series bars (units per week, etc.)                           */
/* ------------------------------------------------------------------ */

export function SimpleBars({
  data,
  color,
  formatValue,
  height = 150,
  label,
}: {
  data: { label: string; value: number; tooltipLabel?: string }[];
  color: string;
  formatValue: (n: number) => string;
  height?: number;
  label: string;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div role="img" aria-label={label} style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} barCategoryGap="40%" margin={{ top: 8, right: 4, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke={INK[200]} strokeDasharray="3 3" />
          <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={{ stroke: INK[200] }} />
          <YAxis tick={AXIS} tickLine={false} axisLine={false} width={28} ticks={[0, Math.round(max / 2), max]} domain={[0, max]} allowDecimals={false} />
          <Tooltip
            cursor={{ fill: INK[100] }}
            content={(p: TooltipContentProps<ValueType, NameType>) =>
              p.active && p.payload?.length ? (
                <TipBox
                  title={(p.payload[0]?.payload as { tooltipLabel?: string }).tooltipLabel ?? p.label}
                  rows={[{ label: "Sold", value: formatValue(Number(p.payload[0]!.value)) }]}
                />
              ) : null
            }
          />
          <Bar dataKey="value" fill={color} maxBarSize={22} radius={[4, 4, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Step line — stock level, reorder-point band, events, projection     */
/* ------------------------------------------------------------------ */

export interface StepLineProps {
  points: { label: string; qty: number; tooltipLabel: string }[];
  reorderPoint: number;
  events: { index: number; label: string }[];
  /** dashed projection on the last point: expected delivery */
  projection?: { qty: number; label: string };
  height?: number;
  label: string;
}

export function StepLine({ points, reorderPoint, events, projection, height = 240, label }: StepLineProps) {
  const data = points.map((p, i) => ({ ...p, i }));
  const last = data.length - 1;
  const top = Math.max(reorderPoint * 2, projection ? data[last]!.qty + projection.qty : 0, ...data.map((d) => d.qty));
  const yMax = Math.ceil(top / 10) * 10 || 10;
  const ticks = data.map((d) => d.i).filter((i) => i % 14 === 0 || i === last);
  if (projection) data.push({ label: "", qty: data[last]!.qty + projection.qty, tooltipLabel: projection.label, i: last + 1 } as (typeof data)[number]);
  return (
    <div role="img" aria-label={label} style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 22, right: 12, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="step-fill" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="#0d9488" stopOpacity={0.14} />
              <stop offset="1" stopColor="#0d9488" stopOpacity={0.04} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke={INK[200]} strokeDasharray="3 3" />
          <ReferenceArea y1={0} y2={reorderPoint} fill="#fffbeb" fillOpacity={1} ifOverflow="hidden" />
          <XAxis
            dataKey="i"
            type="number"
            domain={[0, projection ? last + 1 : last]}
            ticks={ticks}
            tickFormatter={(i: number) => data[i]?.label ?? ""}
            tick={AXIS}
            tickLine={false}
            axisLine={{ stroke: INK[200] }}
          />
          <YAxis tick={AXIS} tickLine={false} axisLine={false} width={28} domain={[0, yMax]} ticks={[0, yMax / 2, yMax]} />
          <ReferenceLine
            y={reorderPoint}
            stroke="#d97706"
            strokeDasharray="5 4"
            label={{ value: `Reorder point · ${reorderPoint}`, position: "insideTopLeft", fontSize: 12, fill: "#b45309" }}
          />
          <Tooltip
            cursor={{ stroke: INK[400], strokeDasharray: "3 3" }}
            content={(p: TooltipContentProps<ValueType, NameType>) => {
              const row = p.payload?.[0]?.payload as { tooltipLabel: string; qty: number } | undefined;
              return p.active && row ? <TipBox title={row.tooltipLabel} rows={[{ label: "In stock", value: row.qty }]} /> : null;
            }}
          />
          <Line
            dataKey={(d: { i: number; qty: number }) => (d.i <= last ? d.qty : null)}
            type="stepAfter"
            stroke="#0d9488"
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
            name="Stock"
          />
          {events.map((e) => (
            <ReferenceDot
              key={e.index}
              x={e.index}
              y={data[e.index]?.qty ?? 0}
              r={5}
              fill="#16a34a"
              stroke="#fff"
              strokeWidth={2}
              label={{ value: e.label, position: "top", fontSize: 11, fill: INK[700] }}
            />
          ))}
          {projection ? (
            <>
              <ReferenceLine
                segment={[
                  { x: last, y: data[last]!.qty },
                  { x: last + 1, y: data[last]!.qty + projection.qty },
                ]}
                stroke="#0d9488"
                strokeDasharray="4 4"
                strokeWidth={2}
              />
              <ReferenceDot
                x={last + 1}
                y={data[last]!.qty + projection.qty}
                r={5}
                fill="#fff"
                stroke="#0d9488"
                strokeWidth={2}
                strokeDasharray="2 2"
                label={{ value: projection.label, position: "insideTopRight", fontSize: 11, fill: INK[950], fontWeight: 600, dy: -16 }}
              />
            </>
          ) : null}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Waterfall — stacked bar with an invisible base, values on every bar */
/* ------------------------------------------------------------------ */

export interface WaterfallStep {
  label: string;
  /** signed change, or the absolute total for kind "total" */
  value: number;
  kind: "total" | "up" | "down";
  color: string;
}

export function Waterfall({
  steps,
  axisStart,
  formatValue,
  height = 240,
  label,
}: {
  steps: WaterfallStep[];
  axisStart: number;
  formatValue: (n: number, signed: boolean) => string;
  height?: number;
  label: string;
}) {
  let running = 0;
  const data = steps.map((s) => {
    let base: number;
    let size: number;
    if (s.kind === "total") {
      base = axisStart;
      size = s.value - axisStart;
      running = s.value;
    } else if (s.kind === "up") {
      base = running;
      size = s.value;
      running += s.value;
    } else {
      running -= Math.abs(s.value);
      base = running;
      size = Math.abs(s.value);
    }
    return {
      label: s.label,
      base: base - axisStart,
      size: Math.max(size, (running || 1) * 0.0015),
      color: s.color,
      text: s.kind === "total" ? formatValue(s.value, false) : formatValue(s.kind === "up" ? s.value : -Math.abs(s.value), true),
    };
  });
  const top = Math.max(...data.map((d) => d.base + d.size));
  return (
    <div role="img" aria-label={label} style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} barCategoryGap="22%" margin={{ top: 24, right: 4, bottom: 0, left: 4 }}>
          <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={{ stroke: INK[200] }} interval={0} />
          <YAxis hide domain={[0, top * 1.12]} />
          <Tooltip
            cursor={{ fill: INK[100] }}
            content={(p: TooltipContentProps<ValueType, NameType>) => {
              const row = p.payload?.[0]?.payload as { label: string; text: string } | undefined;
              return p.active && row ? <TipBox rows={[{ label: row.label, value: row.text }]} /> : null;
            }}
          />
          <Bar dataKey="base" stackId="w" fill="transparent" isAnimationActive={false} />
          <Bar dataKey="size" stackId="w" maxBarSize={76} radius={[3, 3, 3, 3]} isAnimationActive={false}>
            {data.map((d, i) => (
              <Cell key={i} fill={d.color} />
            ))}
            <LabelList dataKey="text" position="top" style={{ fontSize: 12, fontWeight: 600, fill: INK[950] }} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Pareto — ranked bars, running-total line, 70% reference              */
/* ------------------------------------------------------------------ */

export function Pareto({
  rows,
  colors,
  formatValue,
  height = 220,
  label,
}: {
  rows: { name: string; share: number; cumulative: number; cls: "A" | "B" | "C"; value: number }[];
  colors: Record<"A" | "B" | "C", string>;
  formatValue: (n: number) => string;
  height?: number;
  label: string;
}) {
  const data = rows.map((r, i) => ({ ...r, i, sharePct: r.share * 100, cumPct: r.cumulative * 100 }));
  const maxShare = Math.max(...data.map((d) => d.sharePct));
  // the bar scale is stretched so the tallest bar reaches ~60% of the height; the line uses its own 0–100 scale
  return (
    <div role="img" aria-label={label} style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} barCategoryGap={2} margin={{ top: 8, right: 4, bottom: 0, left: 4 }}>
          <XAxis dataKey="name" hide />
          <YAxis yAxisId="bars" hide domain={[0, maxShare / 0.62]} />
          <YAxis yAxisId="cum" hide domain={[0, 102]} />
          <ReferenceLine
            yAxisId="cum"
            y={70}
            stroke={INK[400]}
            strokeDasharray="4 4"
            label={{ value: "70% line", position: "insideTopRight", fontSize: 11, fill: INK[500] }}
          />
          <Tooltip
            cursor={{ fill: INK[100] }}
            content={(p: TooltipContentProps<ValueType, NameType>) => {
              const r = p.payload?.[0]?.payload as (typeof data)[number] | undefined;
              return p.active && r ? (
                <TipBox
                  title={`${r.name} · Class ${r.cls}`}
                  rows={[
                    { label: "Sales, 90 days", value: formatValue(r.value) },
                    { label: "Share", value: `${r.sharePct.toFixed(1)}%` },
                    { label: "Running total", value: `${r.cumPct.toFixed(1)}%` },
                  ]}
                />
              ) : null
            }}
          />
          <Bar yAxisId="bars" dataKey="sharePct" isAnimationActive={false} radius={[2, 2, 0, 0]}>
            {data.map((d) => (
              <Cell key={d.i} fill={colors[d.cls]} />
            ))}
          </Bar>
          <Line yAxisId="cum" dataKey="cumPct" type="monotone" stroke={INK[950]} strokeWidth={1.75} dot={false} isAnimationActive={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
