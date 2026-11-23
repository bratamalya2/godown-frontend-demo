"use client";

import { ChevronDown, Search, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Kbd } from "@/components/ui/misc";

/** List search box. `/` focuses it (see KeyboardShortcuts). Debounced into the URL. */
export function SearchInput({
  value,
  onChange,
  placeholder,
  label,
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  label: string;
  className?: string;
}) {
  const [local, setLocal] = useState(value);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => setLocal(value), [value]);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  return (
    <label
      className={cn(
        "flex h-9 w-full items-center gap-2 rounded-md border border-ink-200 bg-white px-2.5 text-ink-500 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand-500 sm:w-[280px]",
        className,
      )}
    >
      <Search className="size-4 shrink-0" aria-hidden />
      <input
        data-page-search
        aria-label={label}
        placeholder={placeholder}
        value={local}
        onChange={(e) => {
          const v = e.target.value;
          setLocal(v);
          if (timer.current) clearTimeout(timer.current);
          timer.current = setTimeout(() => onChange(v.trim()), 200);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape" && local) {
            e.stopPropagation();
            setLocal("");
            onChange("");
          }
        }}
        className="min-w-0 flex-1 border-0 bg-transparent text-[14px] text-ink-950 outline-none placeholder:text-ink-400"
      />
      {local ? (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => {
            setLocal("");
            onChange("");
          }}
          className="rounded p-0.5 text-ink-400 hover:text-ink-700"
        >
          <X className="size-3.5" />
        </button>
      ) : (
        <Kbd className="hidden sm:inline-flex">/</Kbd>
      )}
    </label>
  );
}

/** "Category: All ▾" — a native select styled as a secondary button. */
export function FilterSelect({
  label,
  value,
  onChange,
  options,
  allLabel = "All",
  className,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  allLabel?: string;
  className?: string;
}) {
  const current = options.find((o) => o.value === value)?.label ?? allLabel;
  const active = value !== "" && value !== "all";
  return (
    <div
      className={cn(
        "relative inline-flex h-9 items-center gap-1.5 rounded-md border bg-white pr-8 pl-3 text-[14px] font-medium whitespace-nowrap focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand-500 hover:bg-ink-50",
        active ? "border-brand-700 text-brand-800" : "border-ink-200 text-ink-950",
        className,
      )}
    >
      <span className={active ? "text-brand-700" : "text-ink-500"}>{label}:</span>
      <span>{current}</span>
      <ChevronDown className="pointer-events-none absolute right-2.5 size-4 text-ink-500" aria-hidden />
      <select
        aria-label={label}
        value={value || "all"}
        onChange={(e) => onChange(e.target.value)}
        className="absolute inset-0 cursor-pointer opacity-0"
      >
        <option value="all">{allLabel}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function Chip({
  active,
  onClick,
  count,
  children,
  icon,
}: {
  active: boolean;
  onClick: () => void;
  count?: number;
  children: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[13px] font-medium whitespace-nowrap transition-colors duration-[120ms]",
        active ? "border-ink-950 bg-ink-950 text-white" : "border-ink-200 bg-white text-ink-700 hover:bg-ink-50",
      )}
    >
      {icon}
      {children}
      {count !== undefined ? (
        <span className={cn("tabular-nums", active ? "text-ink-300" : "text-ink-500")}>{count}</span>
      ) : null}
    </button>
  );
}

export function Tabs<K extends string>({
  tabs,
  value,
  onChange,
  label,
  className,
}: {
  tabs: { key: K; label: string; count?: number }[];
  value: K;
  onChange: (k: K) => void;
  label: string;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className={cn("flex gap-6 overflow-x-auto border-b border-ink-200 px-5 [scrollbar-width:none]", className)}
    >
      {tabs.map((t) => {
        const on = t.key === value;
        return (
          <button
            key={t.key}
            role="tab"
            type="button"
            aria-selected={on}
            onClick={() => onChange(t.key)}
            className={cn(
              "-mb-px inline-flex h-11 shrink-0 items-center gap-1.5 border-b-2 px-0.5 text-[14px] font-medium whitespace-nowrap transition-colors",
              on ? "border-brand-700 text-ink-950" : "border-transparent text-ink-500 hover:text-ink-950",
            )}
          >
            {t.label}
            {t.count !== undefined ? (
              <span
                className={cn(
                  "rounded-full px-[7px] py-px text-[12px] tabular-nums",
                  on ? "bg-brand-50 text-brand-700" : "bg-ink-100 text-ink-500",
                )}
              >
                {t.count}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

export function ClearFilters({ onClick, show }: { onClick: () => void; show: boolean }) {
  if (!show) return null;
  return (
    <button type="button" onClick={onClick} className="text-[14px] font-medium text-brand-700 hover:text-brand-800">
      Clear filters
    </button>
  );
}

export function FilterBar({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("flex flex-wrap items-center gap-2 px-4 py-3 sm:px-5", className)}>{children}</div>;
}
