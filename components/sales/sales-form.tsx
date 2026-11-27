"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Info, ReceiptText, TriangleAlert, X } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Hydrated, Page, PageHeader } from "@/components/layout/page";
import {
  LineItemsEditor,
  lineIssues,
  newLineKey,
  parsePrice,
  parseQty,
  type DraftLine,
} from "@/components/shared/line-items-editor";
import { TotalsList } from "@/components/shared/order-parts";
import { SaleBadge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { now as clockNow } from "@/lib/domain/clock";
import { addDays } from "@/lib/domain/dates";
import { totals } from "@/lib/domain/money";
import { customerStats } from "@/lib/domain/selectors";
import type { SalesOrder } from "@/lib/domain/types";
import {
  formatDate,
  formatINR,
  formatINR0,
  formatNumber,
  fromDateInput,
  toDateInput,
} from "@/lib/format";
import { useInventory } from "@/lib/store/inventory-store";
import { useUI } from "@/lib/store/ui-store";

export function SalesForm({ existing, onDone }: { existing?: SalesOrder; onDone?: () => void }) {
  const router = useRouter();
  const params = useSearchParams();
  const data = useInventory();
  const createSale = useInventory((s) => s.createSale);
  const updateSale = useInventory((s) => s.updateSale);
  const updateAndInvoiceSale = useInventory((s) => s.updateAndInvoiceSale);
  const openTransfer = useUI((s) => s.openTransfer);
  const today = useMemo(() => clockNow(), []);

  // Duplicate an order: /sales/new?from=SO-1087
  const source = !existing ? data.sales[params.get("from") ?? ""] : undefined;
  const seedDoc = existing ?? source;

  const [customerId, setCustomerId] = useState(seedDoc?.customerId ?? params.get("customer") ?? "");
  const [godownId, setGodownId] = useState(
    seedDoc?.godownId ?? (data.godownScope !== "all" ? data.godownScope : "bhw"),
  );
  const [orderDate, setOrderDate] = useState(toDateInput(existing?.orderDate ?? today));
  const [customerRef, setCustomerRef] = useState(existing?.customerRef ?? "");
  const [notes, setNotes] = useState(seedDoc?.notes ?? "");
  const [lines, setLines] = useState<DraftLine[]>(() =>
    seedDoc
      ? seedDoc.lines.map((l) => ({
          key: newLineKey(),
          itemId: l.itemId,
          qty: String(l.qty),
          price: String(l.unitPrice),
        }))
      : [],
  );
  const [submitted, setSubmitted] = useState(false);
  const [touched, setTouched] = useState<Set<string>>(new Set());
  const [headerErr, setHeaderErr] = useState<Record<string, string>>({});

  const customer = data.customers[customerId];
  const godownName = data.godowns[godownId]?.name ?? "";
  const issues = lineIssues(data, lines, godownId, "sale");
  const shortCount = Object.values(issues).filter((i) => i.short).length;
  const fieldIssues = Object.values(issues).filter((i) => i.qty || i.price).length;
  const parsed = lines.map((l) => ({
    itemId: l.itemId,
    qty: parseQty(l.qty),
    unitPrice: parsePrice(l.price),
  }));
  const t = totals(
    parsed.map((l) => ({
      qty: Number.isFinite(l.qty) ? l.qty : 0,
      unitPrice: Number.isFinite(l.unitPrice) ? l.unitPrice : 0,
    })),
  );
  const outstanding = customer ? customerStats(data, customer.id, today).outstanding : 0;
  const canInvoice = !!customerId && lines.length > 0 && Object.keys(issues).length === 0;
  const dueDate = customer ? addDays(today, customer.creditDays) : null;

  const validateHeader = () => {
    const errs: Record<string, string> = {};
    if (!customerId) errs.customerId = "Choose a customer.";
    if (!lines.length) errs.lines = "Add at least one item.";
    setHeaderErr(errs);
    return Object.keys(errs).length === 0;
  };

  const input = () => ({
    customerId,
    godownId,
    lines: parsed,
    orderDate: fromDateInput(orderDate),
    customerRef,
    notes,
  });

  const saveDraft = () => {
    setSubmitted(true);
    if (!validateHeader() || fieldIssues > 0) return;
    const r = existing ? updateSale(existing.id, input()) : createSale(input());
    if (!r.ok) return void toast.error(r.error.message);
    toast.success(existing ? `Saved draft ${r.id}` : `Draft ${r.id} saved`, {
      description: "Drafts don't change stock.",
    });
    if (onDone) onDone();
    else router.push(`/sales/${r.id}`);
  };

  const createInvoice = () => {
    setSubmitted(true);
    if (!validateHeader() || !canInvoice) return;
    const r = existing
      ? updateAndInvoiceSale(existing.id, input())
      : createSale(input(), { invoice: true });
    if (!r.ok) return void toast.error(r.error.message);
    toast.success(`Invoice ${r.id} created`, {
      description: `${formatNumber(t.units)} units left ${godownName}. Total ${formatINR0(t.total)}.`,
      action: { label: "Print", onClick: () => router.push(`/sales/${r.id}/print`) },
    });
    router.push(`/sales/${r.id}`);
  };

  const nextId = `SO-${data.counters.so + 1}`;
  const docId = existing?.id ?? nextId;
  const blockedCount = shortCount + (submitted ? fieldIssues : 0);
  const close = () => {
    if (onDone) onDone();
    else router.push(existing ? `/sales/${existing.id}` : "/sales");
  };

  return (
    // Under 768 px the form is a full-screen task view (mockup: Mobile new sales order)
    <div className="max-md:fixed max-md:inset-0 max-md:z-45 max-md:overflow-y-auto max-md:bg-ink-50 max-md:pb-44">
      <div className="sticky top-0 z-10 flex h-14 items-center gap-1 border-b border-ink-200 bg-white px-2 md:hidden">
        <Button variant="ghost" size="icon" aria-label="Close" onClick={close}>
          <X className="size-5" />
        </Button>
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-[15px] font-semibold text-ink-950">
            {existing ? `Edit ${existing.id}` : "New sales order"}
          </span>
          <span className="font-mono text-[12px] text-ink-500">{docId} · Draft</span>
        </div>
        <Button variant="ghost" className="font-semibold text-brand-700" onClick={saveDraft}>
          Save draft
        </Button>
      </div>
      <Page className="max-md:gap-5 max-md:pt-4">
        <div className="hidden md:block">
          <PageHeader
            title={existing ? `Edit ${existing.id}` : "New sales order"}
            titleClassName={existing ? "font-mono" : undefined}
            badge={
              <>
                {!existing ? (
                  <span className="font-mono text-[13px] font-medium text-ink-500">{nextId}</span>
                ) : null}
                <SaleBadge status="draft" />
              </>
            }
            description={
              source
                ? `Copied from ${source.id}. Review quantities and prices before invoicing.`
                : "Stock is checked against the godown you pick. Nothing changes until you create the invoice."
            }
          />
        </div>
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="flex min-w-0 flex-col gap-6 max-md:gap-5">
            <Card className="grid gap-5 p-5 md:grid-cols-2">
              <Field
                label="Customer"
                error={headerErr.customerId}
                hint={
                  customer
                    ? `${customer.city} · ${customer.creditDays}-day credit${outstanding > 0 ? ` · ${formatINR0(outstanding)} outstanding` : ""}`
                    : undefined
                }
              >
                {(p) => (
                  <Select
                    {...p}
                    value={customerId}
                    onChange={(e) => {
                      setCustomerId(e.target.value);
                      setHeaderErr((x) => ({ ...x, customerId: "" }));
                    }}
                  >
                    <option value="">Choose a customer…</option>
                    {Object.values(data.customers)
                      .sort((a, b) => a.name.localeCompare(b.name))
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} · {c.city}
                        </option>
                      ))}
                  </Select>
                )}
              </Field>
              <Field label="Ship from godown" hint="Changing the godown re-checks every line">
                {(p) => (
                  <Select {...p} value={godownId} onChange={(e) => setGodownId(e.target.value)}>
                    {Object.values(data.godowns).map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name} · {g.code}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              <Field label="Order date" className="max-md:hidden">
                {(p) => (
                  <Input
                    {...p}
                    type="date"
                    value={orderDate}
                    onChange={(e) => setOrderDate(e.target.value)}
                  />
                )}
              </Field>
              <Field label="Customer reference" optional className="max-md:hidden">
                {(p) => (
                  <Input
                    {...p}
                    value={customerRef}
                    onChange={(e) => setCustomerRef(e.target.value)}
                    placeholder="e.g. SHS/PO/2211"
                  />
                )}
              </Field>
            </Card>

            <Card className="overflow-hidden max-md:overflow-visible max-md:border-0 max-md:bg-transparent max-md:shadow-none">
              <CardHeader
                title="Items"
                className="max-md:border-0 max-md:px-0 max-md:pt-0 max-md:pb-3"
                action={
                  <span className="text-small text-ink-500">
                    {lines.length} line{lines.length === 1 ? "" : "s"}
                  </span>
                }
              />
              {lines.length === 0 ? (
                <p
                  className={`px-5 pt-5 pb-1 text-small max-md:px-0 max-md:pt-0 ${headerErr.lines ? "text-danger" : "text-ink-500"}`}
                >
                  {headerErr.lines ??
                    "No items yet. Add the first item below — available stock is shown for the chosen godown."}
                </p>
              ) : null}
              <LineItemsEditor
                data={data}
                mode="sale"
                godownId={godownId}
                lines={lines}
                onChange={(l) => {
                  setLines(l);
                  if (l.length) setHeaderErr((x) => ({ ...x, lines: "" }));
                }}
                issues={issues}
                showErrors={submitted}
                touched={touched}
                onTouch={(k) => setTouched((s) => new Set(s).add(k))}
                onTransfer={(itemId, fromGodownId, qty) =>
                  openTransfer({ itemId, fromGodownId, qty })
                }
                bareMobile
              />
            </Card>

            {/* Mobile totals (the summary panel is desktop-only) */}
            {lines.length ? (
              <Card className="px-4 py-1 md:hidden">
                <dl className="divide-y divide-ink-100 text-[14px]">
                  <div className="flex justify-between py-3">
                    <dt className="text-ink-500">Subtotal · {formatNumber(t.units)} units</dt>
                    <dd className="text-ink-950 tabular-nums">{formatINR(t.subtotal)}</dd>
                  </div>
                  <div className="flex justify-between py-3">
                    <dt className="text-ink-500">GST 18%</dt>
                    <dd className="text-ink-950 tabular-nums">{formatINR(t.gst)}</dd>
                  </div>
                </dl>
              </Card>
            ) : null}

            <Card className="p-5 max-md:p-4">
              <Field label="Notes on invoice" optional>
                {(p) => (
                  <Textarea
                    {...p}
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="e.g. Deliver to Thane store before 10 AM."
                  />
                )}
              </Field>
            </Card>
          </div>

          <aside className="flex flex-col gap-4 rounded-lg border border-ink-200 bg-white p-5 shadow-xs max-md:hidden lg:sticky lg:top-[84px]">
            <h2 className="text-h2">Summary</h2>
            <TotalsList units={t.units} subtotal={t.subtotal} gst={t.gst} total={t.total} />
            <div className="flex gap-2 rounded-md border border-brand-100 bg-brand-50 px-3 py-2.5 text-small text-brand-800">
              <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>
                <b className="font-semibold">When you create the invoice</b>
                <br />
                Stock in {godownName} goes down by {formatNumber(t.units)} units across{" "}
                {lines.length} item{lines.length === 1 ? "" : "s"}.
                {dueDate ? ` Payment due ${formatDate(dueDate)}.` : ""}
              </span>
            </div>
            {shortCount > 0 || (submitted && fieldIssues > 0) ? (
              <div
                role="alert"
                className="flex gap-2 rounded-md border border-[#FECDD3] bg-danger-bg px-3 py-2.5 text-small text-danger"
              >
                <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                <span>
                  Fix {shortCount + (submitted ? fieldIssues : 0)} line
                  {shortCount + fieldIssues === 1 ? "" : "s"} before invoicing.
                  {shortCount > 0 && fieldIssues === 0
                    ? " You can still save this as a draft."
                    : ""}
                </span>
              </div>
            ) : null}
            <Button
              variant="primary"
              size="lg"
              onClick={createInvoice}
              disabled={submitted ? !canInvoice : shortCount > 0}
            >
              Create invoice
            </Button>
            <Button size="lg" onClick={saveDraft}>
              {existing ? "Save draft" : "Save draft"}
            </Button>
            <ButtonLink
              href={existing ? `/sales/${existing.id}` : "/sales"}
              variant="ghost"
              onClick={(e) => {
                if (onDone) {
                  e.preventDefault();
                  onDone();
                }
              }}
            >
              Cancel
            </ButtonLink>
          </aside>
        </div>
      </Page>
      {/* Mobile sticky footer: total and the primary action */}
      <div className="fixed inset-x-0 bottom-0 z-10 flex flex-col gap-2.5 border-t border-ink-200 bg-white px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] md:hidden">
        <div className="flex items-baseline justify-between">
          <span className="text-[14px] text-ink-500">Total</span>
          <span className="text-[22px] font-semibold tracking-[-0.01em] text-ink-950 tabular-nums">
            {formatINR(t.total)}
          </span>
        </div>
        <Button
          variant="primary"
          size="lg"
          className="h-12 w-full text-[15px]"
          onClick={createInvoice}
          disabled={submitted ? !canInvoice : shortCount > 0}
        >
          <ReceiptText className="size-4" aria-hidden />
          Create invoice
        </Button>
        {blockedCount > 0 ? (
          <p role="alert" className="text-center text-[12px] text-danger">
            Fix {blockedCount} line{blockedCount === 1 ? "" : "s"} to invoice.
            {shortCount > 0 && fieldIssues === 0 ? " You can still save a draft." : ""}
          </p>
        ) : null}
      </div>
    </div>
  );
}

export function NewSaleView() {
  return (
    <Hydrated>
      <SalesForm />
    </Hydrated>
  );
}
