"use client";

import * as RD from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  size?: "md" | "form";
}

/**
 * Centered dialog on desktop; bottom sheet under 768 px (mockup: Mobile receive PO).
 * Radix handles focus trap, Esc and returning focus to the trigger.
 */
export function Dialog({ open, onOpenChange, title, description, icon, children, footer, size = "md" }: DialogProps) {
  return (
    <RD.Root open={open} onOpenChange={onOpenChange}>
      <RD.Portal>
        <RD.Overlay className="fixed inset-0 z-50 bg-ink-950/40 data-[state=open]:animate-fade-in" />
        <RD.Content
          className={cn(
            "fixed z-50 flex max-h-[92dvh] flex-col bg-white shadow-lg outline-none",
            // mobile sheet
            "inset-x-0 bottom-0 rounded-t-[16px] data-[state=open]:animate-sheet-in",
            // desktop dialog
            "md:inset-auto md:top-1/2 md:left-1/2 md:w-[calc(100%-32px)] md:rounded-lg md:data-[state=open]:animate-dialog-in md:[transform:translate(-50%,-50%)]",
            size === "form" ? "md:max-w-[560px]" : "md:max-w-[480px]",
          )}
        >
          <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-ink-200 md:hidden" aria-hidden />
          <div className="flex items-start gap-3 px-5 pt-4 pb-3 md:px-6 md:pt-5">
            {icon}
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <RD.Title className="text-h3 text-ink-950">{title}</RD.Title>
              {description ? (
                <RD.Description className="text-small text-ink-500">{description}</RD.Description>
              ) : (
                <RD.Description className="sr-only">Dialog</RD.Description>
              )}
            </div>
            <RD.Close
              className="-mt-1 -mr-2 inline-flex size-8 items-center justify-center rounded-md text-ink-500 hover:bg-ink-100 hover:text-ink-950"
              aria-label="Close"
            >
              <X className="size-4" />
            </RD.Close>
          </div>
          {children ? <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-2 md:px-6">{children}</div> : null}
          {footer ? (
            <div className="flex flex-col-reverse gap-2 border-t border-ink-100 px-5 py-4 pb-[max(16px,env(safe-area-inset-bottom))] md:flex-row md:justify-end md:px-6 md:pb-4 [&>*]:w-full md:[&>*]:w-auto">
              {footer}
            </div>
          ) : null}
        </RD.Content>
      </RD.Portal>
    </RD.Root>
  );
}

export function DialogIcon({ tone = "brand", children }: { tone?: "brand" | "danger" | "warning"; children: ReactNode }) {
  const cls =
    tone === "danger"
      ? "bg-danger-bg text-danger"
      : tone === "warning"
        ? "bg-warning-bg text-warning"
        : "bg-brand-50 text-brand-700";
  return (
    <span className={cn("inline-flex size-10 shrink-0 items-center justify-center rounded-full [&_svg]:size-5", cls)}>
      {children}
    </span>
  );
}

/** "Effect summary" box used in stock-changing confirmations. */
export function EffectBox({ children, tone = "brand" }: { children: ReactNode; tone?: "brand" | "warning" | "danger" }) {
  const cls =
    tone === "warning"
      ? "border-warning-border bg-warning-bg text-warning"
      : tone === "danger"
        ? "border-[#FECDD3] bg-danger-bg text-danger"
        : "border-brand-100 bg-brand-50 text-brand-800";
  return <div className={cn("flex items-start gap-2 rounded-md border px-3 py-2.5 text-small", cls)}>{children}</div>;
}
