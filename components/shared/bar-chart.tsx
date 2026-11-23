import { formatAxis, formatINR0 } from "@/lib/format";
import { cn } from "@/lib/utils";

export interface BarGroup {
  label: string;
  sublabel?: string;
  values: number[];
  partial?: boolean;
}

export interface Series {
  name: string;
  color: string;
}

function niceMax(v: number): number {
  if (v <= 0) return 100000;
  const exp = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / exp;
  const steps = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
  const step = steps.find((s) => n <= s) ?? 10;
  return step * exp;
}

/**
 * Lightweight grouped bar chart in plain CSS (matches the mockups; no chart library).
 * Max three series (Design.md §3.4). Accessible via role="img" + a full text summary.
 */
export function BarChart({
  groups,
  series,
  height = 180,
  ariaLabel,
  barWidth = 18,
  className,
}: {
  groups: BarGroup[];
  series: Series[];
  height?: number;
  ariaLabel: string;
  barWidth?: number;
  className?: string;
}) {
  const max = niceMax(Math.max(...groups.flatMap((g) => g.values), 0));
  return (
    <div className={cn("flex gap-3", className)}>
      <div
        className="flex flex-col justify-between text-right text-[12px] text-ink-500 tabular-nums"
        style={{ height }}
        aria-hidden
      >
        <span>{formatAxis(max)}</span>
        <span>{formatAxis(max / 2)}</span>
        <span>0</span>
      </div>
      <div
        role="img"
        aria-label={ariaLabel}
        className="grid min-w-0 flex-1 gap-2 sm:gap-3"
        style={{ gridTemplateColumns: `repeat(${groups.length}, minmax(0, 1fr))` }}
      >
        {groups.map((g, gi) => (
          <div key={gi} className="flex min-w-0 flex-col gap-2">
            <div
              className="relative flex items-end justify-center gap-1 border-b border-ink-200"
              style={{ height }}
            >
              <div className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-ink-100" aria-hidden />
              {g.values.map((v, si) => (
                <div
                  key={si}
                  title={`${series[si]?.name} · ${g.label}${g.partial ? " (so far)" : ""}: ${formatINR0(v)}`}
                  className="relative rounded-t-[4px] transition-[height] duration-300 ease-out"
                  style={{
                    width: barWidth,
                    maxWidth: "45%",
                    height: `${Math.max(v > 0 ? 2 : 0, (v / max) * height)}px`,
                    background: series[si]?.color,
                    opacity: g.partial ? 0.55 : 1,
                  }}
                />
              ))}
            </div>
            <div
              className={cn(
                "flex flex-col items-center text-center",
                // On narrow screens with many groups, label every other one to avoid overlap
                groups.length > 5 && gi % 2 === 1 && gi !== groups.length - 1 && "max-sm:invisible",
              )}
            >
              {g.sublabel ? <span className="truncate text-[12px] font-medium text-ink-950 tabular-nums max-sm:text-[11px]">{g.sublabel}</span> : null}
              <span className="max-w-full truncate text-[12px] text-ink-500 max-sm:text-[11px]">
                {g.label}
                {g.partial ? <span className="max-sm:hidden"> · so far</span> : null}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function Legend({ series }: { series: Series[] }) {
  return (
    <div className="flex flex-wrap gap-4 text-small text-ink-700">
      {series.map((s) => (
        <span key={s.name} className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-[3px]" style={{ background: s.color }} aria-hidden />
          {s.name}
        </span>
      ))}
    </div>
  );
}
