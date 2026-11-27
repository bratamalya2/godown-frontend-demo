"use client";

import Link from "next/link";
import { ArrowLeftRight, ArrowRight, PackageSearch, Plus, Warehouse } from "lucide-react";
import { useMemo, useState } from "react";
import {
  CATEGORY_COLOR,
  ChartCard,
  InsightNote,
  Legend,
  StackedBar,
  Tip,
  TransferFlow,
  godownColor,
} from "@/components/charts";
import { Hydrated, NotFoundState, Page, PageHeader } from "@/components/layout/page";
import { RefCell } from "@/components/stock/item-detail";
import { ClearFilters, FilterBar, FilterSelect, SearchInput } from "@/components/shared/filters";
import { Badge, ClassBadge, HealthBadge, MOVEMENT_TYPE, StatusBadge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { DataTable, TwoLine, type Column, type SortDir } from "@/components/ui/data-table";
import {
  CoverBar,
  EmptyState,
  MiniStat,
  StockLevelBar,
  coverTone,
  formatCover,
} from "@/components/ui/misc";
import {
  belowHalfMin,
  godownInOut,
  transferFlow,
  valueByCategory,
  valueByGodown,
} from "@/lib/domain/analytics";
import { startOfMonthIST } from "@/lib/domain/dates";
import { compareCover, godownStats, itemRows, type ItemRow } from "@/lib/domain/selectors";
import {
  CATEGORIES,
  type Godown,
  type InventoryState,
  type StockMovement,
  type Transfer,
} from "@/lib/domain/types";
import {
  formatDate,
  formatINR0,
  formatNumber,
  formatShortDate,
  formatSigned,
  formatTime,
  plural,
} from "@/lib/format";
import { useNow } from "@/lib/hooks/use-now";
import { useUrlFilters } from "@/lib/hooks/use-url-filters";
import { useInventory } from "@/lib/store/inventory-store";
import { useUI } from "@/lib/store/ui-store";
import { cn } from "@/lib/utils";
import { shortItemName } from "./stats";

function plusMinus(n: number) {
  return `${n >= 0 ? "+" : "−"}${formatNumber(Math.abs(n))}`;
}

/** Items under half their reorder point in `short` that `source` could cover; units to lift each to half. */
function transferSuggestion(data: InventoryState, short: Godown, source: Godown) {
  const below = belowHalfMin(data, short.id);
  if (!below.length) return null;
  let units = 0;
  let coverable = 0;
  for (const b of below) {
    const need = Math.max(0, Math.ceil(b.item.minLevel / 2) - b.qty);
    const avail = data.stock[b.item.id]?.[source.id] ?? 0;
    if (avail > 0) coverable++;
    units += Math.min(need, avail);
  }
  return { count: below.length, coverable, units };
}

function GodownCards() {
  const data = useInventory();
  const now = useNow();
  const openTransfer = useUI((s) => s.openTransfer);
  const [q, setQ] = useState("");
  const monthStart = startOfMonthIST(now);
  const godowns = Object.values(data.godowns);
  const itemCount = Object.keys(data.items).length;

  const view = useMemo(() => {
    const byGodown = valueByGodown(data);
    const total = byGodown.reduce((a, g) => a + g.value, 0);
    const units = byGodown.reduce((a, g) => a + g.units, 0);
    return {
      total,
      units,
      cards: byGodown.map((g) => ({
        ...g,
        below: belowHalfMin(data, g.godown.id),
        mix: valueByCategory(data, g.godown.id),
        io: godownInOut(data, g.godown.id, monthStart, now),
      })),
      flow: transferFlow(data, monthStart, now),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.items, data.stock, data.movements, data.transfers, monthStart.getTime()]);

  const [left, right] = godowns;
  const fwd = view.flow.find(
    (f) => left && right && f.fromId === left.id && f.toId === right.id,
  ) ?? { units: 0, value: 0, count: 0 };
  const back = view.flow.find(
    (f) => left && right && f.fromId === right.id && f.toId === left.id,
  ) ?? { units: 0, value: 0, count: 0 };
  const card = (id: string) => view.cards.find((c) => c.godown.id === id);
  const shortSide =
    left && right
      ? (card(right.id)?.below.length ?? 0) >= (card(left.id)?.below.length ?? 0)
        ? right
        : left
      : undefined;
  const sourceSide =
    shortSide && left && right ? (shortSide.id === right.id ? left : right) : undefined;
  const suggestion =
    shortSide && sourceSide ? transferSuggestion(data, shortSide, sourceSide) : null;
  const periodLabel = `${formatShortDate(monthStart).split(" ")[0]}–${formatShortDate(now)}`;

  const recent = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return Object.values(data.transfers)
      .filter(
        (t) =>
          !needle ||
          t.id.toLowerCase().includes(needle) ||
          (data.items[t.itemId]?.name ?? "").toLowerCase().includes(needle),
      )
      .sort((a, b) => b.at.localeCompare(a.at))
      .slice(0, needle ? 20 : 5);
  }, [data.transfers, data.items, q]);

  return (
    <Page>
      <PageHeader
        title="Godowns"
        description={`${godowns.length} locations · ${formatNumber(view.units)} units · ${formatINR0(view.total)} at cost`}
        actions={
          <>
            <Tip label="Adding a godown isn't part of this version" side="bottom">
              <Button disabled aria-describedby="add-godown-note">
                <Plus className="size-4" aria-hidden />
                Add godown
              </Button>
              <span id="add-godown-note" className="sr-only">
                Adding a godown isn&apos;t part of this version
              </span>
            </Tip>
            <Button variant="primary" onClick={() => openTransfer()}>
              <ArrowLeftRight className="size-4" aria-hidden />
              New transfer
            </Button>
          </>
        }
      />
      <div className="grid gap-6 lg:grid-cols-2">
        {view.cards.map((g, gi) => {
          const color = godownColor(g.godown.id, gi);
          const share = view.total ? (g.value / view.total) * 100 : 0;
          const zero = g.below.filter((b) => b.qty === 0);
          const belowText =
            g.below.length === 0
              ? "every item above half"
              : g.below.length <= 3
                ? g.below.map((b) => shortItemName(b.item.name)).join(", ")
                : zero[0]
                  ? `incl. ${shortItemName(zero[0].item.name)} (0)`
                  : `incl. ${shortItemName(g.below[0]!.item.name)}`;
          return (
            <Card
              key={g.godown.id}
              className="flex flex-col gap-5 p-5"
              style={{ borderTop: `3px solid ${color}` }}
            >
              <div className="flex items-start gap-3">
                <span
                  className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg"
                  style={{ background: `${color}14`, color }}
                >
                  <Warehouse className="size-5" strokeWidth={1.75} aria-hidden />
                </span>
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-h2 text-ink-950">{g.godown.name}</span>
                    <span className="font-mono text-[12px] font-medium text-ink-500">
                      {g.godown.code}
                    </span>
                    <Badge tone={g.godown.kind === "Main" ? "info" : "neutral"}>
                      {g.godown.kind}
                    </Badge>
                  </span>
                  <span className="text-small text-ink-500">
                    {g.godown.region} · in-charge {g.godown.inCharge}
                  </span>
                </div>
                <ButtonLink href={`/godowns/${g.godown.id}`} size="sm">
                  View stock
                </ButtonLink>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="caption">Value</span>
                  <span className="text-[20px] leading-7 font-semibold text-ink-950 tabular-nums">
                    {formatINR0(g.value)}
                  </span>
                  <span className="text-[12px] text-ink-500">{share.toFixed(1)}% of total</span>
                </div>
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="caption">Units</span>
                  <span className="text-[20px] leading-7 font-semibold text-ink-950 tabular-nums">
                    {formatNumber(g.units)}
                  </span>
                  <span className="text-[12px] text-ink-500">
                    {g.items} of {itemCount} items
                  </span>
                </div>
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className={cn("caption", g.below.length > 0 && "text-warning")}>
                    Below 50% of min
                  </span>
                  <Link
                    href={`/godowns/${g.godown.id}`}
                    className={cn(
                      "text-[20px] leading-7 font-semibold tabular-nums hover:underline",
                      g.below.length ? "text-warning" : "text-ink-950",
                    )}
                  >
                    {plural(g.below.length, "item")}
                  </Link>
                  <span
                    className="truncate text-[12px] text-ink-500"
                    title={g.below.map((b) => `${b.item.name} (${b.qty})`).join(", ")}
                  >
                    {belowText}
                  </span>
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2 text-[13px]">
                  <span className="text-ink-700">Space used</span>
                  <span className="font-medium text-ink-950 tabular-nums">
                    {Math.round(g.spaceUsed * 100)}% · {formatNumber(g.units)} of{" "}
                    {formatNumber(g.godown.capacityUnits)} units
                  </span>
                </div>
                <div
                  className="h-2 rounded-full bg-ink-100"
                  role="img"
                  aria-label={`${g.godown.name} uses ${Math.round(g.spaceUsed * 100)}% of its space`}
                >
                  <div
                    className="h-2 rounded-full"
                    style={{ width: `${Math.min(100, g.spaceUsed * 100)}%`, background: color }}
                  />
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <span className="text-[13px] text-ink-700">Value by category</span>
                <StackedBar
                  label={`${g.godown.name} value by category: ${g.mix.map((m) => `${m.category} ${formatINR0(m.value)}`).join(", ")}`}
                  format={formatINR0}
                  segments={g.mix.map((m) => ({
                    key: m.category,
                    label: m.category,
                    value: m.value,
                    color: CATEGORY_COLOR[m.category],
                  }))}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-0.5 rounded-md bg-ink-50 px-3 py-2.5">
                  <span className="text-[12px] text-ink-500">In this month</span>
                  <span className="text-[16px] font-semibold text-success tabular-nums">
                    {plusMinus(g.io.inUnits)} units
                  </span>
                  <span className="text-[12px] text-ink-500">
                    {plural(g.io.pos, "PO")} · {plural(g.io.transfersIn, "transfer")} in
                  </span>
                </div>
                <div className="flex flex-col gap-0.5 rounded-md bg-ink-50 px-3 py-2.5">
                  <span className="text-[12px] text-ink-500">Out this month</span>
                  <span className="text-[16px] font-semibold text-danger tabular-nums">
                    {plusMinus(-g.io.outUnits)} units
                  </span>
                  <span className="text-[12px] text-ink-500">
                    {plural(g.io.invoices, "invoice")} · {plural(g.io.transfersOut, "transfer")} out
                  </span>
                </div>
              </div>
            </Card>
          );
        })}
      </div>
      <Legend
        items={CATEGORIES.map((c) => ({ label: c, color: CATEGORY_COLOR[c] }))}
        className="-mt-2"
      />

      {left && right ? (
        <ChartCard
          title="Stock moved between godowns"
          subtitle={`${periodLabel} · each transfer is recorded on both sides`}
          action={
            <span className="text-[13px] text-ink-500">
              Net to {right.name}{" "}
              <b className="font-semibold text-ink-950 tabular-nums">
                {plusMinus(fwd.units - back.units)} units · {formatINR0(fwd.value - back.value)}
              </b>
            </span>
          }
          table={{
            columns: [
              { label: "Route" },
              { label: "Transfers", align: "right" },
              { label: "Units", align: "right" },
              { label: "Value at cost", align: "right" },
            ],
            rows: [
              [
                `${left.name} → ${right.name}`,
                fwd.count,
                formatNumber(fwd.units),
                formatINR0(fwd.value),
              ],
              [
                `${right.name} → ${left.name}`,
                back.count,
                formatNumber(back.units),
                formatINR0(back.value),
              ],
            ],
          }}
          note={
            suggestion && suggestion.units > 0 && sourceSide && shortSide ? (
              <InsightNote tone="info">
                {shortSide.name} has {plural(suggestion.count, "item")} under half their minimum
                {suggestion.coverable === suggestion.count
                  ? `, all of them in stock in ${sourceSide.name}`
                  : `; ${suggestion.coverable} are in stock in ${sourceSide.name}`}
                . A transfer of <b>{formatNumber(suggestion.units)} units</b> would cover them
                without a new purchase.
              </InsightNote>
            ) : undefined
          }
        >
          <TransferFlow
            label={`This month ${fwd.units} units (${formatINR0(fwd.value)}) moved from ${left.name} to ${right.name} and ${back.units} units (${formatINR0(back.value)}) back.`}
            left={{
              name: left.name,
              sub: `${left.kind} · ${formatNumber(card(left.id)?.units ?? 0)} units`,
              color: godownColor(left.id, 0),
            }}
            right={{
              name: right.name,
              sub: `${right.kind} · ${formatNumber(card(right.id)?.units ?? 0)} units`,
              color: godownColor(right.id, 1),
            }}
            forward={{ units: fwd.units, value: formatINR0(fwd.value), count: fwd.count }}
            back={{ units: back.units, value: formatINR0(back.value), count: back.count }}
          />
        </ChartCard>
      ) : null}

      <Card className="overflow-hidden">
        <CardHeader
          title="Recent transfers"
          action={
            <>
              <SearchInput
                value={q}
                onChange={setQ}
                placeholder="Transfer no. or item"
                label="Search transfers"
              />
              <ButtonLink href="/transfers" size="sm" variant="ghost">
                All transfers
              </ButtonLink>
            </>
          }
        />
        <DataTable<Transfer>
          columns={[
            {
              key: "id",
              header: "Transfer",
              render: (t) => (
                <span className="font-mono text-[13px] font-medium text-brand-700">{t.id}</span>
              ),
            },
            { key: "date", header: "Date", render: (t) => formatShortDate(t.at) },
            {
              key: "item",
              header: "Item",
              render: (t) => (
                <span className="font-medium text-ink-950">{data.items[t.itemId]?.name}</span>
              ),
            },
            {
              key: "route",
              header: "Route",
              hideBelow: "md",
              render: (t) => (
                <span className="inline-flex items-center gap-1.5">
                  {data.godowns[t.fromGodownId]?.name}
                  <ArrowRight className="size-3.5 text-ink-400" aria-label="to" />
                  {data.godowns[t.toGodownId]?.name}
                </span>
              ),
            },
            { key: "units", header: "Units", align: "right", render: (t) => formatNumber(t.qty) },
            {
              key: "value",
              header: "Value at cost",
              align: "right",
              hideBelow: "sm",
              render: (t) => formatINR0(t.qty * (data.items[t.itemId]?.costPrice ?? 0)),
            },
            {
              key: "note",
              header: "Note",
              hideBelow: "lg",
              className: "max-w-[240px] truncate",
              render: (t) => t.note || <span className="text-ink-400">—</span>,
            },
          ]}
          rows={recent}
          getKey={(t) => t.id}
          rowHref={(t) => `/stock/${t.itemId}`}
          compact
          mobileRow={(t) => (
            <div className="flex items-center gap-3">
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-[14px] font-medium text-ink-950">
                  {data.items[t.itemId]?.name}
                </span>
                <span className="text-[12px] text-ink-500">
                  <span className="font-mono">{t.id}</span> · {data.godowns[t.fromGodownId]?.name} →{" "}
                  {data.godowns[t.toGodownId]?.name} · {formatShortDate(t.at)}
                </span>
              </div>
              <b className="font-semibold text-ink-950 tabular-nums">{t.qty}</b>
            </div>
          )}
          empty={
            <p className="px-5 py-8 text-center text-small text-ink-500">No transfers match.</p>
          }
        />
      </Card>
    </Page>
  );
}

