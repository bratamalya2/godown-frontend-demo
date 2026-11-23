"use client";

import { Minus, Plus, Trash2, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { isValidAmount, round2 } from "@/lib/domain/money";
import { shortfallMessage } from "@/lib/domain/sales";
import type { ID, InventoryState } from "@/lib/domain/types";
import { formatINR, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ItemPicker } from "./item-picker";

export interface DraftLine {
  key: string;
  itemId: ID;
  qty: string;
  price: string;
}

let seq = 0;
export function newLineKey() {
  seq += 1;
  return `l${Date.now().toString(36)}${seq}`;
}

export function parseQty(s: string): number {
  return s.trim() === "" ? NaN : Number(s);
}

export function parsePrice(s: string): number {
  return s.trim() === "" ? NaN : Number(s.replace(/,/g, ""));
}

export interface LineIssue {
  qty?: string;
  price?: string;
  /** S1 shortfall (sale only) */
  short?: { available: number; message: string };
}

/** Validate draft lines (S1 on summed quantities for sales, S3, S4). */
export function lineIssues(
  data: InventoryState,
  lines: DraftLine[],
  godownId: ID,
  mode: "sale" | "purchase",
): Record<string, LineIssue> {
  const out: Record<string, LineIssue> = {};
  const sums = new Map<ID, number>();
  for (const l of lines) {
    const q = parseQty(l.qty);
    if (Number.isFinite(q)) sums.set(l.itemId, (sums.get(l.itemId) ?? 0) + q);
  }
  for (const l of lines) {
    const issue: LineIssue = {};
    const q = parseQty(l.qty);
    const p = parsePrice(l.price);
    if (!Number.isInteger(q) || q < 1) issue.qty = "Quantity must be at least 1.";
    if (!isValidAmount(p)) issue.price = "Enter a valid amount.";
    if (mode === "sale" && !issue.qty && godownId) {
      const available = data.stock[l.itemId]?.[godownId] ?? 0;
      if ((sums.get(l.itemId) ?? 0) > available) {
        issue.short = { available, message: shortfallMessage(data, godownId, available) };
      }
    }
    if (issue.qty || issue.price || issue.short) out[l.key] = issue;
  }
  return out;
}

interface Props {
  data: InventoryState;
  mode: "sale" | "purchase";
  godownId: ID;
  lines: DraftLine[];
  onChange: (lines: DraftLine[]) => void;
  issues: Record<string, LineIssue>;
  /** Only show qty/price errors after blur or submit */
  showErrors: boolean;
  touched: Set<string>;
  onTouch: (key: string) => void;
  onTransfer?: (itemId: ID, fromGodownId: ID, qty: number) => void;
}

export function LineItemsEditor({
  data,
  mode,
  godownId,
  lines,
  onChange,
  issues,
  showErrors,
  touched,
  onTouch,
  onTransfer,
}: Props) {
  const godownName = data.godowns[godownId]?.name ?? "";
  const others = Object.values(data.godowns).filter((g) => g.id !== godownId);
  const usedIds = new Set(lines.map((l) => l.itemId));

  const update = (key: string, patch: Partial<DraftLine>) =>
    onChange(lines.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  const remove = (key: string) => onChange(lines.filter((l) => l.key !== key));

  const add = (itemId: ID) => {
    const item = data.items[itemId]!;
    const existing = lines.find((l) => l.itemId === itemId);
    if (existing) {
      // S5 — merge instead of duplicating
      const q = parseQty(existing.qty);
      update(existing.key, { qty: String((Number.isFinite(q) ? q : 0) + 1) });
      toast(`${item.name} is already on this order`, { description: "Added 1 to the existing line." });
      return;
    }
    onChange([
      ...lines,
      {
        key: newLineKey(),
        itemId,
        qty: "1",
        price: String(mode === "sale" ? item.sellPrice : item.costPrice),
      },
    ]);
  };

  const step = (l: DraftLine, d: number) => {
    const q = parseQty(l.qty);
    update(l.key, { qty: String(Math.max(1, (Number.isFinite(q) ? q : 0) + d)) });
  };

  const err = (l: DraftLine, field: "qty" | "price") =>
    (showErrors || touched.has(`${l.key}:${field}`)) && issues[l.key]?.[field];

  return (
    <div>
      {/* Desktop table */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full border-collapse">
          <thead>
            <tr>
              <th scope="col" className="border-b border-ink-200 bg-ink-50 px-4 py-2.5 text-left caption">Item</th>
              <th scope="col" className="border-b border-ink-200 bg-ink-50 px-4 py-2.5 text-right caption whitespace-nowrap">
                {mode === "sale" ? "Available" : `In ${godownName || "godown"}`}
              </th>
              <th scope="col" className="w-[110px] border-b border-ink-200 bg-ink-50 px-4 py-2.5 text-right caption">Qty</th>
              <th scope="col" className="w-[140px] border-b border-ink-200 bg-ink-50 px-4 py-2.5 text-right caption whitespace-nowrap">
                {mode === "sale" ? "Unit price" : "Unit cost"}
              </th>
              <th scope="col" className="border-b border-ink-200 bg-ink-50 px-4 py-2.5 text-right caption whitespace-nowrap">Line total</th>
              <th scope="col" className="w-12 border-b border-ink-200 bg-ink-50">
                <span className="sr-only">Remove</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {lines.map((l) => {
              const item = data.items[l.itemId]!;
              const available = data.stock[l.itemId]?.[godownId] ?? 0;
              const q = parseQty(l.qty);
              const p = parsePrice(l.price);
              const total = Number.isFinite(q) && Number.isFinite(p) ? round2(q * p) : 0;
              const issue = issues[l.key];
              const short = issue?.short;
              const errId = `${l.key}-err`;
              return (
                <LineRows key={l.key}>
                  <tr className={cn(!short && "border-b border-ink-100")}>
                    <td className="px-4 py-3">
                      <div className="flex flex-col">
                        <span className="font-medium text-ink-950">{item.name}</span>
                        <span className="font-mono text-[12px] text-ink-500">{item.sku}</span>
                      </div>
                    </td>
                    <td className={cn("px-4 py-3 text-right tabular-nums", short ? "font-semibold text-danger" : "text-ink-700")}>
                      {formatNumber(available)}
                    </td>
                    <td className="px-4 py-3">
                      <Input
                        aria-label={`Quantity for ${item.name}`}
                        aria-invalid={!!(short || err(l, "qty")) || undefined}
                        aria-describedby={short || err(l, "qty") ? errId : undefined}
                        inputMode="numeric"
                        value={l.qty}
                        onChange={(e) => update(l.key, { qty: e.target.value.replace(/[^\d]/g, "") })}
                        onBlur={() => onTouch(`${l.key}:qty`)}
                        className="w-[84px] text-right tabular-nums"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <Input
                        aria-label={`${mode === "sale" ? "Unit price" : "Unit cost"} for ${item.name}`}
                        aria-invalid={!!err(l, "price") || undefined}
                        inputMode="decimal"
                        value={l.price}
                        onChange={(e) => update(l.key, { price: e.target.value.replace(/[^\d.]/g, "") })}
                        onBlur={() => onTouch(`${l.key}:price`)}
                        className="w-[116px] text-right tabular-nums"
                      />
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-ink-950 tabular-nums">{formatINR(total)}</td>
                    <td className="px-2 py-3">
                      <Button variant="ghost" size="icon-sm" aria-label={`Remove ${item.name}`} onClick={() => remove(l.key)}>
                        <Trash2 className="size-4 text-ink-500" />
                      </Button>
                    </td>
                  </tr>
                  {short || err(l, "qty") || err(l, "price") ? (
                    <tr className="border-b border-ink-100">
                      <td colSpan={6} className="px-4 pb-3">
                        <div
                          id={errId}
                          className={cn(
                            "flex flex-wrap items-center gap-2 rounded-md px-3 py-2 text-small",
                            short ? "border border-[#FECDD3] bg-danger-bg text-danger" : "text-danger",
                          )}
                        >
                          <TriangleAlert className="size-4 shrink-0" aria-hidden />
                          <span className="flex-1">{short?.message ?? err(l, "qty") ?? err(l, "price")}</span>
                          {short ? (
                            <>
                              {short.available > 0 ? (
                                <Button size="sm" onClick={() => update(l.key, { qty: String(short.available) })}>
                                  Set to {short.available}
                                </Button>
                              ) : null}
                              {onTransfer
                                ? others
                                    .filter((g) => (data.stock[l.itemId]?.[g.id] ?? 0) > 0)
                                    .map((g) => (
                                      <Button
                                        key={g.id}
                                        size="sm"
                                        variant="ghost"
                                        onClick={() =>
                                          onTransfer(
                                            l.itemId,
                                            g.id,
                                            Math.min(
                                              data.stock[l.itemId]?.[g.id] ?? 0,
                                              (Number.isFinite(q) ? q : 0) - short.available,
                                            ),
                                          )
                                        }
                                      >
                                        Transfer from {g.name}
                                      </Button>
                                    ))
                                : null}
                            </>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ) : null}
                </LineRows>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile cards (mockup: Mobile new sales order) */}
      <ul className="flex flex-col gap-3 px-4 md:hidden">
        {lines.map((l) => {
          const item = data.items[l.itemId]!;
          const available = data.stock[l.itemId]?.[godownId] ?? 0;
          const q = parseQty(l.qty);
          const p = parsePrice(l.price);
          const total = Number.isFinite(q) && Number.isFinite(p) ? round2(q * p) : 0;
          const short = issues[l.key]?.short;
          return (
            <li key={l.key} className={cn("rounded-lg border p-3", short ? "border-[#FECDD3]" : "border-ink-200")}>
              <div className="flex items-start gap-2">
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="font-medium text-ink-950">{item.name}</span>
                  <span className={cn("text-[12px]", short ? "text-danger" : "text-ink-500")}>
                    {available} {mode === "sale" ? "available" : "in stock"} in {godownName}
                  </span>
                </div>
                <Button variant="ghost" size="icon-sm" aria-label={`Remove ${item.name}`} onClick={() => remove(l.key)}>
                  <Trash2 className="size-4 text-ink-500" />
                </Button>
              </div>
              <div className="mt-3 flex items-center gap-3">
                <div role="group" aria-label={`Quantity for ${item.name}`} className="inline-flex items-center rounded-md border border-ink-200">
                  <button type="button" aria-label="Decrease" onClick={() => step(l, -1)} className="inline-flex size-11 items-center justify-center text-ink-700">
                    <Minus className="size-4" />
                  </button>
                  <input
                    aria-label="Quantity"
                    inputMode="numeric"
                    value={l.qty}
                    onChange={(e) => update(l.key, { qty: e.target.value.replace(/[^\d]/g, "") })}
                    className="h-11 w-12 border-x border-ink-200 text-center text-[15px] font-semibold text-ink-950 tabular-nums outline-none"
                  />
                  <button type="button" aria-label="Increase" onClick={() => step(l, 1)} className="inline-flex size-11 items-center justify-center text-ink-700">
                    <Plus className="size-4" />
                  </button>
                </div>
                <label className="flex items-center gap-1 text-small text-ink-500">
                  ×
                  <input
                    aria-label={mode === "sale" ? "Unit price" : "Unit cost"}
                    inputMode="decimal"
                    value={l.price}
                    onChange={(e) => update(l.key, { price: e.target.value.replace(/[^\d.]/g, "") })}
                    className="h-9 w-20 rounded-md border border-ink-200 px-2 text-right text-[14px] text-ink-950 tabular-nums"
                  />
                </label>
                <span className="ml-auto font-semibold text-ink-950 tabular-nums">{formatINR(total)}</span>
              </div>
              {short ? (
                <div className="mt-3 flex flex-wrap items-center gap-2 rounded-md bg-danger-bg px-3 py-2 text-small text-danger">
                  <span className="flex-1">{short.message}</span>
                  {short.available > 0 ? (
                    <Button size="sm" onClick={() => update(l.key, { qty: String(short.available) })}>
                      Set to {short.available}
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>

      <div className="flex flex-wrap items-center gap-3 px-4 py-4 md:px-5">
        <ItemPicker data={data} godownId={godownId} onPick={add} mode={mode} usedIds={usedIds} />
        <span className="text-[12px] text-ink-500">
          {mode === "sale" ? "Prices default to the item's selling price" : "Costs default to the item's cost price"}
        </span>
      </div>
    </div>
  );
}

function LineRows({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
