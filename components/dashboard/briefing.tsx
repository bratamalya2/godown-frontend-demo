"use client";

import { ChevronRight, CircleX, Clock, Package, ReceiptIndianRupee, Truck, TriangleAlert, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { BriefingIcon, BriefingItem, BriefingTone } from "@/lib/domain/insights";
import { cn } from "@/lib/utils";

const ICON: Record<BriefingIcon, LucideIcon> = {
  out: CircleX,
  late: Truck,
  money: ReceiptIndianRupee,
  risk: TriangleAlert,
  overstock: Package,
  supplier: Clock,
};

const TONE: Record<BriefingTone, string> = {
  danger: "bg-danger-bg text-danger",
  warning: "bg-warning-bg text-warning",
  info: "bg-info-bg text-info",
};

/** Design.md §7 Briefing strip: one bordered card, up to 3 equal cells, each a link. */
export function BriefingStrip({ items }: { items: BriefingItem[] }) {
  if (!items.length) return null;
  return (
    <section aria-label="Today's briefing" className="hidden overflow-hidden rounded-lg border border-ink-200 bg-white shadow-xs md:block">
      <ul className={cn("grid divide-ink-200 md:divide-x", items.length === 3 ? "md:grid-cols-3" : items.length === 2 ? "md:grid-cols-2" : "md:grid-cols-1")}>
        {items.map((b) => {
          const Icon = ICON[b.icon];
          return (
            <li key={b.key} className="min-w-0">
              <Link href={b.href} className="flex h-full gap-3.5 px-5 py-4 transition-colors hover:bg-ink-50">
                <span className={cn("inline-flex size-9 shrink-0 items-center justify-center rounded-md", TONE[b.tone])}>
                  <Icon className="size-[18px]" strokeWidth={1.75} aria-hidden />
                </span>
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-[14px] font-semibold text-ink-950">{b.title}</span>
                  <span className="text-[13px] leading-[19px] text-ink-500">{b.text}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

const MOBILE_TONE: Record<BriefingTone, string> = {
  danger: "border-danger/25 bg-danger-bg",
  warning: "border-warning-border bg-warning-bg",
  info: "border-info/20 bg-info-bg",
};

/** Mobile: only the top alert shows, with "1 of 3" to page through the rest. */
export function MobileBriefing({ items }: { items: BriefingItem[] }) {
  const [i, setI] = useState(0);
  if (!items.length) return null;
  const b = items[i % items.length]!;
  const Icon = ICON[b.icon];
  return (
    <section aria-label="Today's briefing" className={cn("rounded-lg border md:hidden", MOBILE_TONE[b.tone])}>
      <Link href={b.href} className="flex items-start gap-3 px-4 pt-4 pb-2">
        <span className={cn("inline-flex size-9 shrink-0 items-center justify-center rounded-md bg-white", TONE[b.tone].split(" ")[1])}>
          <Icon className="size-[18px]" strokeWidth={1.75} aria-hidden />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-[14px] font-semibold text-ink-950">{b.title}</span>
          <span className="text-[13px] leading-[19px] text-ink-700">{b.text}</span>
        </span>
        <ChevronRight className="mt-2 size-4 shrink-0 text-ink-400" aria-hidden />
      </Link>
      {items.length > 1 ? (
        <button
          type="button"
          onClick={() => setI((v) => (v + 1) % items.length)}
          className="mb-2 ml-[60px] inline-flex h-8 items-center text-[12px] text-ink-500 hover:text-ink-950"
          aria-label={`Alert ${(i % items.length) + 1} of ${items.length}. Show the next alert`}
        >
          {(i % items.length) + 1} of {items.length} alerts
        </button>
      ) : (
        <div className="h-2" />
      )}
    </section>
  );
}
