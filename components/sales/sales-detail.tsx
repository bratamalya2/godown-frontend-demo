"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Ban, CircleCheck, Copy, Pencil, Printer, ReceiptText, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Hydrated, NotFoundState, Page } from "@/components/layout/page";
import {
  StatusTimeline,
  StockEffectTable,
  TotalsList,
  type TimelineStep,
} from "@/components/shared/order-parts";
import { SaleBadge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Dialog, DialogIcon, EffectBox } from "@/components/ui/dialog";
import { InfoBlock } from "@/components/ui/misc";
import { lineTotal, totals } from "@/lib/domain/money";
import { stockShortfalls, shortfallMessage } from "@/lib/domain/sales";
import { daysLate, isOverdue, saleDisplayStatus } from "@/lib/domain/selectors";
import { statusFor, totalQty } from "@/lib/domain/stock";
import {
  formatDate,
  formatDateTime,
  formatINR,
  formatINR0,
  formatNumber,
  formatShortDate,
} from "@/lib/format";
import { useNow } from "@/lib/hooks/use-now";
import { useUrlFilters } from "@/lib/hooks/use-url-filters";
import { useInventory } from "@/lib/store/inventory-store";
import { cn } from "@/lib/utils";
import { SalesForm } from "./sales-form";

function SalesDetailContent({ id }: { id: string }) {
  const router = useRouter();
  const data = useInventory();
  const invoiceSale = useInventory((s) => s.invoiceSale);
  const markPaid = useInventory((s) => s.markPaid);
  const cancelSale = useInventory((s) => s.cancelSale);
  const now = useNow();
  const { get, set } = useUrlFilters();
  const [dialog, setDialog] = useState<null | "invoice" | "cancel" | "paid">(null);
  const so = data.sales[id];

  if (!so) {
    return (
      <NotFoundState
        title={`${id} not found`}
        description="This sales order doesn't exist in this browser's data. It may have been created before a reset."
        action={<ButtonLink href="/sales">Back to sales orders</ButtonLink>}
      />
    );
  }

  if (get("edit") === "1" && so.status === "draft") {
    return <SalesForm existing={so} onDone={() => set({ edit: null })} />;
  }

  const customer = data.customers[so.customerId]!;
  const godown = data.godowns[so.godownId]!;
  const t = totals(so.lines);
  const display = saleDisplayStatus(so, now);
  const overdue = isOverdue(so, now);
  const shortfalls = so.status === "draft" ? stockShortfalls(data, so.godownId, so.lines) : [];

  const effectRows = so.lines.map((l) => {
    const before = data.stock[l.itemId]?.[so.godownId] ?? 0;
    const sign = so.status === "draft" ? -1 : 1;
    return {
      name: data.items[l.itemId]?.name ?? l.itemId,
      before,
      after: before + sign * l.qty,
      itemId: l.itemId,
      qty: l.qty,
    };
  });
  const goingLow =
    so.status === "draft"
      ? effectRows.filter((r) => {
          const item = data.items[r.itemId]!;
          const total = totalQty(data, r.itemId);
          return (
            statusFor(total, item.minLevel) === "in" &&
            statusFor(total - r.qty, item.minLevel) !== "in"
          );
        })
      : [];

  const steps: TimelineStep[] = [
    { label: "Created", sub: formatDateTime(so.createdAt), state: "done" },
  ];
  if (so.status === "cancelled") {
    if (so.invoicedAt)
      steps.push({ label: "Invoiced", sub: formatDateTime(so.invoicedAt), state: "done" });
    steps.push({
      label: "Cancelled",
      sub: `${so.cancelledAt ? formatDateTime(so.cancelledAt) : ""}${so.stockReturned ? " · stock returned" : ""}`,
      state: "cancelled",
    });
  } else {
    steps.push({
      label: "Invoiced",
      sub: so.invoicedAt
        ? `${formatDateTime(so.invoicedAt)} · stock left ${godown.name}`
        : "Reduces stock in " + godown.name,
      state: so.invoicedAt ? "done" : "current",
    });
    steps.push({
      label: overdue ? "Payment overdue" : "Paid",
      sub: so.paidAt
        ? formatDateTime(so.paidAt)
        : so.dueDate
          ? overdue
            ? `Was due ${formatShortDate(so.dueDate)} · ${daysLate(so.dueDate, now)} days late`
            : `Due ${formatDate(so.dueDate)}`
          : `Due ${customer.creditDays} days after invoicing`,
      state: so.paidAt ? "done" : so.invoicedAt ? "current" : "upcoming",
    });
  }

  const run = (kind: "invoice" | "cancel" | "paid") => {
    const r =
      kind === "invoice"
        ? invoiceSale(so.id)
        : kind === "paid"
          ? markPaid(so.id)
          : cancelSale(so.id);
    setDialog(null);
    if (!r.ok) return void toast.error(r.error.message);
    if (kind === "invoice")
      toast.success(`Invoice ${so.id} created`, {
        description: `${formatNumber(t.units)} units left ${godown.name}.`,
        action: { label: "Print", onClick: () => router.push(`/sales/${so.id}/print`) },
      });
    else if (kind === "paid")
      toast.success(`${so.id} marked paid`, { description: formatINR(t.total) });
    else
      toast(`Cancelled ${so.id}`, {
        description:
          so.status === "invoiced"
            ? `${formatNumber(t.units)} units returned to ${godown.name}.`
            : "No stock was changed.",
      });
  };

  const subline =
    so.status === "draft"
      ? `Draft · created ${formatShortDate(so.createdAt)}`
      : so.status === "cancelled"
        ? `Cancelled ${so.cancelledAt ? formatShortDate(so.cancelledAt) : ""}`
        : so.status === "paid"
          ? `Invoiced ${formatShortDate(so.invoicedAt!)} · paid ${formatShortDate(so.paidAt!)}`
          : overdue
            ? `Invoiced ${formatShortDate(so.invoicedAt!)} · ${daysLate(so.dueDate!, now)} days overdue`
            : `Invoiced ${formatShortDate(so.invoicedAt!)} · due ${formatShortDate(so.dueDate!)}`;

  return (
    <Page>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-mono text-h1">{so.id}</h1>
            <SaleBadge status={display} />
          </div>
          <p className="text-[14px] text-ink-500">
            {customer.name} · {godown.name} · {subline}
          </p>
        </div>
        <div className="no-print flex flex-wrap gap-2">
          {so.status === "draft" || so.status === "invoiced" ? (
            <Button variant="ghost" onClick={() => setDialog("cancel")}>
              <Ban className="size-4" aria-hidden />
              {so.status === "invoiced" ? "Cancel invoice" : "Cancel"}
            </Button>
          ) : null}
          <ButtonLink href={`/sales/new?from=${so.id}`} variant="ghost">
            <Copy className="size-4" aria-hidden />
            Duplicate
          </ButtonLink>
          {so.status === "draft" ? (
            <>
              <Button onClick={() => set({ edit: "1" })}>
                <Pencil className="size-4" aria-hidden />
                Edit
              </Button>
              <Button variant="primary" onClick={() => setDialog("invoice")}>
                <ReceiptText className="size-4" aria-hidden />
                Invoice
              </Button>
            </>
          ) : null}
          {so.status === "invoiced" || so.status === "paid" ? (
            <ButtonLink href={`/sales/${so.id}/print`}>
              <Printer className="size-4" aria-hidden />
              Print invoice
            </ButtonLink>
          ) : null}
          {so.status === "invoiced" ? (
            <Button variant="primary" onClick={() => setDialog("paid")}>
              <CircleCheck className="size-4" aria-hidden />
              Mark paid
            </Button>
          ) : null}
        </div>
      </div>

      {shortfalls.length ? (
        <div
          className="flex flex-wrap items-center gap-3 rounded-lg border border-[#FECDD3] bg-danger-bg px-4 py-3 text-[14px] text-danger"
          role="alert"
        >
          <TriangleAlert className="size-4 shrink-0" aria-hidden />
          <span className="flex-1">
            Not enough stock to invoice:{" "}
            {shortfalls
              .map(
                (s) =>
                  `${data.items[s.itemId]?.name} (${s.requested} ordered, ${s.available} in ${godown.name})`,
              )
              .join("; ")}
            .
          </span>
          <Button size="sm" onClick={() => set({ edit: "1" })}>
            Edit draft
          </Button>
        </div>
      ) : null}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex min-w-0 flex-col gap-6">
          <Card className="grid grid-cols-2 gap-5 p-5 md:grid-cols-4">
            <InfoBlock
              label="Customer"
              sub={`${customer.city} · ${customer.creditDays}-day credit`}
            >
              <Link
                href={`/customers/${customer.id}`}
                className="text-brand-700 hover:text-brand-800"
              >
                {customer.name}
              </Link>
            </InfoBlock>
            <InfoBlock label="Ship from" sub={`${godown.label} · ${godown.code}`}>
              {godown.name}
            </InfoBlock>
            <InfoBlock
              label="Order date"
              sub={so.customerRef ? `Ref ${so.customerRef}` : undefined}
            >
              {formatDate(so.orderDate)}
            </InfoBlock>
            <InfoBlock
              label={so.paidAt ? "Paid" : "Due date"}
              sub={
                overdue ? (
                  <span className="text-danger">{daysLate(so.dueDate!, now)} days late</span>
                ) : so.paidAt ? (
                  `Due was ${formatShortDate(so.dueDate!)}`
                ) : undefined
              }
            >
              {so.paidAt
                ? formatDate(so.paidAt)
                : so.dueDate
                  ? formatDate(so.dueDate)
                  : "On invoicing"}
            </InfoBlock>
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
                    {so.status === "draft" ? (
                      <th
                        scope="col"
                        className="hidden border-b border-ink-200 bg-ink-50 px-4 py-2.5 text-right caption sm:table-cell"
                      >
                        Available
                      </th>
                    ) : null}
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
                      Unit price
                    </th>
                    <th
                      scope="col"
                      className="border-b border-ink-200 bg-ink-50 px-4 py-2.5 text-right caption whitespace-nowrap"
                    >
                      Line total
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {so.lines.map((l) => {
                    const item = data.items[l.itemId]!;
                    const avail = data.stock[l.itemId]?.[so.godownId] ?? 0;
                    const short = shortfalls.some((s) => s.itemId === l.itemId);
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
                        {so.status === "draft" ? (
                          <td
                            className={cn(
                              "hidden px-4 py-3 text-right tabular-nums sm:table-cell",
                              short && "font-semibold text-danger",
                            )}
                            title={short ? shortfallMessage(data, so.godownId, avail) : undefined}
                          >
                            {formatNumber(avail)}
                          </td>
                        ) : null}
                        <td className="px-4 py-3 text-right tabular-nums">{formatNumber(l.qty)}</td>
                        <td className="px-4 py-3 text-right tabular-nums">
                          {formatINR(l.unitPrice)}
                        </td>
                        <td className="px-4 py-3 text-right font-medium text-ink-950 tabular-nums">
                          {formatINR(lineTotal(l))}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap items-start justify-between gap-4 border-t border-ink-200 px-5 py-4">
              {so.notes ? (
                <div className="flex max-w-sm flex-col gap-1">
                  <span className="caption">Notes on invoice</span>
                  <span className="text-small text-ink-700">{so.notes}</span>
                </div>
              ) : (
                <span />
              )}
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
          <h2 className="text-h2">Status</h2>
          <StatusTimeline steps={steps} />
          {so.status === "paid" ? (
            <p className="border-t border-ink-100 pt-4 text-small text-ink-500">
              Paid invoices can&apos;t be cancelled. Returns need a credit note, which isn&apos;t
              supported yet.
            </p>
          ) : null}
        </aside>
      </div>

      <Dialog
        open={dialog === "invoice"}
        onOpenChange={(o) => !o && setDialog(null)}
        icon={
          <DialogIcon>
            <ReceiptText />
          </DialogIcon>
        }
        title={`Invoice ${so.id}?`}
        description={`Takes ${formatNumber(t.units)} units out of ${godown.name} and bills ${customer.name} ${formatINR(t.total)}, due in ${customer.creditDays} days.`}
        footer={
          <>
            <Button onClick={() => setDialog(null)}>Cancel</Button>
            <Button
              variant="primary"
              disabled={shortfalls.length > 0}
              onClick={() => run("invoice")}
            >
              Create invoice
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3 pb-3">
          <StockEffectTable rows={effectRows} godownName={godown.name} />
          {shortfalls.length ? (
            <EffectBox tone="danger">
              <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>{shortfallMessage(data, so.godownId, shortfalls[0]!.available)}</span>
            </EffectBox>
          ) : goingLow.length ? (
            <EffectBox tone="warning">
              <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>
                {goingLow.map((g) => g.name).join(", ")} will drop to or below minimum and show in
                low-stock alerts.
              </span>
            </EffectBox>
          ) : null}
        </div>
      </Dialog>

      <Dialog
        open={dialog === "cancel"}
        onOpenChange={(o) => !o && setDialog(null)}
        icon={
          <DialogIcon tone="danger">
            <Ban />
          </DialogIcon>
        }
        title={so.status === "invoiced" ? `Cancel invoice ${so.id}?` : `Cancel draft ${so.id}?`}
        description={
          so.status === "invoiced"
            ? `Returns ${formatNumber(t.units)} units to ${godown.name} and removes ${formatINR0(t.total)} from ${customer.name}'s outstanding.`
            : "The draft is closed. Stock isn't affected."
        }
        footer={
          <>
            <Button onClick={() => setDialog(null)}>Keep it</Button>
            <Button variant="danger" onClick={() => run("cancel")}>
              {so.status === "invoiced" ? "Cancel and return stock" : "Cancel draft"}
            </Button>
          </>
        }
      >
        {so.status === "invoiced" ? (
          <div className="pb-3">
            <StockEffectTable rows={effectRows} godownName={godown.name} />
          </div>
        ) : null}
      </Dialog>

      <Dialog
        open={dialog === "paid"}
        onOpenChange={(o) => !o && setDialog(null)}
        icon={
          <DialogIcon>
            <CircleCheck />
          </DialogIcon>
        }
        title={`Mark ${so.id} as paid?`}
        description={`Records ${formatINR(t.total)} received from ${customer.name}. Stock isn't affected.`}
        footer={
          <>
            <Button onClick={() => setDialog(null)}>Cancel</Button>
            <Button variant="primary" onClick={() => run("paid")}>
              Mark paid
            </Button>
          </>
        }
      />
    </Page>
  );
}

export function SalesDetailView({ id }: { id: string }) {
  return (
    <Hydrated>
      <SalesDetailContent id={id} />
    </Hydrated>
  );
}
