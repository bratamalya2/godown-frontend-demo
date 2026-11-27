"use client";

import Link from "next/link";
import { ChevronRight, CircleCheck, FileText, ReceiptText } from "lucide-react";
import type { ReactNode } from "react";
import { StackedBar, STATUS_COLOR } from "@/components/charts";
import { Card } from "@/components/ui/card";
import { avgDaysToPay, receivablesByAge } from "@/lib/domain/analytics";
import { inRange, startOfMonthIST } from "@/lib/domain/dates";
import { grandTotal } from "@/lib/domain/money";
import type { InventoryState } from "@/lib/domain/types";
import { formatINR0, plural } from "@/lib/format";
import { cn } from "@/lib/utils";

const monthName = (d: Date) =>
  new Intl.DateTimeFormat("en-GB", { month: "long", timeZone: "Asia/Kolkata" }).format(d);

/** Draft → Awaiting payment → Paid this month (Functional.md FR-24). */
export function salesPipeline(s: InventoryState, now: Date, scope: string) {
  const all = Object.values(s.sales).filter((so) => scope === "all" || so.godownId === scope);
  const sum = (list: typeof all) => list.reduce((a, so) => a + grandTotal(so.lines), 0);
  const monthStart = startOfMonthIST(now);
  const drafts = all.filter((so) => so.status === "draft");
  const awaiting = all.filter((so) => so.status === "invoiced");
  const invoicedThisMonth = all.filter(
    (so) =>
      (so.status === "invoiced" || so.status === "paid") &&
      so.invoicedAt &&
      inRange(so.invoicedAt, monthStart, now),
  );
  const paid = invoicedThisMonth.filter((so) => so.status === "paid");
  const invoicedValue = sum(invoicedThisMonth);
  return {
    drafts: { count: drafts.length, value: sum(drafts) },
    awaiting: { count: awaiting.length, value: sum(awaiting) },
    paid: {
      count: paid.length,
      value: sum(paid),
      share: invoicedValue > 0 ? sum(paid) / invoicedValue : 0,
    },
    daysToPay: avgDaysToPay(s, monthStart, now),
    month: monthName(now),
  };
}

function Stage({
  icon,
  tone,
  label,
  value,
  note,
  href,
  className,
}: {
  icon: ReactNode;
  tone: "neutral" | "info" | "success";
  label: string;
  value: string;
  note: string;
  href: string;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "flex min-w-0 flex-col gap-1.5 rounded-lg border border-ink-200 px-4 py-3.5 transition-colors duration-[120ms] hover:border-brand-700",
        className,
      )}
    >
      <span className="flex items-center gap-2 text-[13px] font-medium text-ink-700">
        <span
          className={cn(
            "inline-flex size-6 items-center justify-center rounded-md [&_svg]:size-3.5",
            tone === "neutral" && "bg-ink-100 text-ink-600",
            tone === "info" && "bg-info-bg text-info",
            tone === "success" && "bg-success-bg text-success",
          )}
          aria-hidden
        >
          {icon}
        </span>
        {label}
      </span>
      <span className="text-[22px] leading-7 font-semibold tracking-[-0.01em] text-ink-950 tabular-nums">
        {value}
      </span>
      <span className="text-[12px] text-ink-500">{note}</span>
    </Link>
  );
}

export function OrderPipelineCard({
  data,
  now,
  scope,
}: {
  data: InventoryState;
  now: Date;
  scope: string;
}) {
  const p = salesPipeline(data, now, scope);
  const Arrow = () => (
    <ChevronRight
      className="hidden size-4 shrink-0 self-center text-ink-400 sm:block"
      aria-hidden
    />
  );
  return (
    <Card className="flex flex-col gap-4 p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 className="text-h2 text-ink-950">Order pipeline</h2>
        {p.daysToPay !== null ? (
          <span className="text-[13px] text-ink-500">
            {p.month} · customers pay in{" "}
            <b className="font-semibold text-ink-950">{Math.round(p.daysToPay)} days</b> on average
          </span>
        ) : null}
      </div>
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto]">
        <Stage
          icon={<FileText strokeWidth={1.75} />}
          tone="neutral"
          label="Draft"
          value={formatINR0(p.drafts.value)}
          note={`${plural(p.drafts.count, "order")} · no stock used yet`}
          href="/sales?status=draft&range=any"
        />
        <Arrow />
        <Stage
          icon={<ReceiptText strokeWidth={1.75} />}
          tone="info"
          label="Awaiting payment"
          value={formatINR0(p.awaiting.value)}
          note={`${plural(p.awaiting.count, "invoice")} · stock already out`}
          href="/sales?status=invoiced&range=any"
        />
        <Arrow />
        <Stage
          icon={<CircleCheck strokeWidth={1.75} />}
          tone="success"
          label={`Paid in ${p.month}`}
          value={formatINR0(p.paid.value)}
          note={`${plural(p.paid.count, "invoice")} · ${Math.round(p.paid.share * 100)}% of invoiced`}
          href="/sales?status=paid&range=this-month"
          className="sm:col-span-3"
        />
      </div>
    </Card>
  );
}

const AGE_COLORS = ["#0f766e", STATUS_COLOR.warn, "#ea580c", STATUS_COLOR.bad];

export function UnpaidByAgeCard({
  data,
  now,
  scope,
}: {
  data: InventoryState;
  now: Date;
  scope: string;
}) {
  const r = receivablesByAge(data, now, scope);
  return (
    <Card className="flex flex-col gap-4 p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 className="text-h2 text-ink-950">Unpaid by age</h2>
        {r.overdue > 0 ? (
          <Link
            href="/sales?status=overdue&range=any"
            className="text-[13px] font-medium text-danger hover:underline"
          >
            {formatINR0(r.overdue)} overdue
          </Link>
        ) : (
          <span className="text-[13px] text-success">Nothing overdue</span>
        )}
      </div>
      {r.total > 0 ? (
        <StackedBar
          label={`${formatINR0(r.total)} unpaid across ${plural(r.count, "invoice")}; ${formatINR0(r.overdue)} is overdue.`}
          height={12}
          legend
          format={formatINR0}
          segments={r.buckets.map((b, i) => ({
            key: b.bucket,
            label: b.bucket,
            value: b.value,
            color: AGE_COLORS[i]!,
            href: i === 0 ? "/sales?status=invoiced&range=any" : "/sales?status=overdue&range=any",
          }))}
        />
      ) : (
        <p className="text-small text-ink-500">Every invoice is paid.</p>
      )}
    </Card>
  );
}
