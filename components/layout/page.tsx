"use client";

import type { ReactNode } from "react";
import { Skeleton } from "@/components/ui/misc";
import { useHydrated } from "@/lib/store/use-hydrated";
import { cn } from "@/lib/utils";

export function Page({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("mx-auto flex w-full max-w-[1280px] flex-col gap-6 px-4 pt-5 pb-10 md:px-6 md:pt-7 lg:px-8 lg:pb-12", className)}>
      {children}
    </div>
  );
}

export function PageHeader({
  title,
  eyebrow,
  description,
  actions,
  badge,
  titleClassName,
}: {
  title: ReactNode;
  eyebrow?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  badge?: ReactNode;
  titleClassName?: string;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-1">
        {eyebrow ? <span className="text-small text-ink-500">{eyebrow}</span> : null}
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className={cn("text-h1 text-ink-950", titleClassName)}>{title}</h1>
          {badge}
        </div>
        {description ? <p className="text-[14px] text-ink-500">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

/** Pages read browser-persisted data; render a layout-matching skeleton until it is loaded. */
export function Hydrated({ children, fallback }: { children: ReactNode; fallback?: ReactNode }) {
  const ready = useHydrated();
  if (!ready) return <>{fallback ?? <PageSkeleton />}</>;
  return <>{children}</>;
}

export function PageSkeleton({ tiles = 4, rows = 8 }: { tiles?: number; rows?: number }) {
  return (
    <Page>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      {tiles ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: tiles }).map((_, i) => (
            <div key={i} className="flex flex-col gap-3 rounded-lg border border-ink-200 bg-white p-5">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-8 w-32" />
              <Skeleton className="h-3 w-40" />
            </div>
          ))}
        </div>
      ) : null}
      <div className="overflow-hidden rounded-lg border border-ink-200 bg-white">
        <div className="flex gap-3 border-b border-ink-200 p-4">
          <Skeleton className="h-9 w-64" />
          <Skeleton className="h-9 w-32" />
          <Skeleton className="h-9 w-32" />
        </div>
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 border-b border-ink-100 px-4 py-4 last:border-0">
            <div className="flex flex-1 flex-col gap-1.5">
              <Skeleton className="h-3.5 w-48" />
              <Skeleton className="h-3 w-24" />
            </div>
            <Skeleton className="h-3.5 w-16" />
            <Skeleton className="h-3.5 w-20" />
            <Skeleton className="h-5 w-20 rounded-full" />
          </div>
        ))}
      </div>
    </Page>
  );
}

export function NotFoundState({ title, description, action }: { title: string; description: string; action: ReactNode }) {
  return (
    <Page>
      <div className="flex flex-col items-center gap-3 rounded-lg border border-ink-200 bg-white px-6 py-16 text-center">
        <span className="font-mono text-[13px] text-ink-500">404</span>
        <h1 className="text-h2">{title}</h1>
        <p className="max-w-md text-small text-ink-500">{description}</p>
        <div className="mt-2">{action}</div>
      </div>
    </Page>
  );
}
