"use client";

import Link from "next/link";
import { CirclePause } from "lucide-react";
import { useMemo } from "react";
import {
  CATEGORY_COLOR,
  ChartCard,
  InsightNote,
  Pareto,
  SEQ,
  STATUS_COLOR,
  StackedBar,
  TargetBars,
  Waterfall,
  godownColor,
  type WaterfallStep,
} from "@/components/charts";
import { Hydrated } from "@/components/layout/page";
import { Card, CardHeader } from "@/components/ui/card";
import { TwoLine } from "@/components/ui/data-table";
import { formatCover } from "@/components/ui/misc";
import { downloadCSV } from "@/lib/csv";
import {
  abcAnalysis,
  stockAging,
  turnover,
  valueByCategory,
  valueByGodown,
  valueChange,
} from "@/lib/domain/analytics";
import { addDays } from "@/lib/domain/dates";
import { abcNote } from "@/lib/domain/insights";
import { itemRows } from "@/lib/domain/selectors";
import { formatDate, formatINR0, formatShortDate, toDateInput } from "@/lib/format";
import { useInventory } from "@/lib/store/inventory-store";
import { ReportKpi, ReportShell, useReportRange } from "./report-shell";
import { rangeShort } from "./range";
import { ReportTable, signedINR } from "./shared";

const AGE_COLORS = [SEQ[5], SEQ[4], STATUS_COLOR.warn, STATUS_COLOR.bad];
const CLASS_COLORS = { A: "#0f766e", B: "#5eead4", C: "#ccfbf1" } as const;
const CLASS_BAND = {
  A: "bg-brand-50 text-brand-700",
  B: "bg-ink-50 text-ink-700",
  C: "bg-ink-50 text-ink-500",
} as const;

