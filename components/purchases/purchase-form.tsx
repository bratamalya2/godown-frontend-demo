"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Info } from "lucide-react";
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
import { POBadge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { now as clockNow } from "@/lib/domain/clock";
import { addDays } from "@/lib/domain/dates";
import { totals } from "@/lib/domain/money";
import type { PurchaseOrder } from "@/lib/domain/types";
import { formatDate, formatNumber, fromDateInput, toDateInput } from "@/lib/format";
import { useInventory } from "@/lib/store/inventory-store";

export function PurchaseForm({
  existing,
  onDone,
}: {
  existing?: PurchaseOrder;
  onDone?: () => void;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const data = useInventory();
  const createPurchase = useInventory((s) => s.createPurchase);
  const updatePurchase = useInventory((s) => s.updatePurchase);
  const today = useMemo(() => clockNow(), []);

  // Prefill from Reorder (?item=i12&qty=40) — preferred supplier + main godown (FR-14)
  const prefill = useMemo(() => {
    if (existing) return null;
    const itemId = params.get("item");
    const item = itemId ? data.items[itemId] : undefined;
    if (!item) return null;
    const qty = Math.max(1, Math.floor(Number(params.get("qty")) || item.minLevel));
    return { item, qty };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const supplierParam = params.get("supplier");
  const initialSupplier =
    existing?.supplierId ??
    prefill?.item.preferredSupplierId ??
    (supplierParam && data.suppliers[supplierParam] ? supplierParam : "");
  const [supplierId, setSupplierId] = useState(initialSupplier);
  const [godownId, setGodownId] = useState(
    existing?.godownId ?? (data.godownScope !== "all" ? data.godownScope : "bhw"),
  );
  const [orderDate, setOrderDate] = useState(toDateInput(existing?.orderDate ?? today));
  const leadDate = (sid: string) =>
    toDateInput(addDays(today, data.suppliers[sid]?.leadTimeDays ?? 7));
  const [expected, setExpected] = useState(
    existing
      ? toDateInput(existing.expectedDate)
      : initialSupplier
        ? leadDate(initialSupplier)
        : "",
  );
  const [expectedTouched, setExpectedTouched] = useState(!!existing);
  const [note, setNote] = useState(existing?.note ?? "");
  const [lines, setLines] = useState<DraftLine[]>(() =>
    existing
      ? existing.lines.map((l) => ({
          key: newLineKey(),
          itemId: l.itemId,
          qty: String(l.qty),
          price: String(l.unitCost),
        }))
      : prefill
        ? [
            {
              key: newLineKey(),
              itemId: prefill.item.id,
              qty: String(prefill.qty),
              price: String(prefill.item.costPrice),
            },
          ]
        : [],
  );
  const [submitted, setSubmitted] = useState(false);
  const [touched, setTouched] = useState<Set<string>>(new Set());
  const [headerErr, setHeaderErr] = useState<Record<string, string>>({});

  const issues = lineIssues(data, lines, godownId, "purchase");
  const parsed = lines.map((l) => ({
    itemId: l.itemId,
    qty: parseQty(l.qty),
    unitCost: parsePrice(l.price),
  }));
  const t = totals(
    parsed.map((l) => ({
      qty: Number.isFinite(l.qty) ? l.qty : 0,
      unitCost: Number.isFinite(l.unitCost) ? l.unitCost : 0,
    })),
  );
  const supplier = data.suppliers[supplierId];
  const godownName = data.godowns[godownId]?.name ?? "";

  const submit = () => {
    setSubmitted(true);
    const errs: Record<string, string> = {};
    if (!supplierId) errs.supplierId = "Choose a supplier.";
    if (!lines.length) errs.lines = "Add at least one item.";
    setHeaderErr(errs);
    if (Object.keys(errs).length || Object.keys(issues).length) return;
    const input = {
      supplierId,
      godownId,
      lines: parsed,
      orderDate: fromDateInput(orderDate),
      expectedDate: expected ? fromDateInput(expected) : undefined,
      note: note.trim() || undefined,
    };
    const r = existing ? updatePurchase(existing.id, input) : createPurchase(input);
    if (!r.ok) {
      toast.error(r.error.message);
      return;
    }
    toast.success(existing ? `Saved ${r.id}` : `Purchase order ${r.id} created`, {
      description: `Stock in ${godownName} goes up when you mark it as received.`,
    });
    if (onDone) onDone();
    else router.push(`/purchases/${r.id}`);
  };

  const nextId = `PO-${data.counters.po + 1}`;

  return (
    <Page>
      <PageHeader
        title={existing ? `Edit ${existing.id}` : "New purchase order"}
        titleClassName={existing ? "font-mono" : undefined}
        badge={
          <>
            {!existing ? (
              <span className="font-mono text-[13px] font-medium text-ink-500">{nextId}</span>
            ) : null}
            <POBadge status="pending" />
          </>
        }
        description={
          prefill
            ? `Prefilled from the low-stock alert for ${prefill.item.name}. Review the quantity and supplier.`
            : "Nothing changes in stock until you mark the order as received."
        }
      />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-6">
          <Card className="grid gap-5 p-5 md:grid-cols-2">
            <Field
              label="Supplier"
              error={headerErr.supplierId}
              hint={
                supplier ? `${supplier.city} · ${supplier.leadTimeDays}-day lead time` : undefined
              }
            >
              {(p) => (
                <Select
                  {...p}
                  value={supplierId}
                  onChange={(e) => {
                    setSupplierId(e.target.value);
                    setHeaderErr((x) => ({ ...x, supplierId: "" }));
                    if (!expectedTouched) setExpected(leadDate(e.target.value));
                  }}
                >
                  <option value="">Choose a supplier…</option>
                  {Object.values(data.suppliers).map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label="Receive into" hint="Stock is added to this godown on receipt">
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
            <Field label="Order date">
              {(p) => (
                <Input
                  {...p}
                  type="date"
                  value={orderDate}
                  onChange={(e) => setOrderDate(e.target.value)}
                />
              )}
            </Field>
            <Field
              label="Expected delivery"
              hint={expectedTouched ? undefined : "Today + supplier lead time"}
            >
              {(p) => (
                <Input
                  {...p}
                  type="date"
                  value={expected}
                  onChange={(e) => {
                    setExpected(e.target.value);
                    setExpectedTouched(true);
                  }}
                />
              )}
            </Field>
          </Card>

          <Card className="overflow-hidden">
            <CardHeader
              title="Items"
              action={
                <span className="text-small text-ink-500">
                  {lines.length} line{lines.length === 1 ? "" : "s"}
                </span>
              }
            />
            {lines.length === 0 ? (
              <p
                className={`px-5 pt-5 text-small ${headerErr.lines ? "text-danger" : "text-ink-500"}`}
              >
                {headerErr.lines ?? "No items yet. Add the first item below."}
              </p>
            ) : null}
            <LineItemsEditor
              data={data}
              mode="purchase"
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
            />
          </Card>

          <Card className="p-5">
            <Field label="Note for supplier" optional>
              {(p) => (
                <Textarea
                  {...p}
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="e.g. Deliver to gate 2, call before arrival"
                />
              )}
            </Field>
          </Card>
        </div>

        <aside className="flex flex-col gap-4 rounded-lg border border-ink-200 bg-white p-5 shadow-xs lg:sticky lg:top-[84px]">
          <h2 className="text-h2">Summary</h2>
          <TotalsList units={t.units} subtotal={t.subtotal} gst={t.gst} total={t.total} />
          <div className="flex gap-2 rounded-md border border-brand-100 bg-brand-50 px-3 py-2.5 text-small text-brand-800">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>
              <b className="font-semibold">When it arrives</b>
              <br />
              Marking it received adds {formatNumber(t.units)} units across {lines.length} item
              {lines.length === 1 ? "" : "s"} to {godownName}
              {expected ? `, expected ${formatDate(fromDateInput(expected))}` : ""}.
            </span>
          </div>
          <Button variant="primary" size="lg" onClick={submit}>
            {existing ? "Save changes" : "Create purchase order"}
          </Button>
          <ButtonLink
            href={existing ? `/purchases/${existing.id}` : "/purchases"}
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
  );
}

export function NewPurchaseView() {
  return (
    <Hydrated>
      <PurchaseForm />
    </Hydrated>
  );
}
