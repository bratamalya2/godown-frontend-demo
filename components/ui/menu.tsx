"use client";

import * as DM from "@radix-ui/react-dropdown-menu";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

export const Menu = DM.Root;
export const MenuTrigger = DM.Trigger;

export function MenuContent({
  className,
  align = "end",
  children,
  ...props
}: ComponentProps<typeof DM.Content>) {
  return (
    <DM.Portal>
      <DM.Content
        align={align}
        sideOffset={6}
        className={cn(
          "z-50 min-w-[200px] rounded-lg border border-ink-200 bg-white p-1 shadow-md data-[state=open]:animate-fade-in",
          className,
        )}
        {...props}
      >
        {children}
      </DM.Content>
    </DM.Portal>
  );
}

export function MenuItem({
  className,
  icon,
  children,
  hint,
  danger,
  ...props
}: ComponentProps<typeof DM.Item> & { icon?: ReactNode; hint?: ReactNode; danger?: boolean }) {
  return (
    <DM.Item
      className={cn(
        "flex h-9 cursor-pointer items-center gap-2.5 rounded-md px-2.5 text-[14px] text-ink-700 outline-none select-none data-[disabled]:pointer-events-none data-[disabled]:text-ink-400 data-[highlighted]:bg-ink-100 data-[highlighted]:text-ink-950 [&_svg]:size-4 [&_svg]:text-ink-500",
        danger && "text-danger data-[highlighted]:bg-danger-bg data-[highlighted]:text-danger [&_svg]:text-danger",
        className,
      )}
      {...props}
    >
      {icon}
      <span className="flex-1">{children}</span>
      {hint ? <span className="text-[12px] text-ink-400">{hint}</span> : null}
    </DM.Item>
  );
}

export function MenuLabel({ children }: { children: ReactNode }) {
  return <DM.Label className="px-2.5 pt-2 pb-1 caption">{children}</DM.Label>;
}

export function MenuSeparator() {
  return <DM.Separator className="my-1 h-px bg-ink-100" />;
}
