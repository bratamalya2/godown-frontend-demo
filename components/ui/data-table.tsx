"use client";

import { ArrowDown, ArrowUp, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { memo, useMemo, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Button } from "./button";

export interface Column<T> {
  key: string;
  header: ReactNode;
  /** Visually hidden header text, for action columns */
  srHeader?: string;
  align?: "left" | "right" | "center";
  sortValue?: (row: T) => string | number;
  render: (row: T) => ReactNode;
  className?: string;
  headerClassName?: string;
  /** Hide on narrow screens */
  hideBelow?: "sm" | "md" | "lg" | "xl";
  width?: string;
}

export type SortDir = "asc" | "desc";

interface DataTableProps<T> {
  columns: Column<T>[];
  rows: T[];
  getKey: (row: T) => string;
  rowHref?: (row: T) => string;
  sort?: { key: string; dir: SortDir } | null;
  onSortChange?: (key: string, dir: SortDir) => void;
  page?: number;
  pageSize?: number;
  onPageChange?: (page: number) => void;
  /** Rendered instead of the table when there are no rows at all (before filtering) */
  empty?: ReactNode;
  /** Rendered when filters remove every row */
  noResults?: ReactNode;
  /** total before filtering — decides empty vs no-results */
  totalCount?: number;
  footerNote?: ReactNode;
  /** Mobile (< md) card rendering; falls back to horizontal scroll */
  mobileRow?: (row: T) => ReactNode;
  compact?: boolean;
  /** Tighter horizontal padding for narrow cards */
  dense?: boolean;
  caption?: string;
  className?: string;
  rowClassName?: (row: T) => string | undefined;
}

const hideCls = {
  sm: "hidden sm:table-cell",
  md: "hidden md:table-cell",
  lg: "hidden lg:table-cell",
  xl: "hidden xl:table-cell",
};

function DataTableInner<T>({
  columns,
  rows,
  getKey,
  rowHref,
  sort,
  onSortChange,
  page = 1,
  pageSize,
  onPageChange,
  empty,
  noResults,
  totalCount,
  footerNote,
  mobileRow,
  compact,
  dense,
  caption,
  className,
  rowClassName,
}: DataTableProps<T>) {
  const router = useRouter();

  const sorted = useMemo(() => {
    if (!sort) return rows;
    const col = columns.find((c) => c.key === sort.key);
    if (!col?.sortValue) return rows;
    const sv = col.sortValue;
    const copy = [...rows];
    copy.sort((a, b) => {
      const va = sv(a);
      const vb = sv(b);
      const cmp = typeof va === "number" && typeof vb === "number" ? va - vb : String(va).localeCompare(String(vb));
      return sort.dir === "asc" ? cmp : -cmp;
    });
    return copy;
  }, [rows, sort, columns]);

  const total = sorted.length;
  const pages = pageSize ? Math.max(1, Math.ceil(total / pageSize)) : 1;
  const current = Math.min(Math.max(1, page), pages);
  const visible = pageSize ? sorted.slice((current - 1) * pageSize, current * pageSize) : sorted;

  if ((totalCount ?? total) === 0 && empty) return <>{empty}</>;
  if (total === 0 && noResults) return <>{noResults}</>;

  const rowH = compact ? "py-2.5" : "py-[15px]";

  return (
    <div className={className}>
      {mobileRow ? (
        <ul className="divide-y divide-ink-100 md:hidden">
          {visible.map((row) => (
            <li key={getKey(row)}>
              {rowHref ? (
                <Link href={rowHref(row)} className="flex items-center gap-3 px-4 py-3.5 hover:bg-ink-50">
                  <div className="min-w-0 flex-1">{mobileRow(row)}</div>
                  <ChevronRight className="size-4 shrink-0 text-ink-400" aria-hidden />
                </Link>
              ) : (
                <div className="px-4 py-3.5">{mobileRow(row)}</div>
              )}
            </li>
          ))}
        </ul>
      ) : null}
      <div className={cn("overflow-x-auto", mobileRow && "hidden md:block")}>
        <table className="w-full border-collapse text-left">
          {caption ? <caption className="sr-only">{caption}</caption> : null}
          <thead>
            <tr>
              {columns.map((c) => {
                const active = sort?.key === c.key;
                const ariaSort = active ? (sort!.dir === "asc" ? "ascending" : "descending") : c.sortValue ? "none" : undefined;
                return (
                  <th
                    key={c.key}
                    scope="col"
                    aria-sort={ariaSort}
                    style={c.width ? { width: c.width } : undefined}
                    className={cn(
                      "sticky top-0 z-[1] border-b border-ink-200 bg-ink-50 py-2.5 caption whitespace-nowrap",
                      dense ? "px-3" : "px-4",
                      c.align === "right" && "text-right",
                      c.align === "center" && "text-center",
                      c.hideBelow && hideCls[c.hideBelow],
                      c.headerClassName,
                    )}
                  >
                    {c.srHeader ? (
                      <span className="sr-only">{c.srHeader}</span>
                    ) : c.sortValue && onSortChange ? (
                      <button
                        type="button"
                        onClick={() => onSortChange(c.key, active && sort!.dir === "asc" ? "desc" : "asc")}
                        className={cn(
                          "inline-flex items-center gap-1 uppercase hover:text-ink-950",
                          active && "text-ink-950",
                          c.align === "right" && "flex-row-reverse",
                        )}
                      >
                        {c.header}
                        {active ? (
                          sort!.dir === "asc" ? (
                            <ArrowUp className="size-3" aria-hidden />
                          ) : (
                            <ArrowDown className="size-3" aria-hidden />
                          )
                        ) : null}
                      </button>
                    ) : (
                      c.header
                    )}
                  </th>
                );
              })}
              {rowHref ? <th scope="col" className="w-8 border-b border-ink-200 bg-ink-50" aria-hidden /> : null}
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => {
              const href = rowHref?.(row);
              return (
                <tr
                  key={getKey(row)}
                  onClick={
                    href
                      ? (e) => {
                          const t = e.target as HTMLElement;
                          if (t.closest("a,button,input,select,[role=menuitem]")) return;
                          router.push(href);
                        }
                      : undefined
                  }
                  className={cn(
                    "group border-b border-ink-100 last:border-b-0 hover:bg-ink-50",
                    href && "cursor-pointer",
                    rowClassName?.(row),
                  )}
                >
                  {columns.map((c) => (
                    <td
                      key={c.key}
                      className={cn(
                        "align-middle text-[14px] whitespace-nowrap text-ink-700",
                        dense ? "px-3" : "px-4",
                        rowH,
                        c.align === "right" && "text-right tabular-nums",
                        c.align === "center" && "text-center",
                        c.hideBelow && hideCls[c.hideBelow],
                        c.className,
                      )}
                    >
                      {c.render(row)}
                    </td>
                  ))}
                  {href ? (
                    <td className="pr-3 text-ink-400" aria-hidden>
                      <ChevronRight className="size-4 opacity-0 transition-opacity group-hover:opacity-100" />
                    </td>
                  ) : null}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {pageSize || footerNote ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ink-200 px-4 py-3 text-small text-ink-500">
          <span>
            {footerNote ??
              (pageSize && total > pageSize
                ? `Showing ${(current - 1) * pageSize + 1}–${Math.min(current * pageSize, total)} of ${total}`
                : `Showing ${total} of ${totalCount ?? total}`)}
          </span>
          {pageSize && pages > 1 ? (
            <div className="flex gap-2">
              <Button size="sm" disabled={current <= 1} onClick={() => onPageChange?.(current - 1)}>
                Previous
              </Button>
              <Button size="sm" disabled={current >= pages} onClick={() => onPageChange?.(current + 1)}>
                Next
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export const DataTable = memo(DataTableInner) as typeof DataTableInner;

/** Two-line cell: primary + secondary (name + SKU, customer + city). */
export function TwoLine({
  primary,
  secondary,
  mono,
}: {
  primary: ReactNode;
  secondary?: ReactNode;
  mono?: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-col">
      <span className="truncate font-medium text-ink-950">{primary}</span>
      {secondary ? (
        <span className={cn("truncate text-[12px] leading-4 text-ink-500", mono && "font-mono font-medium")}>
          {secondary}
        </span>
      ) : null}
    </div>
  );
}
