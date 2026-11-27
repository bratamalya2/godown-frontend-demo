"use client";

import { ChevronRight, CircleCheck, CircleX, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { Badge, ClassBadge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState, StockLevelBar, coverTone, formatCover } from "@/components/ui/misc";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ReorderRow, RowNoteTone } from "./data";

const NOTE: Record<RowNoteTone, string> = {
  success: "text-success",
  danger: "text-danger",
  warning: "text-warning",
  muted: "text-ink-500",
};

const COVER_TEXT = { danger: "text-danger", warning: "text-warning", info: "text-info", success: "text-ink-950", neutral: "text-ink-950" } as const;

function Action({ r, size = "sm" }: { r: ReorderRow; size?: "sm" | "md" }) {
  const a = r.action;
  if (a.kind === "reorder")
    return (
      <ButtonLink size={size} variant={r.total === 0 ? "primary" : "secondary"} href={a.href}>
        Reorder {a.qty}
      </ButtonLink>
    );
  if (a.kind === "chase")
    return (
      <ButtonLink size={size} href={a.href} title={`${a.po.id} is late — contact the supplier`}>
        Chase supplier
      </ButtonLink>
    );
  return (
    <ButtonLink size={size} href={a.href}>
      View PO
    </ButtonLink>
  );
}

function RunsOut({ r }: { r: ReorderRow }) {
  if (r.total === 0)
    return (
      <Badge tone="danger" icon={CircleX}>
        Out now
      </Badge>
    );
  return <span className={cn("text-[14px] font-semibold tabular-nums", COVER_TEXT[coverTone(r.info.cover)])}>{formatCover(r.info.cover)}</span>;
}

/** FR-14 — Low and Out items sorted by how soon they run out. */
export function NeedsReordering({ rows }: { rows: ReorderRow[] }) {
  return (
    <Card className="hidden min-w-0 flex-col md:flex">
      <div className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5 pb-4">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-h2 text-ink-950">Needs reordering</h2>
          <p className="text-[13px] text-ink-500">Sorted by how soon each item runs out at its current selling pace</p>
        </div>
        <Link href="/stock?status=attention" className="inline-flex items-center gap-1 text-[14px] font-medium text-brand-700 hover:text-brand-800">
          View stock <ChevronRight className="size-3.5" aria-hidden />
        </Link>
      </div>
      {rows.length === 0 ? (
        <EmptyState
          icon={CircleCheck}
          title="Nothing to reorder"
          description="Every item is above its reorder point. Items show up here as soon as they reach it."
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-[14px]">
            <caption className="sr-only">Items at or below their reorder point</caption>
            <thead className="border-y border-ink-200 bg-ink-50">
              <tr className="caption text-left">
                <th scope="col" className="px-5 py-2.5 font-medium">Item</th>
                <th scope="col" className="px-2 py-2.5 text-center font-medium">Class</th>
                <th scope="col" className="px-3 py-2.5 font-medium whitespace-nowrap">Stock vs reorder</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Runs out in</th>
                <th scope="col" className="hidden px-3 py-2.5 text-right font-medium 2xl:table-cell">On order</th>
                <th scope="col" className="px-5 py-2.5 text-right font-medium">
                  <span className="sr-only">Action</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.item.id} className="border-b border-ink-100 last:border-0 hover:bg-ink-50">
                  <td className="px-5 py-3">
                    <Link href={`/stock/${r.item.id}`} className="flex flex-col hover:[&>span:first-child]:text-brand-700">
                      <span className="font-medium whitespace-nowrap text-ink-950">{r.item.name}</span>
                      <span className="font-mono text-[12px] text-ink-500">{r.item.sku}</span>
                    </Link>
                  </td>
                  <td className="px-2 py-3 text-center">
                    <ClassBadge cls={r.cls} />
                  </td>
                  <td className="w-[130px] px-3 py-3">
                    <div className="flex flex-col gap-1.5">
                      <span className="text-[13px] text-ink-500 tabular-nums">
                        <b className="font-semibold text-ink-950">{formatNumber(r.total)}</b> / {r.item.minLevel}
                      </span>
                      <StockLevelBar qty={r.total} min={r.item.minLevel} status={r.status} />
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex min-w-[150px] flex-col items-start gap-0.5">
                      <RunsOut r={r} />
                      <span className={cn("text-[12px]", NOTE[r.noteTone])}>{r.note}</span>
                    </div>
                  </td>
                  <td className="hidden px-3 py-3 text-right text-[13px] whitespace-nowrap 2xl:table-cell">
                    {r.pendingPO ? (
                      <Link href={`/purchases/${r.pendingPO.id}`} className="text-brand-700 hover:text-brand-800">
                        <b className="font-semibold text-ink-950 tabular-nums">{r.onOrder}</b> · <span className="font-mono">{r.pendingPO.id}</span>
                      </Link>
                    ) : (
                      <span className="text-ink-400">—</span>
                    )}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <Action r={r} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

/** Mobile: "Runs out soonest" list with the context action. */
export function RunsOutSoonest({ rows }: { rows: ReorderRow[] }) {
  if (!rows.length) return null;
  return (
    <Card className="md:hidden">
      <div className="flex items-center justify-between border-b border-ink-200 px-4 py-3.5">
        <h2 className="text-h3 text-ink-950">Runs out soonest</h2>
        <Link href="/stock?status=attention" className="text-[14px] font-medium text-brand-700">
          View all
        </Link>
      </div>
      <ul>
        {rows.map((r) => {
          const tone = r.total === 0 ? "danger" : coverTone(r.info.cover);
          const chip =
            r.total === 0 ? (
              <Badge tone="danger" icon={CircleX}>
                Out now
              </Badge>
            ) : (
              <Badge tone={tone === "danger" || tone === "warning" ? "warning" : "neutral"} icon={tone === "danger" || tone === "warning" ? TriangleAlert : undefined}>
                {formatCover(r.info.cover)}
              </Badge>
            );
          const showButton = r.action.kind === "reorder";
          return (
            <li key={r.item.id} className="border-b border-ink-100 last:border-0">
              <div className="flex items-center gap-3 px-4 py-3">
                <Link href={`/stock/${r.item.id}`} className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="truncate font-medium text-ink-950">{r.item.name}</span>
                  <span className="flex flex-wrap items-center gap-2 text-[12px]">
                    {chip}
                    <span className={NOTE[r.noteTone]}>{r.shortNote}</span>
                  </span>
                </Link>
                {showButton ? (
                  <ButtonLink
                    size="md"
                    variant={r.total === 0 ? "primary" : "secondary"}
                    href={(r.action as { href: string }).href}
                    className="h-11"
                  >
                    Reorder
                  </ButtonLink>
                ) : (
                  <Link href={r.action.href} aria-label={`Open ${r.item.name}`} className="inline-flex size-11 items-center justify-center text-ink-400">
                    <ChevronRight className="size-4" aria-hidden />
                  </Link>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
