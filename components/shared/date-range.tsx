"use client";

import * as Popover from "@radix-ui/react-popover";
import { Calendar, ChevronDown } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { addDays } from "@/lib/domain/dates";
import { resolveRange, type DateRange, type RangePreset } from "@/lib/domain/selectors";
import { formatDate, formatShortDate, toDateInput } from "@/lib/format";
import { cn } from "@/lib/utils";

export const PRESETS: { key: RangePreset; label: string }[] = [
  { key: "this-month", label: "This month" },
  { key: "last-month", label: "Last month" },
  { key: "last-30", label: "Last 30 days" },
  { key: "custom", label: "Custom" },
];

export function rangeLabel(r: DateRange): string {
  const end = addDays(r.to, -1);
  return `${formatShortDate(r.from)} – ${formatDate(end)}`;
}

/** Resolve list date-filter params (`range`, `from`, `to`) into a range, or null for "all time". */
export function rangeFromParams(range: string, from: string, to: string, now: Date): DateRange | null {
  if (!range || range === "all") return null;
  return resolveRange(range as RangePreset, now, { from, to }).range;
}

/** List filter: "Date: All time ▾" with presets and a custom from/to. */
export function DateRangeFilter({
  range,
  from,
  to,
  now,
  onChange,
}: {
  range: string;
  from: string;
  to: string;
  now: Date;
  onChange: (v: { range: string | null; from: string | null; to: string | null }) => void;
}) {
  const [open, setOpen] = useState(false);
  const [cFrom, setCFrom] = useState(from || toDateInput(addDays(now, -30)));
  const [cTo, setCTo] = useState(to || toDateInput(now));
  const resolved = rangeFromParams(range, from, to, now);
  const active = !!resolved;
  const label = resolved ? (range === "custom" ? rangeLabel(resolved) : PRESETS.find((p) => p.key === range)?.label) : "All time";

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        className={cn(
          "inline-flex h-9 items-center gap-1.5 rounded-md border bg-white px-3 text-[14px] font-medium whitespace-nowrap hover:bg-ink-50",
          active ? "border-brand-700 text-brand-800" : "border-ink-200 text-ink-950",
        )}
      >
        <Calendar className={cn("size-4", active ? "text-brand-700" : "text-ink-500")} aria-hidden />
        <span className={active ? "text-brand-700" : "text-ink-500"}>Date:</span> {label}
        <ChevronDown className="size-4 text-ink-500" aria-hidden />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={6}
          className="z-50 w-[280px] rounded-lg border border-ink-200 bg-white p-2 shadow-md data-[state=open]:animate-fade-in"
        >
          <div className="flex flex-col">
            {[{ key: "all", label: "All time" }, ...PRESETS.filter((p) => p.key !== "custom")].map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => {
                  onChange({ range: p.key === "all" ? null : p.key, from: null, to: null });
                  setOpen(false);
                }}
                className={cn(
                  "flex h-9 items-center rounded-md px-2.5 text-left text-[14px] hover:bg-ink-100",
                  (range || "all") === p.key ? "font-medium text-brand-700" : "text-ink-700",
                )}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="mt-2 flex flex-col gap-2 border-t border-ink-100 px-1 pt-3">
            <span className="caption">Custom range</span>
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
              disabled={!cFrom || !cTo || cFrom > cTo}
              onClick={() => {
                onChange({ range: "custom", from: cFrom, to: cTo });
                setOpen(false);
              }}
            >
              Apply
            </Button>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
