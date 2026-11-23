"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Ellipsis, ExternalLink, House, Package, ReceiptText, RotateCcw, ShoppingCart } from "lucide-react";
import * as RD from "@radix-ui/react-dialog";
import { useUI } from "@/lib/store/ui-store";
import { cn } from "@/lib/utils";
import { GodownSwitcher } from "./godown-switcher";
import { DIRECTORY_NAV, INVENTORY_NAV, MAIN_NAV, isActive } from "./nav";

const TABS = [
  { href: "/dashboard", label: "Home", icon: House },
  { href: "/sales", label: "Sales", icon: ReceiptText },
  { href: "/stock", label: "Stock", icon: Package },
  { href: "/purchases", label: "Purchases", icon: ShoppingCart },
];

const MORE = [MAIN_NAV.find((n) => n.href === "/reports")!, ...INVENTORY_NAV, ...DIRECTORY_NAV];

/** Bottom tab bar under 768 px (mockups: Mobile dashboard/stock/item). */
export function MobileTabBar() {
  const pathname = usePathname();
  const router = useRouter();
  const open = useUI((s) => s.mobileMore);
  const setOpen = useUI((s) => s.setMobileMore);
  const setReset = useUI((s) => s.setReset);
  const moreActive = MORE.some((m) => isActive(pathname, m.href));

  return (
    <>
      <nav
        aria-label="Main"
        className="no-print fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-ink-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {TABS.map((t) => {
          const active = isActive(pathname, t.href);
          const Icon = t.icon;
          return (
            <Link
              key={t.href}
              href={t.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex h-14 flex-col items-center justify-center gap-1 text-[11px] font-medium",
                active ? "text-brand-700" : "text-ink-500",
              )}
            >
              <Icon className="size-5" strokeWidth={1.75} aria-hidden />
              {t.label}
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-haspopup="dialog"
          className={cn(
            "flex h-14 flex-col items-center justify-center gap-1 text-[11px] font-medium",
            moreActive ? "text-brand-700" : "text-ink-500",
          )}
        >
          <Ellipsis className="size-5" strokeWidth={1.75} aria-hidden />
          More
        </button>
      </nav>

      <RD.Root open={open} onOpenChange={setOpen}>
        <RD.Portal>
          <RD.Overlay className="fixed inset-0 z-50 bg-ink-950/40 data-[state=open]:animate-fade-in md:hidden" />
          <RD.Content className="fixed inset-x-0 bottom-0 z-50 rounded-t-[16px] bg-white pb-[max(16px,env(safe-area-inset-bottom))] shadow-lg outline-none data-[state=open]:animate-sheet-in md:hidden">
            <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-ink-200" aria-hidden />
            <RD.Title className="px-5 pt-3 pb-2 text-h3">More</RD.Title>
            <RD.Description className="sr-only">Other sections and settings</RD.Description>
            <div className="px-4 pb-3">
              <GodownSwitcher />
            </div>
            <div className="grid grid-cols-3 gap-2 px-4">
              {MORE.map((m) => {
                const Icon = m.icon;
                return (
                  <button
                    key={m.href}
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      router.push(m.href);
                    }}
                    className={cn(
                      "flex h-20 flex-col items-center justify-center gap-2 rounded-lg border text-[13px] font-medium",
                      isActive(pathname, m.href) ? "border-brand-700 bg-brand-50 text-brand-700" : "border-ink-200 text-ink-700",
                    )}
                  >
                    <Icon className="size-5" strokeWidth={1.75} aria-hidden />
                    {m.label}
                  </button>
                );
              })}
            </div>
            <div className="mt-3 flex flex-col border-t border-ink-100 px-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setReset(true);
                }}
                className="flex h-11 items-center gap-3 rounded-md px-3 text-[14px] text-ink-700 hover:bg-ink-50"
              >
                <RotateCcw className="size-4 text-ink-500" aria-hidden /> Reset sample data
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  router.push("/");
                }}
                className="flex h-11 items-center gap-3 rounded-md px-3 text-[14px] text-ink-700 hover:bg-ink-50"
              >
                <ExternalLink className="size-4 text-ink-500" aria-hidden /> About Godown
              </button>
            </div>
          </RD.Content>
        </RD.Portal>
      </RD.Root>
    </>
  );
}
