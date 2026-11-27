"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Ban,
  ChevronLeft,
  CircleCheck,
  Ellipsis,
  PackageCheck,
  Pencil,
  Printer,
} from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Hydrated, NotFoundState, Page } from "@/components/layout/page";
import {
  StatusTimeline,
  StockEffectTable,
  TotalsList,
  type TimelineStep,
} from "@/components/shared/order-parts";
import { Badge, HEALTH_STATUS, POBadge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Dialog, DialogIcon, EffectBox } from "@/components/ui/dialog";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@/components/ui/menu";
import { InfoBlock } from "@/components/ui/misc";
import { health } from "@/lib/domain/analytics";
import { calendarDaysBetween } from "@/lib/domain/dates";
import { lineTotal, totals } from "@/lib/domain/money";
import { isLate } from "@/lib/domain/selectors";
import { statusFor, totalQty } from "@/lib/domain/stock";
import {
  formatDate,
  formatDateTime,
  formatDayDistance,
  formatINR,
  formatNumber,
  formatShortDate,
} from "@/lib/format";
import { useNow } from "@/lib/hooks/use-now";
import { useUrlFilters } from "@/lib/hooks/use-url-filters";
import { useInventory } from "@/lib/store/inventory-store";
import { PurchaseForm } from "./purchase-form";

