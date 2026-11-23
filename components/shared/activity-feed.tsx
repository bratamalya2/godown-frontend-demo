"use client";

import Link from "next/link";
import {
  ArrowLeftRight,
  Ban,
  CircleCheck,
  FileText,
  Package,
  PackagePlus,
  Pencil,
  ReceiptText,
  ShoppingCart,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import type { Activity, ActivityKind, InventoryState } from "@/lib/domain/types";
import { formatDateTime, formatINR0, formatRelative } from "@/lib/format";
import { cn } from "@/lib/utils";

const KIND: Record<ActivityKind, { icon: LucideIcon; cls: string }> = {
  so_created: { icon: FileText, cls: "bg-ink-100 text-neutral" },
  so_invoiced: { icon: ReceiptText, cls: "bg-info-bg text-info" },
  so_paid: { icon: CircleCheck, cls: "bg-success-bg text-success" },
  so_cancelled: { icon: Ban, cls: "bg-ink-100 text-neutral" },
  po_created: { icon: ShoppingCart, cls: "bg-ink-100 text-neutral" },
  po_received: { icon: Package, cls: "bg-brand-50 text-brand-700" },
  po_cancelled: { icon: Ban, cls: "bg-ink-100 text-neutral" },
  transfer: { icon: ArrowLeftRight, cls: "bg-info-bg text-info" },
  adjustment: { icon: Pencil, cls: "bg-ink-100 text-neutral" },
  item_low: { icon: TriangleAlert, cls: "bg-warning-bg text-warning" },
  item_created: { icon: PackagePlus, cls: "bg-brand-50 text-brand-700" },
};

export function activityHref(a: Activity): string | undefined {
  if (!a.refId) return undefined;
  switch (a.refType) {
    case "SO":
      return `/sales/${a.refId}`;
    case "PO":
      return `/purchases/${a.refId}`;
    case "TR":
      return `/transfers?q=${a.refId}`;
    case "ITEM":
      return `/stock/${a.refId}`;
    default:
      return undefined;
  }
}

/** Turn the message's document number (or item name) into a link. */
function linkify(a: Activity, s: InventoryState): ReactNode {
  const href = activityHref(a);
  if (!href || !a.refId) return a.message;
  const token = a.refType === "ITEM" ? s.items[a.refId]?.name : a.refId;
  if (!token) return a.message;
  const idx = a.message.indexOf(token);
  if (idx < 0) return a.message;
  const before = a.message.slice(0, idx);
  let after = a.message.slice(idx + token.length);
  // Highlight signed adjustment deltas like "by −3"
  let deltaNode: ReactNode = null;
  if (a.kind === "adjustment" && a.delta) {
    const m = after.match(/by ([−+]\d+)/);
    if (m) {
      const [full, d] = m;
      const at = after.indexOf(full);
      deltaNode = (
        <>
          {after.slice(0, at)}by{" "}
          <b className={cn("font-semibold", a.delta < 0 ? "text-danger" : "text-success")}>{d}</b>
          {after.slice(at + full.length)}
        </>
      );
      after = "";
    }
  }
  return (
    <>
      {before}
      <Link href={href} className={cn("text-brand-700 hover:text-brand-800", a.refType !== "ITEM" && "font-mono text-[13px] font-medium")}>
        {token}
      </Link>
      {deltaNode ?? after}
    </>
  );
}

export function ActivityFeed({
  entries,
  state,
  now,
  className,
}: {
  entries: Activity[];
  state: InventoryState;
  now: Date;
  className?: string;
}) {
  if (entries.length === 0) {
    return <p className="px-5 py-8 text-center text-small text-ink-500">No activity yet. Actions you take show up here.</p>;
  }
  return (
    <ol className={cn("flex flex-col", className)}>
      {entries.map((a) => {
        const k = KIND[a.kind];
        const Icon = k.icon;
        return (
          <li key={a.id} className="flex gap-3 py-2.5">
            <span className={cn("inline-flex size-8 shrink-0 items-center justify-center rounded-full", k.cls)}>
              <Icon className="size-4" strokeWidth={1.75} aria-hidden />
            </span>
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="text-[14px] text-ink-700">
                {linkify(a, state)}
                {a.amount !== undefined ? (
                  <>
                    {" "}
                    · <b className="font-semibold text-ink-950 tabular-nums">{formatINR0(a.amount)}</b>
                  </>
                ) : null}
              </span>
              <time dateTime={a.at} title={formatDateTime(a.at)} className="text-[12px] text-ink-500">
                {formatRelative(a.at, now)}
              </time>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
