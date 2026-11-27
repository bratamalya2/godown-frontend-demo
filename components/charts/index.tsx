"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/misc";

/** Recharts charts, code-split so the library loads only where a chart is shown. */
const loading = (h: number) =>
  function ChartSkeleton() {
    return (
      <div style={{ height: h }}>
        <Skeleton className="size-full" />
      </div>
    );
  };

export const GroupedBars = dynamic(() => import("./rc").then((m) => m.GroupedBars), { ssr: false, loading: loading(220) });
export const SimpleBars = dynamic(() => import("./rc").then((m) => m.SimpleBars), { ssr: false, loading: loading(150) });
export const StepLine = dynamic(() => import("./rc").then((m) => m.StepLine), { ssr: false, loading: loading(240) });
export const Waterfall = dynamic(() => import("./rc").then((m) => m.Waterfall), { ssr: false, loading: loading(240) });
export const Pareto = dynamic(() => import("./rc").then((m) => m.Pareto), { ssr: false, loading: loading(220) });

export type { GroupedBarsProps, StepLineProps, WaterfallStep } from "./rc";
export * from "./chart-card";
export * from "./simple";
export * from "./tokens";
