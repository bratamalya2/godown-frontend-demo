"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import * as Popover from "@radix-ui/react-popover";
import {
  ArrowLeftRight,
  Bell,
  ChevronDown,
  Clock,
  ExternalLink,
  Keyboard,
  PenLine,
  Plus,
  ReceiptText,
  RotateCcw,
  Search,
  ShoppingCart,
  TriangleAlert,
  CircleAlert,
} from "lucide-react";
import { Fragment, useMemo } from "react";
import { LogoMark } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/misc";
import { Menu, MenuContent, MenuItem, MenuLabel, MenuSeparator, MenuTrigger } from "@/components/ui/menu";
import { grandTotal } from "@/lib/domain/money";
import { daysLate, isOverdue, lowStockAlerts, pendingPurchases } from "@/lib/domain/selectors";
import { formatINR0, formatShortDate } from "@/lib/format";
import { useNow } from "@/lib/hooks/use-now";
import { useInventory } from "@/lib/store/inventory-store";
import { useUI } from "@/lib/store/ui-store";
import { cn } from "@/lib/utils";

function useCrumbs(): { label: string; href?: string; mono?: boolean }[] {
  const pathname = usePathname();
  const items = useInventory((s) => s.items);
  const godowns = useInventory((s) => s.godowns);
  const customers = useInventory((s) => s.customers);
  const suppliers = useInventory((s) => s.suppliers);
  const parts = pathname.split("/").filter(Boolean);
  const [root, id, sub] = parts;
  const roots: Record<string, string> = {
    dashboard: "Dashboard",
    sales: "Sales",
    purchases: "Purchases",
    stock: "Stock",
    reports: "Reports",
    godowns: "Godowns",
    transfers: "Transfers",
    customers: "Customers",
    suppliers: "Suppliers",
  };
  if (!root) return [];
  const first = { label: roots[root] ?? root, href: `/${root}` };
  if (!id) return [{ label: first.label }];
  const decoded = decodeURIComponent(id);
  let label = decoded;
  let mono = false;
  if (id === "new") {
    label = root === "sales" ? "New sales order" : root === "purchases" ? "New purchase order" : "Add item";
  } else if (root === "reports") label = decoded.charAt(0).toUpperCase() + decoded.slice(1);
  else if (root === "stock") label = items[decoded]?.name ?? "Item";
  else if (root === "godowns") label = godowns[decoded]?.name ?? "Godown";
  else if (root === "customers") label = customers[decoded]?.name ?? "Customer";
  else if (root === "suppliers") label = suppliers[decoded]?.name ?? "Supplier";
  else mono = true;
  const crumbs: { label: string; href?: string; mono?: boolean }[] = [first, { label, mono, href: sub ? `/${root}/${id}` : undefined }];
  if (sub) crumbs.push({ label: sub === "edit" ? "Edit" : sub === "print" ? "Print" : sub });
  return crumbs;
}

export function NewMenu({ className, compact }: { className?: string; compact?: boolean }) {
  const router = useRouter();
  const openTransfer = useUI((s) => s.openTransfer);
  const openAdjust = useUI((s) => s.openAdjust);
  return (
    <Menu>
      <MenuTrigger asChild>
        <Button variant="primary" className={className} data-new-menu aria-label="New">
          <Plus className="size-4" aria-hidden />
          {compact ? null : (
            <>
              New
              <ChevronDown className="size-3.5 opacity-70" aria-hidden />
            </>
          )}
        </Button>
      </MenuTrigger>
      <MenuContent className="w-[240px]">
        <MenuLabel>Create</MenuLabel>
        <MenuItem icon={<ReceiptText />} onSelect={() => router.push("/sales/new")}>
          Sales order
        </MenuItem>
        <MenuItem icon={<ShoppingCart />} onSelect={() => router.push("/purchases/new")}>
          Purchase order
        </MenuItem>
        <MenuItem icon={<ArrowLeftRight />} onSelect={() => openTransfer()}>
          Transfer
        </MenuItem>
        <MenuItem icon={<PenLine />} onSelect={() => openAdjust()}>
          Stock adjustment
        </MenuItem>
      </MenuContent>
    </Menu>
  );
}

