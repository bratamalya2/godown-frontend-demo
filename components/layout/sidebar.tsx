"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { RotateCcw } from "lucide-react";
import { useMemo } from "react";
import { Logo, LogoMark } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { stockTotals } from "@/lib/domain/selectors";
import { useInventory } from "@/lib/store/inventory-store";
import { useUI } from "@/lib/store/ui-store";
import { cn } from "@/lib/utils";
import { GodownSwitcher } from "./godown-switcher";
import { DIRECTORY_NAV, INVENTORY_NAV, MAIN_NAV, isActive, type NavItem } from "./nav";

function useLowCount() {
  const data = useInventory();
  const { items, stock } = data;
  return useMemo(() => {
    const t = stockTotals(data);
    return t.low + t.out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, stock]);
}

function NavLink({ item, pathname, lowCount }: { item: NavItem; pathname: string; lowCount: number }) {
  const active = isActive(pathname, item.href);
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      title={item.label}
      className={cn(
        "relative flex h-9 items-center gap-3 rounded-md px-2.5 text-[14px] font-medium transition-colors duration-[120ms]",
        "max-lg:justify-center max-lg:px-0",
        active ? "bg-brand-50 text-brand-700" : "text-ink-700 hover:bg-ink-100 hover:text-ink-950",
      )}
    >
      <Icon className="size-[18px] shrink-0" strokeWidth={1.75} aria-hidden />
      <span className="flex-1 max-lg:sr-only">{item.label}</span>
      {item.badge === "low" && lowCount > 0 ? (
        <span
          className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-warning-bg px-1.5 text-[12px] font-medium text-warning max-lg:absolute max-lg:-top-1 max-lg:right-0.5 max-lg:h-4 max-lg:min-w-4 max-lg:px-1 max-lg:text-[10px]"
          aria-label={`${lowCount} need attention`}
        >
          {lowCount}
        </span>
      ) : null}
    </Link>
  );
}

function Group({ label, items, pathname, lowCount }: { label?: string; items: NavItem[]; pathname: string; lowCount: number }) {
  return (
    <div className="flex flex-col gap-0.5">
      {label ? (
        <span className="caption px-2.5 pb-1.5 max-lg:sr-only">{label}</span>
      ) : null}
      {items.map((i) => (
        <NavLink key={i.href} item={i} pathname={pathname} lowCount={lowCount} />
      ))}
    </div>
  );
}

/** 240 px ≥ 1024; icon rail (64 px) 768–1023; hidden below 768 (bottom tab bar instead). */
export function Sidebar() {
  const pathname = usePathname();
  const lowCount = useLowCount();
  const setReset = useUI((s) => s.setReset);

  return (
    <aside className="no-print sticky top-0 hidden h-dvh w-16 shrink-0 flex-col gap-5 overflow-y-auto border-r border-ink-200 bg-white px-3 py-4 md:flex lg:w-60">
      <Link href="/dashboard" className="flex items-center rounded-md px-2 py-1 max-lg:justify-center max-lg:px-0" aria-label="Godown home">
        <Logo className="max-lg:hidden" />
        <LogoMark size={30} className="lg:hidden" />
      </Link>
      <div className="max-lg:hidden">
        <GodownSwitcher />
      </div>
      <div className="lg:hidden">
        <GodownSwitcher collapsed />
      </div>
      <nav aria-label="Main" className="flex flex-col gap-5">
        <Group items={MAIN_NAV} pathname={pathname} lowCount={lowCount} />
        <Group label="Inventory" items={INVENTORY_NAV} pathname={pathname} lowCount={lowCount} />
        <Group label="Directory" items={DIRECTORY_NAV} pathname={pathname} lowCount={lowCount} />
      </nav>
      <div className="mt-auto flex flex-col gap-2 rounded-[10px] border border-dashed border-ink-300 p-3 max-lg:hidden">
        <span className="text-[13px] font-semibold text-ink-950">Sample data</span>
        <span className="text-[12px] leading-4 text-ink-500">
          Changes are saved in this browser. Reset to start the demo again.
        </span>
        <Button size="sm" onClick={() => setReset(true)}>
          <RotateCcw className="size-3.5" aria-hidden />
          Reset sample data
        </Button>
      </div>
      <button
        type="button"
        onClick={() => setReset(true)}
        aria-label="Reset sample data"
        title="Reset sample data"
        className="mt-auto inline-flex h-9 items-center justify-center rounded-md text-ink-500 hover:bg-ink-100 lg:hidden"
      >
        <RotateCcw className="size-[18px]" strokeWidth={1.75} />
      </button>
    </aside>
  );
}
