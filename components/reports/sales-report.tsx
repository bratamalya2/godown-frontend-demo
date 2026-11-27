"use client";

import Link from "next/link";
import { BarChart3 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo } from "react";
import {
  CATEGORY_COLOR,
  ChartCard,
  GroupedBars,
  Heatmap,
  InsightNote,
  Legend,
  SEQ,
  SERIES,
  TargetBars,
} from "@/components/charts";
import { Hydrated } from "@/components/layout/page";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { TwoLine } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/misc";
import { downloadCSV } from "@/lib/csv";
import { marginByCategory, salesByWeekday } from "@/lib/domain/analytics";
import { addDays } from "@/lib/domain/dates";
import { marginNote, weekdayNote } from "@/lib/domain/insights";
import { grandTotal, subtotal } from "@/lib/domain/money";
import { salesReport } from "@/lib/domain/selectors";
import {
  formatAxis,
  formatDate,
  formatINR0,
  formatLakh,
  formatNumber,
  formatShortDate,
  plural,
  toDateInput,
} from "@/lib/format";
import { useGodownFilter } from "@/lib/hooks/use-godown-filter";
import { useInventory } from "@/lib/store/inventory-store";
import { rangeShort, rangeText } from "./range";
import { ReportKpi, ReportShell, useReportRange } from "./report-shell";
import { ReportTable, ShareBar } from "./shared";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const monthName = (d: Date) => formatShortDate(d).split(" ")[1] ?? "";

