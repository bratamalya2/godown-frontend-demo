"use client";

import Link from "next/link";
import { CircleCheck, CircleX, TriangleAlert } from "lucide-react";
import { useMemo } from "react";
import {
  ChartCard,
  GroupedBars,
  InsightNote,
  Legend,
  SERIES,
  STATUS_COLOR,
  StackedBar,
  Timeline,
  type TimelineMarker,
} from "@/components/charts";
import { Hydrated } from "@/components/layout/page";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { downloadCSV } from "@/lib/csv";
import { weeklySeries, type SupplierRating } from "@/lib/domain/analytics";
import { addDays, calendarDaysBetween, istParts, startOfDayIST } from "@/lib/domain/dates";
import { grandTotal } from "@/lib/domain/money";
import { pendingPurchases } from "@/lib/domain/selectors";
import {
  formatAxis,
  formatDate,
  formatINR0,
  formatNumber,
  formatShortDate,
  plural,
  toDateInput,
} from "@/lib/format";
import { useInventory } from "@/lib/store/inventory-store";
import { cn } from "@/lib/utils";
import { scoresInRange, units } from "./purchases-data";
import { rangeText } from "./range";
import { ReportKpi, ReportShell, useReportRange } from "./report-shell";
import { ReportTable } from "./shared";

const TARGET = 0.9;
const RATING: Record<
  SupplierRating,
  { tone: "success" | "warning" | "danger"; icon: typeof CircleCheck; color: string }
> = {
  Reliable: { tone: "success", icon: CircleCheck, color: STATUS_COLOR.good },
  Watch: { tone: "warning", icon: TriangleAlert, color: STATUS_COLOR.warn },
  "At risk": { tone: "danger", icon: CircleX, color: STATUS_COLOR.bad },
};
/** Supplier identity colours: the categorical slots in fixed supplier order (never by rank). */
const SUPPLIER_SLOTS = ["#f47230", "#0d9488", "#6366f1", "#ee7fac", "#257de0"];

