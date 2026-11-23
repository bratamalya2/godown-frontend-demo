"use client";

import * as Popover from "@radix-ui/react-popover";
import { Command } from "cmdk";
import { Plus, Search } from "lucide-react";
import { useState } from "react";
import { StockBadge } from "@/components/ui/badge";
import { statusFor, totalQty } from "@/lib/domain/stock";
import type { ID, InventoryState } from "@/lib/domain/types";
import { formatINR } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Searchable item combobox (cmdk). Shows availability in the chosen godown. */
export function ItemPicker({
  data,
  godownId,
  onPick,
  mode,
  usedIds,
  className,
  triggerLabel = "Add item by name or SKU…",
}: {
  data: InventoryState;
  godownId: ID;
  onPick: (itemId: ID) => void;
  mode: "sale" | "purchase";
  usedIds: Set<ID>;
  className?: string;
  triggerLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const items = Object.values(data.items).sort((a, b) => a.name.localeCompare(b.name));
  const godownName = data.godowns[godownId]?.name ?? "";
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button
          type="button"
          className={cn(
            "flex h-9 w-full items-center gap-2 rounded-md border border-dashed border-ink-300 bg-white px-3 text-left text-[14px] text-ink-500 hover:border-brand-700 hover:text-brand-700 sm:max-w-[360px]",
            className,
          )}
        >
          <Plus className="size-4" aria-hidden />
          {triggerLabel}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={6}
          className="z-50 w-[min(440px,calc(100vw-24px))] overflow-hidden rounded-lg border border-ink-200 bg-white shadow-md data-[state=open]:animate-fade-in"
        >
          <Command label="Pick an item" loop>
            <div className="flex items-center gap-2 border-b border-ink-200 px-3">
              <Search className="size-4 text-ink-500" aria-hidden />
              <Command.Input
                autoFocus
                placeholder="Search name or SKU"
                className="h-10 flex-1 border-0 bg-transparent text-[14px] outline-none placeholder:text-ink-400"
              />
            </div>
            <Command.List className="max-h-[320px] overflow-y-auto p-1">
              <Command.Empty className="px-3 py-6 text-center text-small text-ink-500">No items found.</Command.Empty>
              {items.map((i) => {
                const avail = data.stock[i.id]?.[godownId] ?? 0;
                const status = statusFor(totalQty(data, i.id), i.minLevel);
                return (
                  <Command.Item
                    key={i.id}
                    value={`${i.name} ${i.sku}`}
                    onSelect={() => {
                      onPick(i.id);
                      setOpen(false);
                    }}
                    className="flex cursor-pointer items-center gap-3 rounded-md px-2.5 py-2 data-[selected=true]:bg-ink-100"
                  >
                    <div className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-[14px] font-medium text-ink-950">
                        {i.name}
                        {usedIds.has(i.id) ? <span className="ml-1.5 text-[12px] font-normal text-ink-500">· on order</span> : null}
                      </span>
                      <span className="text-[12px] text-ink-500">
                        <span className="font-mono">{i.sku}</span> ·{" "}
                        {formatINR(mode === "sale" ? i.sellPrice : i.costPrice)}
                      </span>
                    </div>
                    <div className="flex flex-col items-end gap-0.5">
                      <span
                        className={cn(
                          "text-[13px] font-medium tabular-nums",
                          mode === "sale" && avail === 0 ? "text-danger" : "text-ink-950",
                        )}
                      >
                        {avail} {mode === "sale" ? "available" : "in stock"}
                      </span>
                      <span className="text-[11px] text-ink-500">{godownName}</span>
                    </div>
                    {status !== "in" ? <StockBadge status={status} short /> : null}
                  </Command.Item>
                );
              })}
            </Command.List>
          </Command>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