function GodownDetail({ id }: { id: string }) {
  const data = useInventory();
  const openTransfer = useUI((s) => s.openTransfer);
  const { get, set, clear } = useUrlFilters();
  const godown = data.godowns[id];
  const q = get("q");
  const category = get("category", "all");
  const sortKey = get("sort", "cover");
  const sortDir = get("dir", "asc") as SortDir;
  const page = Number(get("page", "1")) || 1;

  const rows = useMemo(
    () => (godown ? itemRows(data, godown.id).sort(compareCover) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data.items, data.stock, data.purchases, data.sales, id],
  );
  const recent = useMemo(
    () =>
      data.movements
        .filter((m) => m.godownId === id)
        .slice(-8)
        .reverse(),
    [data.movements, id],
  );

  if (!godown) {
    return (
      <NotFoundState
        title="Godown not found"
        description="There's no godown with this code."
        action={<ButtonLink href="/godowns">All godowns</ButtonLink>}
      />
    );
  }
  const s = godownStats(data, id);
  const needle = q.toLowerCase();
  const filtered = rows.filter(
    (r) =>
      (category === "all" || r.item.category === category) &&
      (!needle ||
        r.item.name.toLowerCase().includes(needle) ||
        r.item.sku.toLowerCase().includes(needle)),
  );
  const other = Object.values(data.godowns).filter((g) => g.id !== id);

  const columns: Column<ItemRow>[] = [
    {
      key: "item",
      header: "Item",
      sortValue: (r) => r.item.name,
      render: (r) => (
        <Link href={`/stock/${r.item.id}`} className="hover:[&_span:first-child]:text-brand-700">
          <TwoLine primary={r.item.name} secondary={`${r.item.sku} · ${r.item.category}`} mono />
        </Link>
      ),
    },
    {
      key: "cls",
      header: "Class",
      hideBelow: "lg",
      sortValue: (r) => r.cls,
      render: (r) => <ClassBadge cls={r.cls} />,
    },
    {
      key: "here",
      header: `In ${godown.name}`,
      align: "right",
      sortValue: (r) => r.scopedQty,
      render: (r) => <b className="font-semibold text-ink-950">{formatNumber(r.scopedQty)}</b>,
    },
    ...other.map<Column<ItemRow>>((g) => ({
      key: g.id,
      header: g.name,
      align: "right",
      hideBelow: "md",
      sortValue: (r) => r.byGodown[g.id] ?? 0,
      render: (r) => <span className="text-ink-500">{formatNumber(r.byGodown[g.id] ?? 0)}</span>,
    })),
    {
      key: "total",
      header: "Total vs min",
      hideBelow: "sm",
      width: "150px",
      sortValue: (r) => r.total,
      render: (r) => (
        <div className="flex flex-col gap-1.5">
          <span className="text-small tabular-nums">
            {formatNumber(r.total)} / {r.item.minLevel}
          </span>
          <StockLevelBar qty={r.total} min={r.item.minLevel} status={r.status} />
        </div>
      ),
    },
    {
      key: "cover",
      header: "Cover",
      hideBelow: "md",
      width: "130px",
      sortValue: (r) => (r.total === 0 ? -1 : (r.cover ?? 1e9)),
      render: (r) => (
        <div className="flex flex-col gap-1.5">
          <span
            className={cn(
              "text-small tabular-nums",
              r.total === 0
                ? "text-danger"
                : coverTone(r.cover) === "danger"
                  ? "text-danger"
                  : coverTone(r.cover) === "warning"
                    ? "text-warning"
                    : "text-ink-700",
            )}
          >
            {r.total === 0 ? "Out now" : formatCover(r.cover)}
          </span>
          <CoverBar days={r.cover} out={r.total === 0} />
        </div>
      ),
    },
    {
      key: "health",
      header: "Health",
      sortValue: (r) => ({ out: 0, low: 1, healthy: 2, overstock: 3 })[r.health],
      render: (r) => <HealthBadge status={r.health} />,
    },
    {
      key: "value",
      header: "Value here",
      align: "right",
      sortValue: (r) => r.value,
      render: (r) => formatINR0(r.value),
    },
  ];

  return (
    <Page>
      <PageHeader
        title={godown.name}
        badge={
          <>
            <span className="font-mono text-[13px] font-medium text-ink-500">{godown.code}</span>
            <Badge tone={godown.kind === "Main" ? "info" : "neutral"}>{godown.kind}</Badge>
          </>
        }
        description={`${godown.region} · in-charge ${godown.inCharge} · ${formatNumber(s.units)} of ${formatNumber(godown.capacityUnits)} units of space used`}
        actions={
          <Button variant="primary" onClick={() => openTransfer({ fromGodownId: id })}>
            <ArrowLeftRight className="size-4" aria-hidden />
            Transfer from {godown.name}
          </Button>
        }
      />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <MiniStat label="Stock value" value={formatINR0(s.value)} sub="at cost" />
        <MiniStat label="Units" value={formatNumber(s.units)} sub={`${s.items} items stocked`} />
        <MiniStat
          label="Empty here"
          value={s.emptyHere}
          sub="items with 0 units"
          subTone={s.emptyHere ? "warning" : undefined}
        />
        <MiniStat
          label="Low or out (all godowns)"
          value={s.low}
          sub="reorder point is per item"
          subTone={s.low ? "warning" : undefined}
        />
      </div>
      <Card className="overflow-hidden">
        <CardHeader title="Stock in this godown" />
        <FilterBar className="border-b border-ink-200">
          <SearchInput
            value={q}
            onChange={(v) => set({ q: v })}
            placeholder="Search by name or SKU"
            label="Search items"
          />
          <FilterSelect
            label="Category"
            value={category}
            onChange={(v) => set({ category: v })}
            options={CATEGORIES.map((c) => ({ value: c, label: c }))}
          />
          <ClearFilters show={!!q || category !== "all"} onClick={() => clear(["q", "category"])} />
        </FilterBar>
        <DataTable
          columns={columns}
          rows={filtered}
          getKey={(r) => r.item.id}
          rowHref={(r) => `/stock/${r.item.id}`}
          sort={{ key: sortKey, dir: sortDir }}
          onSortChange={(key, dir) => set({ sort: key, dir })}
          page={page}
          pageSize={12}
          onPageChange={(p) => set({ page: p })}
          totalCount={rows.length}
          mobileRow={(r) => (
            <div className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <TwoLine
                  primary={r.item.name}
                  secondary={`${r.scopedQty} here · ${r.total} total`}
                />
              </div>
              <HealthBadge status={r.health} short />
            </div>
          )}
          noResults={
            <EmptyState
              icon={PackageSearch}
              title="No items match"
              description="Try a different name or SKU."
              action={<Button onClick={() => clear(["q", "category"])}>Clear filters</Button>}
            />
          }
        />
      </Card>
      <Card className="overflow-hidden">
        <CardHeader title="Recent movements" description={`Latest changes in ${godown.name}`} />
        <DataTable<StockMovement>
          columns={[
            {
              key: "date",
              header: "Date",
              render: (m) => <TwoLine primary={formatDate(m.at)} secondary={formatTime(m.at)} />,
            },
            {
              key: "item",
              header: "Item",
              render: (m) => (
                <Link href={`/stock/${m.itemId}`} className="hover:text-brand-700">
                  {data.items[m.itemId]?.name}
                </Link>
              ),
            },
            {
              key: "type",
              header: "Type",
              hideBelow: "sm",
              render: (m) => <StatusBadge config={MOVEMENT_TYPE[m.type]} />,
            },
            {
              key: "qty",
              header: "Change",
              align: "right",
              render: (m) => (
                <span className={cn("font-semibold", m.qty > 0 ? "text-success" : "text-danger")}>
                  {formatSigned(m.qty)}
                </span>
              ),
            },
            {
              key: "bal",
              header: "Balance",
              align: "right",
              hideBelow: "sm",
              render: (m) => formatNumber(m.balanceAfter),
            },
            { key: "ref", header: "Reference", hideBelow: "md", render: (m) => <RefCell m={m} /> },
          ]}
          rows={recent}
          getKey={(m) => m.id}
          compact
          empty={<p className="px-5 py-8 text-center text-small text-ink-500">No movements yet.</p>}
        />
      </Card>
    </Page>
  );
}

export function GodownsView({ id }: { id?: string }) {
  return <Hydrated>{id ? <GodownDetail id={id} /> : <GodownCards />}</Hydrated>;
}
