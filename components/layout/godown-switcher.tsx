"use client";

import { Check, ChevronDown, Warehouse } from "lucide-react";
import { Menu, MenuContent, MenuItem, MenuLabel, MenuSeparator, MenuTrigger } from "@/components/ui/menu";
import { useInventory } from "@/lib/store/inventory-store";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

/** Global godown scope (user decision): scopes the Dashboard and pre-sets list filters & new orders. */
export function GodownSwitcher({ collapsed }: { collapsed?: boolean }) {
  const godowns = useInventory((s) => s.godowns);
  const scope = useInventory((s) => s.godownScope);
  const setScope = useInventory((s) => s.setGodownScope);
  const list = Object.values(godowns);
  const current = scope === "all" ? null : godowns[scope];

  return (
    <Menu>
      <MenuTrigger
        aria-label={`Godown: ${current?.name ?? "All godowns"}. Change godown`}
        className={cn(
          "flex w-full items-center gap-2.5 rounded-md border border-ink-200 bg-ink-50 text-left hover:bg-ink-100",
          collapsed ? "h-10 justify-center px-0" : "h-11 px-2.5",
        )}
      >
        <Warehouse className="size-[18px] shrink-0 text-brand-700" strokeWidth={1.75} aria-hidden />
        {!collapsed ? (
          <>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-[13px] font-semibold text-ink-950">
                {current ? current.name : "All godowns"}
              </span>
              <span className="truncate text-[12px] leading-4 text-ink-500">
                {current ? `${current.label} · ${current.code}` : list.map((g) => g.name).join(" · ")}
              </span>
            </span>
            <ChevronDown className="size-4 text-ink-500" aria-hidden />
          </>
        ) : null}
      </MenuTrigger>
      <MenuContent align="start" className="w-[232px]">
        <MenuLabel>Show stock and orders for</MenuLabel>
        <MenuItem
          icon={<Check className={cn(scope === "all" ? "opacity-100" : "opacity-0")} />}
          onSelect={() => {
            setScope("all");
            toast("Showing all godowns");
          }}
        >
          All godowns
        </MenuItem>
        <MenuSeparator />
        {list.map((g) => (
          <MenuItem
            key={g.id}
            icon={<Check className={cn(scope === g.id ? "opacity-100" : "opacity-0")} />}
            hint={g.code}
            onSelect={() => {
              setScope(g.id);
              toast(`Showing ${g.name} only`, { description: "Dashboard, lists and new orders use this godown." });
            }}
          >
            {g.name}
          </MenuItem>
        ))}
      </MenuContent>
    </Menu>
  );
}