function SalesReportContent() {
  const data = useInventory();
  const rs = useReportRange("this-month");
  const { range, compare, now, preset } = rs;
  const router = useRouter();
  // links from before the split used /reports?tab=stock|purchases
  const legacyTab = new URLSearchParams(rs.query).get("tab");
  useEffect(() => {
    if (legacyTab === "stock" || legacyTab === "purchases") router.replace(`/reports/${legacyTab}`);
  }, [legacyTab, router]);
  const gf = useGodownFilter();
  const scope = gf.value === "all" ? "all" : gf.value;

  const fromT = range.from.getTime();
  const toT = range.to.getTime();
  const cmpT = compare.from.getTime();
  const report = useMemo(
    () => salesReport(data, range, compare, now, scope),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data.sales, data.items, fromT, toT, cmpT, scope],
  );
  const grid = useMemo(() => salesByWeekday(data, now, 6), [data, now]);
  const margins = useMemo(
    () => marginByCategory(data, range.from, range.to),
    [data, range.from, range.to],
  );

  const sameMonth = preset === "this-month";
  const curName = sameMonth
    ? `${monthName(range.from)} ${range.from.getFullYear()}`
    : "This period";
  const prevName = sameMonth ? `Same days in ${monthName(compare.from)}` : "Previous period";
  const vsText = sameMonth ? `vs ${monthName(compare.from)}` : "vs previous period";
  const customers = new Set(report.invoices.map((so) => so.customerId)).size;
  const avgInvoice = report.count ? report.total / report.count : 0;

  // weekday note
  const wd = weekdayNote(grid);
  // margin note
  const mn = marginNote(margins);
  const overall = report.net > 0 ? report.margin / report.net : 0;
  const maxPct = Math.max(0.35, ...margins.map((m) => m.pct));
  const scale = maxPct * 1.15;
  const netRank = [...margins]
    .sort((a, b) => b.net - a.net)
    .findIndex((m) => m.category === mn.low?.category);
  const lift = mn.low ? Math.round((mn.low.net * 0.02) / 100) * 100 : 0;

  const exportCsv = () =>
    downloadCSV(
      `sales-report-${toDateInput(range.from)}-to-${toDateInput(addDays(range.to, -1))}`,
      [
        ["Invoice", "Customer", "Godown", "Invoice date", "Net", "GST", "Total", "Status"],
        ...[...report.invoices]
          .sort((a, b) => a.invoicedAt!.localeCompare(b.invoicedAt!))
          .map((so) => {
            const net = subtotal(so.lines);
            const total = grandTotal(so.lines);
            return [
              so.id,
              data.customers[so.customerId]?.name,
              data.godowns[so.godownId]?.name,
              formatDate(so.invoicedAt!),
              net.toFixed(2),
              (total - net).toFixed(2),
              total.toFixed(2),
              so.status,
            ];
          }),
        [],
        [
          "Total",
          "",
          "",
          "",
          report.net.toFixed(2),
          report.gst.toFixed(2),
          report.total.toFixed(2),
          "",
        ],
      ],
    );

  const weekly = report.buckets.map((b) => ({
    label: rangeShort({ from: b.from, to: b.to }),
    tooltipLabel: `Week of ${rangeShort({ from: b.from, to: b.to })}`,
    cur: b.net,
    prev: b.prevNet,
  }));

  return (
    <ReportShell
      tab="sales"
      rangeState={rs}
      onExport={exportCsv}
      description={`Sales report · ${rangeText(range)} · compared with ${rangeShort(compare)}`}
      banner={
        scope !== "all" ? (
          <div className="-mt-2 flex items-center gap-2 text-small text-ink-500">
            <Badge tone="brand">{data.godowns[scope]?.name} only</Badge>
            <button
              type="button"
              className="font-medium text-brand-700"
              onClick={() => gf.set("all")}
            >
              Show all godowns
            </button>
          </div>
        ) : null
      }
    >
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <ReportKpi
          label="Net sales"
          value={formatINR0(report.net)}
          sub={
            report.changePct === null
              ? plural(report.count, "invoice")
              : `${report.changePct >= 0 ? "▲" : "▼"} ${Math.abs(report.changePct).toFixed(1)}% ${vsText}`
          }
          tone={
            report.changePct === null ? undefined : report.changePct >= 0 ? "success" : "danger"
          }
        />
        <ReportKpi
          label="GST collected"
          value={formatINR0(report.gst)}
          sub={`Invoiced total ${formatINR0(report.total)}`}
        />
        <ReportKpi
          label="Gross margin"
          value={formatINR0(report.margin)}
          sub={`${report.marginPct.toFixed(1)}% of net sales`}
        />
        <ReportKpi
          label="Average invoice"
          value={formatINR0(avgInvoice)}
          sub={`${plural(report.count, "invoice")} · ${plural(customers, "customer")}`}
        />
      </div>

      <ChartCard
        title="Net sales by week"
        subtitle={`${plural(report.count, "invoice")} in the period · net of GST`}
        legend={
          <Legend
            items={[
              { label: curName, color: SERIES.sales },
              { label: prevName, color: SERIES.prev },
            ]}
          />
        }
        table={{
          columns: [
            { label: "Week" },
            { label: curName, align: "right" },
            { label: prevName, align: "right" },
          ],
          rows: weekly.map((w) => [w.label, formatINR0(w.cur), formatINR0(w.prev)]),
        }}
      >
        {weekly.length ? (
          <GroupedBars
            data={weekly}
            series={[
              { key: "cur", name: curName, color: SERIES.sales },
              { key: "prev", name: prevName, color: SERIES.prev },
            ]}
            formatAxis={formatAxis}
            formatValue={formatINR0}
            height={230}
            label={`Net sales by week: ${weekly.map((w) => `${w.label} ${formatINR0(w.cur)} against ${formatINR0(w.prev)}`).join("; ")}.`}
          />
        ) : (
          <EmptyState
            icon={BarChart3}
            title="No sales in this period"
            description="Pick a wider date range."
          />
        )}
        {weekly.length ? (
          <div
            className="grid gap-2 text-center"
            style={{ gridTemplateColumns: `repeat(${weekly.length}, minmax(0, 1fr))` }}
          >
            {weekly.map((w) => (
              <span key={w.label} className="text-[13px] font-semibold text-ink-950 tabular-nums">
                {formatINR0(w.cur)}
              </span>
            ))}
          </div>
        ) : null}
      </ChartCard>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <ChartCard
          title="When customers buy"
          subtitle="Net sales by weekday, last 6 weeks"
          table={{
            columns: [
              { label: "Week of" },
              ...DAYS.map((d) => ({ label: d, align: "right" as const })),
              { label: "Week", align: "right" },
            ],
            rows: grid.map((w) => [
              formatShortDate(w.start),
              ...w.days.map((v) => formatINR0(v)),
              formatINR0(w.total),
            ]),
          }}
          note={
            <InsightNote tone="info">
              {wd.best} bring in the most, about <b>{formatLakh(wd.bestAvg)}</b> on average.{" "}
              {wd.worst} are the quietest, about {formatLakh(wd.worstAvg)}.
            </InsightNote>
          }
        >
          <Heatmap
            columns={DAYS}
            rows={grid.map((w) => ({ label: formatShortDate(w.start), values: w.days }))}
            format={(v) => String(Math.round(v / 1000))}
            tooltip={(r, c, v) =>
              `${DAYS[c]}, week of ${formatShortDate(grid[r]!.start)}: ${formatINR0(v)}`
            }
            label={`Net sales by weekday over the last 6 weeks. ${wd.best} are busiest at about ${formatLakh(wd.bestAvg)}; ${wd.worst} are quietest.`}
          />
          <div className="flex flex-wrap items-center gap-1.5 text-[12px] text-ink-500" aria-hidden>
            Less
            {SEQ.map((c) => (
              <span key={c} className="h-2.5 w-5 rounded-[3px]" style={{ background: c }} />
            ))}
            More · values in ₹ thousand, net of GST
          </div>
        </ChartCard>

        <ChartCard
          title="Margin by category"
          subtitle={`${rangeShort(range)} · gross margin as % of net sales`}
          table={{
            columns: [
              { label: "Category" },
              { label: "Net sales", align: "right" },
              { label: "Margin", align: "right" },
              { label: "Margin %", align: "right" },
            ],
            rows: margins.map((m) => [
              m.category,
              formatINR0(m.net),
              formatINR0(m.margin),
              `${(m.pct * 100).toFixed(1)}%`,
            ]),
          }}
          note={
            mn.low && mn.low.net > 0 ? (
              <InsightNote tone="warning">
                {mn.low.category} {netRank >= 0 && netRank <= 2 ? "sell well but earn" : "earn"} the
                least, {Math.round(mn.low.pct * 100)}%. A 2-point price rise on {mn.low.category}{" "}
                adds about <b>{formatINR0(lift)}</b>{" "}
                {sameMonth ? "a month" : "over a period like this"}.
              </InsightNote>
            ) : undefined
          }
        >
          <TargetBars
            label={`Gross margin by category; the overall margin is ${(overall * 100).toFixed(1)}%. ${mn.low ? `${mn.low.category} is lowest at ${Math.round(mn.low.pct * 100)}%.` : ""}`}
            target={overall / scale}
            targetLabel={`Overall margin ${(overall * 100).toFixed(1)}%`}
            rows={margins.map((m) => ({
              key: m.category,
              label: m.category,
              sub: `${formatINR0(m.net)} net sales`,
              value: m.pct,
              fraction: m.pct / scale,
              color: CATEGORY_COLOR[m.category],
              display: `${Math.round(m.pct * 100)}%`,
            }))}
          />
          <span className="flex items-center justify-end gap-1.5 text-[12px] text-ink-500">
            <span className="h-3 w-[2px] rounded-full bg-ink-950" aria-hidden />
            Overall margin {(overall * 100).toFixed(1)}%
          </span>
        </ChartCard>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="overflow-hidden">
          <CardHeader
            title="Top items"
            action={<span className="text-small text-ink-500">by net sales</span>}
          />
          {report.topItems.length ? (
            <ReportTable
              label="Top items by net sales"
              columns={[
                { label: "Item" },
                { label: "Units", align: "right" },
                { label: "Net sales", align: "right" },
                { label: "Share", align: "right", hideBelow: "sm" },
              ]}
              rows={report.topItems.slice(0, 5).map((t) => ({
                key: t.item.id,
                cells: [
                  <Link
                    key="n"
                    href={`/stock/${t.item.id}`}
                    className="text-ink-950 hover:text-brand-700"
                  >
                    {t.item.name}
                  </Link>,
                  formatNumber(t.units),
                  formatINR0(t.net),
                  <ShareBar key="s" value={t.share} />,
                ],
              }))}
            />
          ) : (
            <EmptyState
              icon={BarChart3}
              title="No sales in this period"
              description="Pick a wider date range."
            />
          )}
        </Card>
        <Card className="overflow-hidden">
          <CardHeader
            title="Top customers"
            action={<span className="text-small text-ink-500">by net sales</span>}
          />
          {report.topCustomers.length ? (
            <ReportTable
              label="Top customers by net sales"
              columns={[
                { label: "Customer" },
                { label: "Invoices", align: "right" },
                { label: "Net sales", align: "right" },
                { label: "Outstanding", align: "right" },
              ]}
              rows={report.topCustomers.slice(0, 5).map((c) => ({
                key: c.customer.id,
                cells: [
                  <Link
                    key="n"
                    href={`/customers/${c.customer.id}`}
                    className="hover:[&_span:first-child]:text-brand-700"
                  >
                    <TwoLine primary={c.customer.name} secondary={c.customer.city} />
                  </Link>,
                  c.invoices,
                  formatINR0(c.net),
                  c.outstanding ? (
                    formatINR0(c.outstanding)
                  ) : (
                    <span className="text-ink-400">—</span>
                  ),
                ],
              }))}
            />
          ) : (
            <EmptyState
              icon={BarChart3}
              title="No customers billed"
              description="Pick a wider date range."
            />
          )}
        </Card>
      </div>
    </ReportShell>
  );
}

export function SalesReport() {
  return (
    <Hydrated>
      <SalesReportContent />
    </Hydrated>
  );
}
