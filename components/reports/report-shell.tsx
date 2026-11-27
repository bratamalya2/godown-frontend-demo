"use client";

import * as Popover from "@radix-ui/react-popover";
import {
  Calendar,
  Download,
  Package,
  Printer,
  ReceiptText,
  ShoppingCart,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Page, PageHeader } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { addDays } from "@/lib/domain/dates";
import type { DateRange } from "@/lib/domain/selectors";
import { toDateInput } from "@/lib/format";
import { useNow } from "@/lib/hooks/use-now";
import { useUrlFilters } from "@/lib/hooks/use-url-filters";
import { cn } from "@/lib/utils";
import { REPORT_PRESETS, parsePreset, resolveReportRange, type ReportPreset } from "./range";

export type ReportTab = "sales" | "stock" | "purchases";

const TABS: { key: ReportTab; label: string; href: string; icon: LucideIcon }[] = [
  { key: "sales", label: "Sales", href: "/reports", icon: ReceiptText },
  { key: "stock", label: "Stock", href: "/reports/stock", icon: Package },
  { key: "purchases", label: "Purchases", href: "/reports/purchases", icon: ShoppingCart },
];

/** Range from the URL (`range`, `from`, `to`), with a per-tab default. */
export function useReportRange(fallback: ReportPreset) {
  const now = useNow();
  const { get, set, query } = useUrlFilters();
  const preset = parsePreset(get("range"), fallback);
  const from = get("from");
  const to = get("to");
  const { range, compare } = resolveReportRange(preset, now, { from, to });
  return { now, preset, from, to, range, compare, set, query };
}

function RangeControl({
  preset,
  from,
  to,
  now,
  onChange,
}: {
  preset: ReportPreset;
  from: string;
  to: string;
  now: Date;
  onChange: (v: { range: string | null; from: string | null; to: string | null }) => void;
}) {
  const [open, setOpen] = useState(false);
  const [cFrom, setCFrom] = useState(from || toDateInput(addDays(now, -30)));
  const [cTo, setCTo] = useState(to || toDateInput(now));
  const btn = (on: boolean) =>
    cn(
      "inline-flex h-8 items-center gap-1.5 rounded-[6px] px-3 text-[13px] font-medium whitespace-nowrap transition-colors",
      on ? "bg-white text-ink-950 shadow-xs" : "text-ink-500 hover:text-ink-950",
    );
  return (
    <div
      role="group"
      aria-label="Date range"
      className="inline-flex flex-wrap rounded-md bg-ink-100 p-0.5"
    >
      {REPORT_PRESETS.map((p) => (
        <button
          key={p.key}
          type="button"
          aria-pressed={preset === p.key}
          onClick={() => onChange({ range: p.key, from: null, to: null })}
          className={btn(preset === p.key)}
        >
          {p.label}
        </button>
      ))}
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger aria-pressed={preset === "custom"} className={btn(preset === "custom")}>
          <Calendar className="size-3.5" aria-hidden />
          Custom
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            align="end"
            sideOffset={6}
            className="z-50 w-[280px] rounded-lg border border-ink-200 bg-white p-3 shadow-md"
          >
            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1 text-[12px] text-ink-500">
                From
                <input
                  type="date"
                  value={cFrom}
                  onChange={(e) => setCFrom(e.target.value)}
                  className="h-9 rounded-md border border-ink-200 px-2 text-[13px] text-ink-950"
                />
              </label>
              <label className="flex flex-col gap-1 text-[12px] text-ink-500">
                To
                <input
                  type="date"
                  value={cTo}
                  onChange={(e) => setCTo(e.target.value)}
                  className="h-9 rounded-md border border-ink-200 px-2 text-[13px] text-ink-950"
                />
              </label>
            </div>
            <Button
              size="sm"
              variant="primary"
              className="mt-3 w-full"
              disabled={!cFrom || !cTo || cFrom > cTo}
              onClick={() => {
                onChange({ range: "custom", from: cFrom, to: cTo });
                setOpen(false);
              }}
            >
              Apply
            </Button>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}

export function ReportShell({
  tab,
  description,
  onExport,
  rangeState,
  children,
  banner,
}: {
  tab: ReportTab;
  description: ReactNode;
  onExport: () => void;
  rangeState: ReturnType<typeof useReportRange>;
  children: ReactNode;
  banner?: ReactNode;
}) {
  const { preset, from, to, now, set } = rangeState;
  // carry the chosen range across tabs
  const keep = new URLSearchParams();
  for (const k of ["range", "from", "to"]) {
    const v = rangeState.query ? new URLSearchParams(rangeState.query).get(k) : null;
    if (v) keep.set(k, v);
  }
  const qs = keep.toString();
  return (
    <Page>
      <PageHeader
        title="Reports"
        description={description}
        actions={
          <>
            <Button onClick={() => window.print()} className="no-print">
              <Printer className="size-4" aria-hidden />
              Print
            </Button>
            <Button onClick={onExport} className="no-print">
              <Download className="size-4" aria-hidden />
              Export CSV
            </Button>
          </>
        }
      />
      <div className="no-print flex flex-wrap items-end justify-between gap-x-4 gap-y-2 border-b border-ink-200">
        <nav aria-label="Report" className="flex gap-6 overflow-x-auto [scrollbar-width:none]">
          {TABS.map((t) => {
            const on = t.key === tab;
            return (
              <Link
                key={t.key}
                href={qs ? `${t.href}?${qs}` : t.href}
                aria-current={on ? "page" : undefined}
                className={cn(
                  "-mb-px inline-flex h-11 shrink-0 items-center gap-1.5 border-b-2 px-0.5 text-[14px] font-medium whitespace-nowrap transition-colors",
                  on
                    ? "border-brand-700 text-ink-950"
                    : "border-transparent text-ink-500 hover:text-ink-950",
                )}
              >
                <t.icon className="size-4" strokeWidth={1.75} aria-hidden />
                {t.label}
              </Link>
            );
          })}
        </nav>
        <div className="pb-2">
          <RangeControl preset={preset} from={from} to={to} now={now} onChange={(v) => set(v)} />
        </div>
      </div>
      {banner}
      {children}
    </Page>
  );
}

/** KPI tile for report headers (caption → value → note). */
export function ReportKpi({
  label,
  value,
  sub,
  tone,
  alert,
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  tone?: "success" | "danger" | "warning";
  alert?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-1.5 rounded-lg border bg-white px-5 py-4 shadow-xs",
        alert ? "border-danger/30" : "border-ink-200",
      )}
    >
      <span className="caption">{label}</span>
      <span className="text-[26px] leading-8 font-semibold tracking-[-0.01em] text-ink-950 tabular-nums">
        {value}
      </span>
      {sub ? (
        <span
          className={cn(
            "text-small",
            tone === "success"
              ? "text-success"
              : tone === "danger"
                ? "text-danger"
                : tone === "warning"
                  ? "text-warning"
                  : "text-ink-500",
          )}
        >
          {sub}
        </span>
      ) : null}
    </div>
  );
}

export type { DateRange };
