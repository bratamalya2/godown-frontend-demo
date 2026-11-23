"use client";

import { useEffect, type ReactNode } from "react";
import { AdjustDialog, ResetDialog, ShortcutsDialog, TransferDialog } from "@/components/stock/stock-dialogs";
import { useInventory } from "@/lib/store/inventory-store";
import { useUI } from "@/lib/store/ui-store";
import { CommandMenu } from "./command-menu";
import { MobileTabBar } from "./mobile-tab-bar";
import { Sidebar } from "./sidebar";
import { Topbar } from "./topbar";

function isTyping(el: EventTarget | null) {
  const t = el as HTMLElement | null;
  if (!t) return false;
  return t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName);
}

/** ⌘K palette, N new menu, / search, ? shortcuts (Design.md §10). */
function KeyboardShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const ui = useUI.getState();
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        ui.setPalette(!ui.palette);
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
      if (document.querySelector("[role=dialog],[role=menu]")) return;
      if (e.key === "/") {
        const input = document.querySelector<HTMLInputElement>("[data-page-search]");
        e.preventDefault();
        if (input && input.offsetParent !== null) input.focus();
        else ui.setPalette(true);
      } else if (e.key === "n" || e.key === "N") {
        const btn = Array.from(document.querySelectorAll<HTMLButtonElement>("[data-new-menu]")).find(
          (b) => b.offsetParent !== null,
        );
        if (btn) {
          e.preventDefault();
          btn.focus();
          btn.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, button: 0, pointerType: "mouse" }));
        }
      } else if (e.key === "?") {
        ui.setShortcuts(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return null;
}

/** Reads localStorage once on the client (Architecture §5 — avoids hydration mismatch). */
function StoreHydrator() {
  useEffect(() => {
    void useInventory.persist.rehydrate();
  }, []);
  return null;
}

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh bg-ink-50">
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-white px-3 py-2 text-brand-700 shadow-md focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to content
      </a>
      <StoreHydrator />
      <KeyboardShortcuts />
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar />
        <main id="main" className="flex-1 pb-20 md:pb-0">
          {children}
        </main>
      </div>
      <MobileTabBar />
      <CommandMenu />
      <TransferDialog />
      <AdjustDialog />
      <ResetDialog />
      <ShortcutsDialog />
    </div>
  );
}