export function NotificationsButton() {
  const data = useInventory();
  const now = useNow();
  const { items, stock, purchases, sales } = data;
  const { alerts, overdue, late } = useMemo(
    () => ({
      alerts: lowStockAlerts(data),
      overdue: Object.values(data.sales).filter((so) => isOverdue(so, now)),
      late: pendingPurchases(data, now).late,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items, stock, purchases, sales, now],
  );
  const count = alerts.length + overdue.length + late.length;
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <Button variant="ghost" size="icon" aria-label={`Notifications${count ? `, ${count} need attention` : ""}`} className="relative">
          <Bell className="size-[18px]" strokeWidth={1.75} />
          {count > 0 ? (
            <span className="absolute top-[7px] right-2 size-[9px] rounded-full border-2 border-white bg-danger" aria-hidden />
          ) : null}
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={8}
          className="z-50 w-[340px] max-w-[calc(100vw-24px)] rounded-lg border border-ink-200 bg-white shadow-md data-[state=open]:animate-fade-in"
        >
          <div className="flex items-center justify-between border-b border-ink-200 px-4 py-3">
            <span className="text-h3">Needs attention</span>
            <span className="text-small text-ink-500">{count}</span>
          </div>
          <ul className="max-h-[60vh] overflow-y-auto py-1">
            {count === 0 ? <li className="px-4 py-6 text-center text-small text-ink-500">All clear. Nothing needs attention.</li> : null}
            {alerts.map((a) => (
              <li key={a.item.id}>
                <Popover.Close asChild>
                  <Link href={`/stock/${a.item.id}`} className="flex items-start gap-3 px-4 py-2.5 hover:bg-ink-50">
                    <TriangleAlert className={cn("mt-0.5 size-4 shrink-0", a.status === "out" ? "text-danger" : "text-warning")} aria-hidden />
                    <span className="text-small text-ink-700">
                      <b className="font-medium text-ink-950">{a.item.name}</b>{" "}
                      {a.status === "out"
                        ? "is out of stock"
                        : `reached its reorder point · ${a.total} left, reorder at ${a.item.minLevel}`}
                    </span>
                  </Link>
                </Popover.Close>
              </li>
            ))}
            {overdue.map((so) => (
              <li key={so.id}>
                <Popover.Close asChild>
                  <Link href={`/sales/${so.id}`} className="flex items-start gap-3 px-4 py-2.5 hover:bg-ink-50">
                    <CircleAlert className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden />
                    <span className="text-small text-ink-700">
                      <b className="font-mono font-medium text-ink-950">{so.id}</b> is {daysLate(so.dueDate!, now)} days overdue ·{" "}
                      {formatINR0(grandTotal(so.lines))}
                    </span>
                  </Link>
                </Popover.Close>
              </li>
            ))}
            {late.map((po) => (
              <li key={po.id}>
                <Popover.Close asChild>
                  <Link href={`/purchases/${po.id}`} className="flex items-start gap-3 px-4 py-2.5 hover:bg-ink-50">
                    <Clock className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
                    <span className="text-small text-ink-700">
                      <b className="font-mono font-medium text-ink-950">{po.id}</b> is late · was due{" "}
                      {formatShortDate(po.expectedDate)}
                    </span>
                  </Link>
                </Popover.Close>
              </li>
            ))}
          </ul>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

export function AvatarMenu() {
  const router = useRouter();
  const setReset = useUI((s) => s.setReset);
  const setShortcuts = useUI((s) => s.setShortcuts);
  return (
    <Menu>
      <MenuTrigger
        aria-label="Account menu for Rakesh Kulkarni"
        className="inline-flex size-8 items-center justify-center rounded-full bg-ink-950 text-[12px] font-semibold text-white hover:bg-ink-700"
      >
        RK
      </MenuTrigger>
      <MenuContent className="w-[240px]">
        <div className="px-2.5 pt-2 pb-2">
          <div className="text-[14px] font-medium text-ink-950">Rakesh Kulkarni</div>
          <div className="text-small text-ink-500">Owner · Kulkarni Home Distributors</div>
        </div>
        <MenuSeparator />
        <MenuItem icon={<Keyboard />} onSelect={() => setShortcuts(true)} hint="?">
          Keyboard shortcuts
        </MenuItem>
        <MenuItem icon={<RotateCcw />} onSelect={() => setReset(true)}>
          Reset sample data
        </MenuItem>
        <MenuSeparator />
        <MenuItem icon={<ExternalLink />} onSelect={() => router.push("/")}>
          About Godown
        </MenuItem>
      </MenuContent>
    </Menu>
  );
}

export function Topbar() {
  const crumbs = useCrumbs();
  const setPalette = useUI((s) => s.setPalette);

  return (
    <header className="no-print sticky top-0 z-30 border-b border-ink-200 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85">
      {/* desktop / tablet */}
      <div className="hidden h-[60px] items-center gap-4 px-6 md:flex lg:px-8">
        <nav aria-label="Breadcrumb" className="flex min-w-0 flex-1 items-center gap-1.5 text-[13px] text-ink-500">
          {crumbs.map((c, i) => (
            <Fragment key={i}>
              {i > 0 ? <span aria-hidden>/</span> : null}
              {c.href && i < crumbs.length - 1 ? (
                <Link href={c.href} className="truncate text-ink-500 hover:text-ink-950">
                  {c.label}
                </Link>
              ) : (
                <span
                  aria-current={i === crumbs.length - 1 ? "page" : undefined}
                  className={cn("truncate", crumbs.length > 1 && "font-medium text-ink-950", c.mono && "font-mono")}
                >
                  {c.label}
                </span>
              )}
            </Fragment>
          ))}
        </nav>
        <button
          type="button"
          onClick={() => setPalette(true)}
          className="flex h-9 w-[320px] max-w-[36vw] items-center gap-2 rounded-md border border-ink-200 bg-ink-50 px-2.5 text-left text-[14px] text-ink-400 hover:border-ink-300"
          aria-label="Search items, orders, customers (Ctrl K)"
        >
          <Search className="size-4 shrink-0 text-ink-500" aria-hidden />
          <span className="flex-1 truncate">Search items, orders, customers</span>
          <Kbd>⌘K</Kbd>
        </button>
        <NewMenu />
        <NotificationsButton />
        <AvatarMenu />
      </div>
      {/* mobile */}
      <div className="flex h-14 items-center gap-2 px-4 md:hidden">
        <Link href="/dashboard" className="flex items-center gap-2" aria-label="Godown home">
          <LogoMark size={26} />
          <span className="text-[17px] font-bold tracking-[-0.02em] text-ink-950">Godown</span>
        </Link>
        <div className="flex-1" />
        <Button variant="ghost" size="icon" aria-label="Search" onClick={() => setPalette(true)}>
          <Search className="size-[18px]" strokeWidth={1.75} />
        </Button>
        <NotificationsButton />
        <NewMenu compact className="h-9 w-9 p-0" />
      </div>
    </header>
  );
}