function StockReportContent() {
  const data = useInventory();
  const rs = useReportRange("this-month");
  const { range, now } = rs;
  const end = new Date(Math.min(range.to.getTime(), now.getTime() + 1));

  const m = useMemo(() => {
    const vc = valueChange(data, range.from, end);
    const byGodown = valueByGodown(data);
    const total = byGodown.reduce((a, g) => a + g.value, 0);
    return {
      vc,
      total,
      byGodown,
      byCategory: valueByCategory(data),
      aging: stockAging(data, now),
      turnover: turnover(data, now),
      abc: abcAnalysis(data, now),
      rows: itemRows(data, "all", now),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, range.from.getTime(), end.getTime()]);

  const { vc } = m;
  const change = vc.close - vc.open;
  const changePct = vc.open ? (change / vc.open) * 100 : 0;
  const aged = m.aging[3]?.value ?? 0;
  const fromLabel = formatShortDate(range.from);
  const isToday = end.getTime() > now.getTime();
  const closeLabel = isToday ? "Today" : `Closing · ${formatShortDate(addDays(range.to, -1))}`;

  // waterfall
  const running = [vc.open, vc.open + vc.received, vc.open + vc.received - vc.soldAtCost, vc.close];
  const axisStart = Math.max(0, (Math.floor(Math.min(...running) / 1e5) - 1) * 1e5);
  const steps: WaterfallStep[] = [
    { label: `Opening · ${fromLabel}`, value: vc.open, kind: "total", color: "#94a3b8" },
    { label: "Purchases received", value: vc.received, kind: "up", color: STATUS_COLOR.good },
    { label: "Sold (at cost)", value: vc.soldAtCost, kind: "down", color: STATUS_COLOR.bad },
    {
      label: "Adjustments",
      value: Math.abs(vc.adjustments),
      kind: vc.adjustments >= 0 ? "down" : "up",
      color: STATUS_COLOR.warn,
    },
    { label: closeLabel, value: vc.close, kind: "total", color: "#0f766e" },
  ];

  // ABC
  const note = abcNote(data, now);
  const bands = (["A", "B", "C"] as const).map((cls) => {
    const rows = m.abc.filter((r) => r.cls === cls);
    return { cls, count: rows.length, share: rows.reduce((a, r) => a + r.share, 0) };
  });

  // turnover by category
  const byCat = [...m.turnover.byCategory].sort((a, b) => b.turnover - a.turnover);
  const tScale = Math.max(5, ...byCat.map((c) => c.turnover)) * 1.1;

  // overstock
  const over = m.rows
    .filter((r) => r.health === "overstock")
    .sort((a, b) => (b.cover ?? 1e9) - (a.cover ?? 1e9));
  const overValue = over.reduce((a, r) => a + r.value, 0);
  const maxCover = Math.max(120, ...over.map((r) => Math.min(r.cover ?? 365, 365)));

  // godown sentence
  const topGodown = [...m.byGodown].sort((a, b) => b.value - a.value)[0];
  const topShare = topGodown && m.total ? topGodown.value / m.total : 0;
  const shareWords =
    topShare >= 0.7 && topShare < 0.76
      ? "nearly three quarters"
      : topShare >= 0.45 && topShare <= 0.55
        ? "about half"
        : `${Math.round(topShare * 100)}%`;

  const exportCsv = () =>
    downloadCSV(`stock-report-${toDateInput(now)}`, [
      [
        "SKU",
        "Item",
        "Category",
        ...Object.values(data.godowns).map((g) => g.name),
        "Total",
        "Reorder point",
        "Cost price",
        "Value",
        "Days of cover",
        "Health",
        "Class",
      ],
      ...m.rows
        .sort((a, b) => b.value - a.value)
        .map((r) => [
          r.item.sku,
          r.item.name,
          r.item.category,
          ...Object.values(data.godowns).map((g) => r.byGodown[g.id] ?? 0),
          r.total,
          r.item.minLevel,
          r.item.costPrice,
          r.value.toFixed(2),
          r.cover === null ? "" : r.cover.toFixed(1),
          r.health,
          r.cls,
        ]),
    ]);

  return (
    <ReportShell
      tab="stock"
      rangeState={rs}
      onExport={exportCsv}
      description={`Stock report · as of ${formatDate(now)} · values at cost`}
    >
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <ReportKpi
          label="Stock value"
          value={formatINR0(m.total)}
          sub={`${change >= 0 ? "▲" : "▼"} ${Math.abs(changePct).toFixed(1)}% since ${fromLabel}`}
          tone={change >= 0 ? "success" : "danger"}
        />
        <ReportKpi
          label="Inventory turnover"
          value={`${m.turnover.overall.toFixed(1)}×`}
          sub="a year · cost of sales ÷ average stock"
        />
        <ReportKpi
          label="Days of inventory"
          value={`${Math.round(m.turnover.daysOfInventory)} days`}
          sub="how long today's stock lasts"
        />
        <ReportKpi
          label="Aged 90+ days"
          value={formatINR0(aged)}
          sub={`${m.total ? ((aged / m.total) * 100).toFixed(1) : "0"}% of stock value`}
          tone="danger"
          alert
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <ChartCard
          title="How stock value changed"
          subtitle={`${rangeShort({ from: range.from, to: isToday ? addDays(now, 1) : range.to })}, at cost`}
          table={{
            columns: [{ label: "Step" }, { label: "Value", align: "right" }],
            rows: [
              [steps[0]!.label, formatINR0(vc.open)],
              ["Purchases received", signedINR(vc.received, formatINR0)],
              ["Sold (at cost)", signedINR(-vc.soldAtCost, formatINR0)],
              ["Adjustments", signedINR(-vc.adjustments, formatINR0)],
              [closeLabel, formatINR0(vc.close)],
            ],
          }}
        >
          <Waterfall
            steps={steps}
            axisStart={axisStart}
            formatValue={(n, signed) => (signed ? signedINR(n, formatINR0) : formatINR0(n))}
            height={260}
            label={`Stock value went from ${formatINR0(vc.open)} to ${formatINR0(vc.close)}: ${formatINR0(vc.received)} received, ${formatINR0(vc.soldAtCost)} sold at cost and ${formatINR0(vc.adjustments)} in adjustments.`}
          />
          <div className="flex items-center justify-between text-[12px] text-ink-500">
            <span>Axis starts at {formatAxisLakh(axisStart)}</span>
            <span>
              Net change{" "}
              <b
                className={change >= 0 ? "font-semibold text-success" : "font-semibold text-danger"}
              >
                {signedINR(change, formatINR0)}
              </b>
            </span>
          </div>
        </ChartCard>

        <ChartCard
          title="How long stock has waited"
          subtitle="Value by days since it was received"
          table={{
            columns: [
              { label: "Age" },
              { label: "Value", align: "right" },
              { label: "Share", align: "right" },
            ],
            rows: m.aging.map((b) => [
              b.bucket,
              formatINR0(b.value),
              `${m.total ? ((b.value / m.total) * 100).toFixed(1) : 0}%`,
            ]),
          }}
        >
          <StackedBar
            legend
            height={12}
            format={formatINR0}
            label={`Stock by age: ${m.aging.map((b) => `${b.bucket} ${formatINR0(b.value)}`).join(", ")}. ${formatINR0(aged)} has waited more than 90 days.`}
            segments={m.aging.map((b, i) => ({
              key: b.bucket,
              label: b.bucket,
              value: b.value,
              color: AGE_COLORS[i]!,
            }))}
          />
        </ChartCard>
      </div>

      <ChartCard
        title="ABC analysis"
        subtitle={`${m.abc.length} items ranked by share of sales, last 90 days · bars are each item, the line is the running total`}
        table={{
          columns: [
            { label: "#", align: "right" },
            { label: "Item" },
            { label: "Class" },
            { label: "Sales, 90 days", align: "right" },
            { label: "Share", align: "right" },
            { label: "Running total", align: "right" },
          ],
          rows: m.abc.map((r, i) => [
            i + 1,
            r.item.name,
            r.cls,
            formatINR0(r.net),
            `${(r.share * 100).toFixed(1)}%`,
            `${(r.cumulative * 100).toFixed(1)}%`,
          ]),
        }}
        note={
          <InsightNote tone="info">
            A-class items are {note.aCount} of {note.total} but make {Math.round(note.aShare * 100)}
            % of sales. Keep them at higher safety stock.
            {note.outA.length ? (
              <>
                {" "}
                {note.outA.map((it, i) => (
                  <span key={it.id}>
                    {i ? " and " : ""}
                    <Link
                      href={`/stock/${it.id}`}
                      className="font-semibold underline-offset-2 hover:underline"
                    >
                      {it.name}
                    </Link>
                  </span>
                ))}{" "}
                {note.outA.length === 1 ? "is" : "are"} A-class and out of stock.
              </>
            ) : null}
          </InsightNote>
        }
      >
        <Pareto
          rows={m.abc.map((r) => ({
            name: r.item.name,
            share: r.share,
            cumulative: r.cumulative,
            cls: r.cls,
            value: r.net,
          }))}
          colors={CLASS_COLORS}
          formatValue={formatINR0}
          height={220}
          label={`ABC analysis: ${bands.map((b) => `class ${b.cls} has ${b.count} items and ${Math.round(b.share * 100)}% of sales`).join("; ")}.`}
        />
        <div className="flex gap-1">
          {bands.map((b) =>
            b.count ? (
              <span
                key={b.cls}
                className={`truncate rounded-md px-2 py-1.5 text-[12px] font-medium ${CLASS_BAND[b.cls]}`}
                style={{ flex: `${b.count} 1 0%` }}
              >
                {b.cls} · {b.count} items
                {b.cls === "A"
                  ? ` · ${Math.round(b.share * 100)}% of sales`
                  : ` · ${Math.round(b.share * 100)}%`}
              </span>
            ) : null,
          )}
        </div>
      </ChartCard>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <ChartCard
          title="Turnover by category"
          subtitle="Times a year stock sells through"
          table={{
            columns: [
              { label: "Category" },
              { label: "Turnover", align: "right" },
              { label: "Days of stock", align: "right" },
            ],
            rows: byCat.map((c) => [c.category, `${c.turnover.toFixed(1)}×`, Math.round(c.days)]),
          }}
        >
          <TargetBars
            label={`Turnover by category; the business average is ${m.turnover.overall.toFixed(1)} times a year. ${byCat[0]?.category} turns fastest, ${byCat[byCat.length - 1]?.category} slowest.`}
            target={m.turnover.overall / tScale}
            targetLabel={`Business average ${m.turnover.overall.toFixed(1)}×`}
            rows={byCat.map((c) => ({
              key: c.category,
              label: c.category,
              sub: `${Math.round(c.days)} days of stock`,
              value: c.turnover,
              fraction: c.turnover / tScale,
              color: CATEGORY_COLOR[c.category],
              display: `${c.turnover.toFixed(1)}×`,
            }))}
          />
          <span className="flex items-center justify-end gap-1.5 text-[12px] text-ink-500">
            <span className="h-3 w-[2px] rounded-full bg-ink-950" aria-hidden />
            Business average {m.turnover.overall.toFixed(1)}×
          </span>
        </ChartCard>

        <Card className="flex flex-col overflow-hidden">
          <CardHeader
            title="Overstocked items"
            description={`More than 90 days of cover · ${formatINR0(overValue)} tied up`}
          />
          {over.length ? (
            <ReportTable
              label="Overstocked items"
              columns={[
                { label: "Item" },
                { label: "Cover at current pace", hideBelow: "sm" },
                { label: "Value", align: "right" },
                { label: "Suggestion" },
              ]}
              rows={over.map((r) => ({
                key: r.item.id,
                cells: [
                  <Link
                    key="i"
                    href={`/stock/${r.item.id}`}
                    className="hover:[&_span:first-child]:text-brand-700"
                  >
                    <TwoLine primary={r.item.name} secondary={r.item.sku} mono />
                  </Link>,
                  <span key="c" className="flex items-center gap-2">
                    <span className="h-1.5 w-24 rounded-full bg-ink-100" aria-hidden>
                      <span
                        className="block h-1.5 rounded-full bg-status-info"
                        style={{
                          width: `${Math.min(100, ((r.cover ?? maxCover) / maxCover) * 100)}%`,
                        }}
                      />
                    </span>
                    <span className="text-[13px] whitespace-nowrap text-ink-700 tabular-nums">
                      {r.cover === null ? "No recent sales" : formatCover(r.cover).replace("~", "")}
                    </span>
                  </span>,
                  formatINR0(r.value),
                  <Link
                    key="s"
                    href={`/stock/${r.item.id}`}
                    className="inline-flex h-[22px] items-center gap-1 rounded-full bg-info-bg px-2 text-[12px] font-medium whitespace-nowrap text-info hover:underline"
                  >
                    <CirclePause className="size-3" aria-hidden />
                    Pause reorders
                  </Link>,
                ],
              }))}
            />
          ) : (
            <p className="px-5 py-8 text-center text-small text-ink-500">
              No item has more than 90 days of cover.
            </p>
          )}
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <ChartCard
          title="Value by category"
          subtitle={`${formatINR0(m.total)} at cost`}
          table={{
            columns: [
              { label: "Category" },
              { label: "Value", align: "right" },
              { label: "Share", align: "right" },
            ],
            rows: m.byCategory.map((c) => [
              c.category,
              formatINR0(c.value),
              `${m.total ? ((c.value / m.total) * 100).toFixed(1) : 0}%`,
            ]),
          }}
        >
          <StackedBar
            legend
            height={12}
            format={formatINR0}
            label={`Stock value by category: ${m.byCategory.map((c) => `${c.category} ${formatINR0(c.value)}`).join(", ")}.`}
            segments={m.byCategory.map((c) => ({
              key: c.category,
              label: c.category,
              value: c.value,
              color: CATEGORY_COLOR[c.category],
              href: `/stock?category=${c.category}`,
            }))}
          />
        </ChartCard>
        <ChartCard
          title="Value by godown"
          subtitle={topGodown ? `${topGodown.godown.name} holds ${shareWords}` : undefined}
          table={{
            columns: [
              { label: "Godown" },
              { label: "Value", align: "right" },
              { label: "Units", align: "right" },
              { label: "Share", align: "right" },
            ],
            rows: m.byGodown.map((g) => [
              g.godown.name,
              formatINR0(g.value),
              g.units,
              `${m.total ? ((g.value / m.total) * 100).toFixed(1) : 0}%`,
            ]),
          }}
        >
          <StackedBar
            legend
            height={12}
            format={formatINR0}
            label={`Stock value by godown: ${m.byGodown.map((g) => `${g.godown.name} ${formatINR0(g.value)}`).join(", ")}.`}
            segments={m.byGodown.map((g, i) => ({
              key: g.godown.id,
              label: g.godown.name,
              value: g.value,
              color: godownColor(g.godown.id, i),
              href: `/godowns/${g.godown.id}`,
            }))}
          />
        </ChartCard>
      </div>
    </ReportShell>
  );
}

function formatAxisLakh(n: number) {
  if (n >= 1e5) return `₹${+(n / 1e5).toFixed(1)}L`;
  return formatINR0(n);
}

export function StockReport() {
  return (
    <Hydrated>
      <StockReportContent />
    </Hydrated>
  );
}