function PurchaseDetailContent({ id }: { id: string }) {
  const router = useRouter();
  const data = useInventory();
  const receivePurchase = useInventory((s) => s.receivePurchase);
  const cancelPurchase = useInventory((s) => s.cancelPurchase);
  const now = useNow();
  const { get, set } = useUrlFilters();
  const [receiving, setReceiving] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const po = data.purchases[id];

  const effect = useMemo(() => {
    if (!po) return null;
    const rows = po.lines.map((l) => {
      const before = data.stock[l.itemId]?.[po.godownId] ?? 0;
      return {
        name: data.items[l.itemId]?.name ?? l.itemId,
        before,
        after: before + l.qty,
        itemId: l.itemId,
        qty: l.qty,
      };
    });
    const clears = rows.filter((r) => {
      const item = data.items[r.itemId]!;
      const total = totalQty(data, r.itemId);
      return (
        statusFor(total, item.minLevel) !== "in" && statusFor(total + r.qty, item.minLevel) === "in"
      );
    });
    return { rows, clears };
  }, [po, data]);

  if (!po) {
    return (
      <NotFoundState
        title={`${id} not found`}
        description="This purchase order doesn't exist in this browser's data. It may have been created before a reset."
        action={<ButtonLink href="/purchases">Back to purchase orders</ButtonLink>}
      />
    );
  }

  if (get("edit") === "1" && po.status === "pending") {
    return <PurchaseForm existing={po} onDone={() => set({ edit: null })} />;
  }

  const supplier = data.suppliers[po.supplierId]!;
  const godown = data.godowns[po.godownId]!;
  const t = totals(po.lines);
  const late = isLate(po, now);
  const display = late ? "late" : po.status;
  const dueIn = calendarDaysBetween(now, po.expectedDate);

  const steps: TimelineStep[] = [
    { label: "Created", sub: `${formatDateTime(po.createdAt)} · ${po.createdBy}`, state: "done" },
  ];
  if (po.status === "cancelled") {
    steps.push({
      label: "Cancelled",
      sub: po.cancelledAt ? formatDateTime(po.cancelledAt) : undefined,
      state: "cancelled",
    });
  } else {
    steps.push({
      label: po.status === "received" ? "Delivered" : late ? "Late" : "Awaiting delivery",
      sub: late
        ? `Was due ${formatShortDate(po.expectedDate)}`
        : `Expected ${formatShortDate(po.expectedDate)}`,
      state: po.status === "received" ? "done" : "current",
      tone: po.status === "received" ? undefined : late ? "late" : "waiting",
    });
    steps.push({
      label: "Received",
      sub: po.receivedAt
        ? `${formatDateTime(po.receivedAt)} · added to ${godown.name}`
        : `Adds stock to ${godown.name}`,
      state: po.status === "received" ? "done" : "upcoming",
    });
  }

  const receive = () => {
    const r = receivePurchase(po.id);
    setReceiving(false);
    if (!r.ok) {
      toast.error(r.error.message);
      return;
    }
    toast.success(`Received ${po.id}`, {
      description: `${formatNumber(t.units)} units added to ${godown.name}.`,
      action: { label: "View stock", onClick: () => router.push("/stock") },
    });
  };

  const cancel = () => {
    const r = cancelPurchase(po.id);
    setCancelling(false);
    if (!r.ok) toast.error(r.error.message);
    else toast(`Cancelled ${po.id}`, { description: "No stock was changed." });
  };

  return (
    <Page>
      {/* Mobile (mockup: Mobile receive PO) */}
      <div className="flex flex-col gap-4 md:hidden">
        <div className="-mx-2 flex items-center gap-1">
          <ButtonLink
            href="/purchases"
            variant="ghost"
            size="icon"
            aria-label="Back to purchase orders"
          >
            <ChevronLeft className="size-5" />
          </ButtonLink>
          <h1 className="flex-1 font-mono text-[17px] font-semibold text-ink-950">{po.id}</h1>
          <Menu>
            <MenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label={`More actions for ${po.id}`}>
                <Ellipsis className="size-5" />
              </Button>
            </MenuTrigger>
            <MenuContent>
              {po.status === "pending" ? (
                <MenuItem icon={<Pencil />} onSelect={() => set({ edit: "1" })}>
                  Edit
                </MenuItem>
              ) : null}
              <MenuItem icon={<Printer />} onSelect={() => window.print()}>
                Print
              </MenuItem>
              {po.status === "pending" ? (
                <>
                  <MenuSeparator />
                  <MenuItem danger icon={<Ban />} onSelect={() => setCancelling(true)}>
                    Cancel PO
                  </MenuItem>
                </>
              ) : null}
            </MenuContent>
          </Menu>
        </div>
        <div className="flex flex-col items-start gap-1.5">
          <POBadge status={display} />
          <h2 className="text-h2 text-ink-950">{supplier.name}</h2>
          <p className="text-small text-ink-500">
            Into {godown.name} ·{" "}
            {po.status === "received" ? (
              `received ${formatShortDate(po.receivedAt!)}`
            ) : po.status === "cancelled" ? (
              "cancelled"
            ) : late ? (
              <span className="text-danger">was due {formatShortDate(po.expectedDate)}</span>
            ) : (
              `expected ${formatShortDate(po.expectedDate)}`
            )}
          </p>
        </div>
        <Card>
          <ul className="divide-y divide-ink-100">
            {po.lines.map((l) => (
              <li
                key={l.itemId}
                className="flex items-center justify-between gap-3 px-4 py-3.5 text-[14px]"
              >
                <Link href={`/stock/${l.itemId}`} className="min-w-0 truncate text-ink-950">
                  {data.items[l.itemId]?.name}
                </Link>
                <span className="font-medium text-ink-950 tabular-nums">{formatNumber(l.qty)}</span>
              </li>
            ))}
          </ul>
        </Card>
        <div className="flex items-baseline justify-between px-1">
          <span className="text-[14px] font-semibold text-ink-950">Total incl. GST</span>
          <span className="text-[17px] font-semibold text-ink-950 tabular-nums">
            {formatINR(t.total)}
          </span>
        </div>
        {po.status === "pending" ? (
          <Button
            variant="primary"
            size="lg"
            className="h-12 w-full text-[15px]"
            onClick={() => setReceiving(true)}
          >
            <PackageCheck className="size-4" aria-hidden />
            Mark as received
          </Button>
        ) : null}
        {po.note ? (
          <p className="rounded-lg bg-white px-4 py-3 text-small text-ink-700 shadow-xs ring-1 ring-ink-200">
            {po.note}
          </p>
        ) : null}
      </div>

      <div className="hidden flex-wrap items-end justify-between gap-4 md:flex">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-mono text-h1">{po.id}</h1>
            <POBadge status={display} />
          </div>
          <p className="text-[14px] text-ink-500">
            {supplier.name} → {godown.name} ·{" "}
            {po.status === "received"
              ? `received ${formatShortDate(po.receivedAt!)}`
              : po.status === "cancelled"
                ? "cancelled"
                : late
                  ? `was due ${formatShortDate(po.expectedDate)} (${-dueIn} day${dueIn === -1 ? "" : "s"} late)`
                  : `expected ${formatDayDistance(po.expectedDate, now)}, ${formatShortDate(po.expectedDate)}`}
          </p>
        </div>
        <div className="no-print flex flex-wrap gap-2">
          {po.status === "pending" ? (
            <>
              <Button
                variant="ghost"
                className="text-danger hover:bg-danger-bg hover:text-danger"
                onClick={() => setCancelling(true)}
              >
                Cancel PO
              </Button>
              <Button onClick={() => set({ edit: "1" })}>
                <Pencil className="size-4" aria-hidden />
                Edit
              </Button>
            </>
          ) : null}
          <Button onClick={() => window.print()}>
            <Printer className="size-4" aria-hidden />
            Print
          </Button>
          {po.status === "pending" ? (
            <Button variant="primary" onClick={() => setReceiving(true)}>
              <PackageCheck className="size-4" aria-hidden />
              Mark as received
            </Button>
          ) : null}
        </div>
      </div>

      <div className="hidden items-start gap-6 md:grid lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex min-w-0 flex-col gap-6">
          <Card className="grid grid-cols-2 gap-5 p-5 md:grid-cols-4">
            <InfoBlock
              label="Supplier"
              sub={`${supplier.city} · ${supplier.leadTimeDays}-day lead time`}
            >
              <Link
                href={`/suppliers/${supplier.id}`}
                className="text-brand-700 hover:text-brand-800"
              >
                {supplier.name}
              </Link>
            </InfoBlock>
            <InfoBlock label="Receive into" sub={`${godown.label} · ${godown.code}`}>
              {godown.name}
            </InfoBlock>
            <InfoBlock label="Order date" sub={`by ${po.createdBy}`}>
              {formatDate(po.orderDate)}
            </InfoBlock>
            {po.status === "received" ? (
              <InfoBlock label="Received" sub={`Expected ${formatShortDate(po.expectedDate)}`}>
                {formatDate(po.receivedAt!)}
              </InfoBlock>
            ) : (
              <InfoBlock
                label="Expected"
                sub={
                  po.status === "cancelled" ? (
                    "—"
                  ) : late ? (
                    <span className="text-danger">{-dueIn} days late</span>
                  ) : (
                    formatDayDistance(po.expectedDate, now)
                  )
                }
              >
                {formatDate(po.expectedDate)}
              </InfoBlock>
            )}
          </Card>

          <Card className="overflow-hidden">
            <CardHeader title="Items" />
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr>
                    <th
                      scope="col"
                      className="border-b border-ink-200 bg-ink-50 px-4 py-2.5 text-left caption"
                    >
                      Item
                    </th>
                    <th
                      scope="col"
                      className="border-b border-ink-200 bg-ink-50 px-4 py-2.5 text-right caption"
                    >
                      Qty
                    </th>
                    <th
                      scope="col"
                      className="border-b border-ink-200 bg-ink-50 px-4 py-2.5 text-right caption whitespace-nowrap"
                    >
                      Unit cost
                    </th>
                    <th
                      scope="col"
                      className="border-b border-ink-200 bg-ink-50 px-4 py-2.5 text-right caption whitespace-nowrap"
                    >
                      Line total
                    </th>
                    <th
                      scope="col"
                      className="hidden border-b border-ink-200 bg-ink-50 px-4 py-2.5 text-right caption whitespace-nowrap sm:table-cell"
                    >
                      In {godown.name} now
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {po.lines.map((l) => {
                    const item = data.items[l.itemId]!;
                    const here = data.stock[l.itemId]?.[po.godownId] ?? 0;
                    const h = health(data, l.itemId, now);
                    return (
                      <tr
                        key={l.itemId}
                        className="border-b border-ink-100 last:border-0 hover:bg-ink-50"
                      >
                        <td className="px-4 py-3">
                          <Link
                            href={`/stock/${item.id}`}
                            className="flex flex-col hover:[&_span:first-child]:text-brand-700"
                          >
                            <span className="font-medium text-ink-950">{item.name}</span>
                            <span className="font-mono text-[12px] text-ink-500">{item.sku}</span>
                          </Link>
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums">{formatNumber(l.qty)}</td>
                        <td className="px-4 py-3 text-right tabular-nums">
                          {formatINR(l.unitCost)}
                        </td>
                        <td className="px-4 py-3 text-right font-medium text-ink-950 tabular-nums">
                          {formatINR(lineTotal(l))}
                        </td>
                        <td className="hidden px-4 py-3 text-right tabular-nums sm:table-cell">
                          {h === "low" || h === "out" ? (
                            <Badge
                              tone={HEALTH_STATUS[h].tone}
                              icon={HEALTH_STATUS[h].icon}
                              title={`${item.name}: ${HEALTH_STATUS[h].label}`}
                            >
                              {formatNumber(here)}
                            </Badge>
                          ) : (
                            formatNumber(here)
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="flex justify-end border-t border-ink-200 px-5 py-4">
              <TotalsList
                units={t.units}
                subtotal={t.subtotal}
                gst={t.gst}
                total={t.total}
                className="w-full max-w-[340px]"
              />
            </div>
          </Card>
        </div>

        <aside className="flex flex-col gap-4 rounded-lg border border-ink-200 bg-white p-5 shadow-xs">
          <h2 className="text-h2">Timeline</h2>
          <StatusTimeline steps={steps} />
          {po.note ? (
            <div className="flex flex-col gap-1 border-t border-ink-100 pt-4">
              <span className="caption">Note</span>
              <span className="text-small text-ink-700">{po.note}</span>
            </div>
          ) : null}
        </aside>
      </div>

      <Dialog
        open={receiving}
        onOpenChange={setReceiving}
        icon={
          <DialogIcon>
            <PackageCheck />
          </DialogIcon>
        }
        title={`Mark ${po.id} as received?`}
        description={`Adds ${formatNumber(t.units)} units across ${po.lines.length} item${po.lines.length === 1 ? "" : "s"} to ${godown.name}. This can't be undone.`}
        footer={
          <>
            <Button onClick={() => setReceiving(false)}>Cancel</Button>
            <Button variant="primary" onClick={receive}>
              Mark as received
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3 pb-3">
          {effect ? <StockEffectTable rows={effect.rows} godownName={godown.name} /> : null}
          {effect?.clears.length ? (
            <EffectBox>
              <CircleCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>
                {effect.clears
                  .map((c) => {
                    const item = data.items[c.itemId]!;
                    return `${item.name} leaves the low-stock list (${formatNumber(totalQty(data, c.itemId) + c.qty)} total, min ${item.minLevel})`;
                  })
                  .join(". ")}
                .
              </span>
            </EffectBox>
          ) : null}
        </div>
      </Dialog>

      <Dialog
        open={cancelling}
        onOpenChange={setCancelling}
        icon={
          <DialogIcon tone="danger">
            <Ban />
          </DialogIcon>
        }
        title={`Cancel ${po.id}?`}
        description={`The order to ${supplier.name} is closed. No stock changes, and its ${formatNumber(t.units)} units stop counting as “on order”.`}
        footer={
          <>
            <Button onClick={() => setCancelling(false)}>Keep order</Button>
            <Button variant="danger" onClick={cancel}>
              Cancel purchase order
            </Button>
          </>
        }
      />
    </Page>
  );
}

export function PurchaseDetailView({ id }: { id: string }) {
  return (
    <Hydrated>
      <PurchaseDetailContent id={id} />
    </Hydrated>
  );
}