function PurchasesReportContent() {
  const data = useInventory();
  const rs = useReportRange("last-90");
  const { range, now } = rs;

  const sc = useMemo(
    () => scoresInRange(data, range),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data.purchases, data.suppliers, range.from.getTime(), range.to.getTime()],
  );
  const pending = useMemo(() => pendingPurchases(data, now), [data, now]);
  const weeks = useMemo(() => weeklySeries(data, now, 8), [data, now]);
  const t = sc.totals;
  const slower = t.avgLead - t.promisedLead;

  const scoreRows = [...sc.rows]
    .filter((r) => r.pos > 0)
    .sort((a, b) => b.onTimePct - a.onTimePct || b.spend - a.spend);
  const supplierIds = Object.keys(data.suppliers);
  const colorOf = (id: string) => SUPPLIER_SLOTS[supplierIds.indexOf(id) % SUPPLIER_SLOTS.length]!;
  const bySpend = [...sc.rows].filter((r) => r.spend > 0).sort((a, b) => b.spend - a.spend);
  const top = bySpend[0];
  const weakest = [...scoreRows].sort((a, b) => a.onTimePct - b.onTimePct)[0];

  // arrivals: 2 days back to 12 days ahead
  const start = addDays(startOfDayIST(now), -2);
  const days = Array.from({ length: 15 }, (_, i) => {
    const d = addDays(start, i);
    const p = istParts(d);
    const wd = new Date(d.getTime() + 5.5 * 3600e3).getUTCDay();
    return {
      label: i === 0 || p.day === 1 ? formatShortDate(d) : String(p.day),
      weekend: wd === 0,
    };
  });
  const markers: TimelineMarker[] = pending.list.flatMap((po) => {
    const idx = Math.max(0, calendarDaysBetween(start, po.expectedDate));
    if (idx > 14) return [];
    const late = calendarDaysBetween(po.expectedDate, now);
    const sup = data.suppliers[po.supplierId]?.name ?? "";
    const where = `${formatNumber(units(po))} units → ${data.godowns[po.godownId]?.name ?? ""}`;
    const tone: TimelineMarker["tone"] = late > 0 ? "late" : late >= -1 ? "due" : "upcoming";
    const sub =
      late > 0
        ? `Due ${formatShortDate(po.expectedDate)} · ${plural(late, "day")} late`
        : late === 0
          ? `Today · ${where}`
          : late === -1
            ? `Tomorrow · ${where}`
            : `${formatShortDate(po.expectedDate)} · ${where}`;
    return [
      { key: po.id, day: idx, label: `${po.id} · ${sup}`, sub, tone, href: `/purchases/${po.id}` },
    ];
  });

  const exportCsv = () =>
    downloadCSV(
      `purchase-report-${toDateInput(range.from)}-to-${toDateInput(addDays(range.to, -1))}`,
      [
        [
          "Supplier",
          "POs received",
          "On time",
          "On-time %",
          "Average lead (days)",
          "Promised lead (days)",
          "Spend incl. GST",
          "Rating",
        ],
        ...sc.rows.map((r) => [
          r.supplier.name,
          r.pos,
          r.onTime,
          r.pos ? Math.round(r.onTimePct * 100) : "",
          r.pos ? r.avgLead.toFixed(1) : "",
          r.promisedLead,
          r.spend.toFixed(2),
          r.pos ? r.rating : "",
        ]),
        [],
        [
          "PO no.",
          "Supplier",
          "Godown",
          "Order date",
          "Expected",
          "Received",
          "Lead (days)",
          "Total",
        ],
        ...sc.received
          .sort((a, b) => a.receivedAt!.localeCompare(b.receivedAt!))
          .map((po) => [
            po.id,
            data.suppliers[po.supplierId]?.name,
            data.godowns[po.godownId]?.name,
            formatDate(po.orderDate),
            formatDate(po.expectedDate),
            formatDate(po.receivedAt!),
            (
              (new Date(po.receivedAt!).getTime() - new Date(po.orderDate).getTime()) /
              864e5
            ).toFixed(1),
            grandTotal(po.lines).toFixed(2),
          ]),
      ],
    );

  const weekData = weeks.map((w) => ({
    label: formatShortDate(w.start),
    tooltipLabel: `Week of ${formatShortDate(w.start)}`,
    purchases: w.purchases,
    sales: w.sales,
  }));

  return (
    <ReportShell
      tab="purchases"
      rangeState={rs}
      onExport={exportCsv}
      description={`Purchase report · ${rs.preset === "last-90" ? "last 90 days, " : ""}${rangeText(range)}`}
    >
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <ReportKpi
          label="Total spend"
          value={formatINR0(t.spend)}
          sub={`${plural(t.pos, "order")} received`}
        />
        <ReportKpi
          label="On-time deliveries"
          value={t.pos ? `${Math.round(t.onTimePct * 100)}%` : "—"}
          sub={`${t.onTime} of ${t.pos} · target ${Math.round(TARGET * 100)}%`}
          tone={t.pos && t.onTimePct < TARGET ? "warning" : "success"}
        />
        <ReportKpi
          label="Average lead time"
          value={t.pos ? `${t.avgLead.toFixed(1)} days` : "—"}
          sub={
            t.pos
              ? `${Math.abs(slower).toFixed(1)} days ${slower > 0 ? "slower" : "faster"} than promised`
              : "no deliveries"
          }
        />
        <ReportKpi
          label="Pending now"
          value={formatINR0(pending.value)}
          sub={`${plural(pending.count, "order")} · ${pending.late.length} late`}
          tone={pending.late.length ? "danger" : undefined}
        />
      </div>

      <Card className="overflow-hidden">
        <CardHeader
          title="Supplier scorecard"
          description={`Delivery record for each supplier · the black tick marks the ${Math.round(TARGET * 100)}% target`}
        />
        <ReportTable
          label="Supplier scorecard"
          columns={[
            { label: "Supplier" },
            { label: "POs", align: "right" },
            { label: `On time (target ${Math.round(TARGET * 100)}%)` },
            { label: "Actual lead", align: "right", hideBelow: "sm" },
            { label: "Promised", align: "right", hideBelow: "md" },
            { label: "Spend", align: "right" },
            { label: "Rating" },
          ]}
          rows={scoreRows.map((r) => {
            const R = RATING[r.rating];
            const diff = r.avgLead - r.promisedLead;
            return {
              key: r.supplier.id,
              cells: [
                <Link
                  key="n"
                  href={`/suppliers/${r.supplier.id}`}
                  className="font-medium text-ink-950 hover:text-brand-700"
                >
                  {r.supplier.name}
                </Link>,
                r.pos,
                <span key="b" className="flex items-center gap-3">
                  <span
                    className="relative h-1.5 w-28 shrink-0 rounded-full bg-ink-100"
                    role="img"
                    aria-label={`${Math.round(r.onTimePct * 100)}% on time`}
                  >
                    <span
                      className="absolute inset-y-0 left-0 rounded-full"
                      style={{ width: `${r.onTimePct * 100}%`, background: R.color }}
                    />
                    <span
                      className="absolute -top-1 h-3.5 w-[2px] rounded-full bg-ink-950"
                      style={{ left: `calc(${TARGET * 100}% - 1px)` }}
                      aria-hidden
                    />
                  </span>
                  <span className="text-[13px] font-semibold text-ink-950 tabular-nums">
                    {Math.round(r.onTimePct * 100)}%
                  </span>
                </span>,
                <span key="l" className="whitespace-nowrap">
                  {r.avgLead.toFixed(1)} days{" "}
                  <span className={cn("text-[12px]", diff > 0.05 ? "text-danger" : "text-success")}>
                    ({diff > 0 ? "+" : diff < 0 ? "−" : ""}
                    {Math.abs(diff).toFixed(1)})
                  </span>
                </span>,
                `${r.promisedLead} days`,
                formatINR0(r.spend),
                <Badge key="r" tone={R.tone} icon={R.icon}>
                  {r.rating}
                </Badge>,
              ],
            };
          })}
        />
        {!scoreRows.length ? (
          <p className="px-5 py-8 text-center text-small text-ink-500">
            No deliveries in this period.
          </p>
        ) : null}
      </Card>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <ChartCard
          title="Purchases received per week"
          subtitle="At cost, last 8 weeks · sales shown alongside for comparison"
          legend={
            <Legend
              items={[
                { label: "Sales", color: SERIES.sales },
                { label: "Purchases received", color: SERIES.purchases },
              ]}
            />
          }
          table={{
            columns: [
              { label: "Week of" },
              { label: "Sales (net)", align: "right" },
              { label: "Received at cost", align: "right" },
            ],
            rows: weekData.map((w) => [w.label, formatINR0(w.sales), formatINR0(w.purchases)]),
          }}
        >
          <GroupedBars
            data={weekData}
            series={[
              { key: "sales", name: "Sales", color: SERIES.sales },
              { key: "purchases", name: "Purchases received", color: SERIES.purchases },
            ]}
            formatAxis={formatAxis}
            formatValue={formatINR0}
            height={230}
            label={`Purchases received per week at cost, with sales: ${weekData.map((w) => `week of ${w.label} received ${formatINR0(w.purchases)}, sold ${formatINR0(w.sales)}`).join("; ")}.`}
          />
        </ChartCard>

        <ChartCard
          title="Spend by supplier"
          subtitle={rangeText(range)}
          table={{
            columns: [
              { label: "Supplier" },
              { label: "Spend", align: "right" },
              { label: "Share", align: "right" },
            ],
            rows: bySpend.map((r) => [
              r.supplier.name,
              formatINR0(r.spend),
              `${t.spend ? ((r.spend / t.spend) * 100).toFixed(1) : 0}%`,
            ]),
          }}
          note={
            top && weakest ? (
              <InsightNote tone="warning">
                {top.supplier.name} takes {Math.round((top.spend / (t.spend || 1)) * 100)}% of spend
                and is on time {Math.round(top.onTimePct * 100)}% of the time.
                {weakest.supplier.id !== top.supplier.id && weakest.onTimePct < 0.7 ? (
                  <>
                    {" "}
                    {weakest.supplier.name} is the weak link at{" "}
                    <b>{Math.round(weakest.onTimePct * 100)}%</b>: order{" "}
                    {Math.max(1, Math.round(weakest.avgLead - weakest.promisedLead))}{" "}
                    {Math.round(weakest.avgLead - weakest.promisedLead) > 1 ? "days" : "day"}{" "}
                    earlier, or add a second supplier.
                  </>
                ) : null}
              </InsightNote>
            ) : undefined
          }
        >
          <StackedBar
            legend
            height={12}
            format={formatINR0}
            label={`Spend by supplier: ${bySpend.map((r) => `${r.supplier.name} ${formatINR0(r.spend)}`).join(", ")}.`}
            segments={bySpend.map((r) => ({
              key: r.supplier.id,
              label: r.supplier.name,
              value: r.spend,
              color: colorOf(r.supplier.id),
              href: `/suppliers/${r.supplier.id}`,
            }))}
          />
        </ChartCard>
      </div>

      <ChartCard
        title="Arriving in the next 2 weeks"
        subtitle="Pending purchase orders by expected date"
        table={{
          columns: [
            { label: "PO" },
            { label: "Supplier" },
            { label: "Expected" },
            { label: "Units", align: "right" },
            { label: "Value", align: "right" },
          ],
          rows: pending.list.map((po) => [
            po.id,
            data.suppliers[po.supplierId]?.name,
            formatDate(po.expectedDate),
            units(po),
            formatINR0(grandTotal(po.lines)),
          ]),
        }}
      >
        {markers.length ? (
          <Timeline
            days={days}
            todayIndex={2}
            markers={markers}
            label={`Pending deliveries: ${markers.map((m) => `${m.label}, ${m.sub}`).join("; ")}.`}
          />
        ) : (
          <p className="py-6 text-center text-small text-ink-500">
            Nothing is due in the next two weeks.
          </p>
        )}
      </ChartCard>
    </ReportShell>
  );
}

export function PurchasesReport() {
  return (
    <Hydrated>
      <PurchasesReportContent />
    </Hydrated>
  );
}
