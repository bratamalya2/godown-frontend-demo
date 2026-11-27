"use client";

import { ArrowLeftRight, ArrowRight, PenLine, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogIcon, EffectBox } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Kbd } from "@/components/ui/misc";
import { qtyIn, statusFor, totalQty } from "@/lib/domain/stock";
import { ADJUSTMENT_REASONS, type AdjustmentReason, type ID } from "@/lib/domain/types";
import { formatNumber } from "@/lib/format";
import { useInventory } from "@/lib/store/inventory-store";
import { useUI } from "@/lib/store/ui-store";
import { cn } from "@/lib/utils";

function useItemOptions() {
  const items = useInventory((s) => s.items);
  return useMemo(() => Object.values(items).sort((a, b) => a.name.localeCompare(b.name)), [items]);
}

/* ------------------------------------------------------------------ */
/* Transfer                                                            */
/* ------------------------------------------------------------------ */

export function TransferDialog() {
  const prefill = useUI((s) => s.transfer);
  const close = useUI((s) => s.close);
  const data = useInventory();
  const transferStock = useInventory((s) => s.transferStock);
  const items = useItemOptions();
  const godowns = Object.values(data.godowns);

  const [itemId, setItemId] = useState<ID>("");
  const [from, setFrom] = useState<ID>("bhw");
  const [to, setTo] = useState<ID>("and");
  const [qty, setQty] = useState("");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!prefill) return;
    const f = prefill.fromGodownId ?? (data.godownScope !== "all" ? data.godownScope : "bhw");
    setItemId(prefill.itemId ?? "");
    setFrom(f);
    setTo(godowns.find((g) => g.id !== f)?.id ?? "");
    setQty(prefill.qty ? String(prefill.qty) : "");
    setNote("");
    setErrors({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefill]);

  const item = itemId ? data.items[itemId] : undefined;
  const available = item ? qtyIn(data, item.id, from) : 0;
  const n = Number(qty);
  const valid = item && from !== to && Number.isInteger(n) && n >= 1 && n <= available;
  const fromName = data.godowns[from]?.name ?? "";
  const toName = data.godowns[to]?.name ?? "";

  const submit = () => {
    const errs: Record<string, string> = {};
    if (!item) errs.itemId = "Choose an item.";
    if (from === to) errs.toGodownId = "Choose a different destination godown.";
    if (!Number.isInteger(n) || n < 1) errs.qty = "Quantity must be at least 1.";
    else if (n > available) errs.qty = available ? `Only ${available} available in ${fromName}.` : `No stock in ${fromName}.`;
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSubmitting(true);
    const r = transferStock({ itemId, fromGodownId: from, toGodownId: to, qty: n, note });
    setSubmitting(false);
    if (!r.ok) {
      setErrors({ [r.error.field ?? "qty"]: r.error.message });
      return;
    }
    close("transfer");
    toast.success(`Moved ${n} × ${item!.name} to ${toName}`, {
      description: `${r.id} recorded in both godowns' history.`,
      action: { label: "View item", onClick: () => (window.location.href = `/stock/${itemId}`) },
    });
  };

  return (
    <Dialog
      open={!!prefill}
      onOpenChange={(o) => !o && close("transfer")}
      size="form"
      icon={<DialogIcon><ArrowLeftRight /></DialogIcon>}
      title="Transfer stock"
      description="Moves stock from one godown to another. Both sides are recorded."
      footer={
        <>
          <Button onClick={() => close("transfer")}>Cancel</Button>
          <Button variant="primary" onClick={submit} loading={submitting} disabled={!valid}>
            Transfer {valid ? `${n} ${item!.unit}` : ""}
          </Button>
        </>
      }
    >
      <form
        className="flex flex-col gap-4 py-1"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <Field label="Item" error={errors.itemId}>
          {(p) => (
            <Select {...p} value={itemId} onChange={(e) => setItemId(e.target.value)}>
              <option value="">Choose an item…</option>
              {items.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name} · {i.sku}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
          <Field label="From">
            {(p) => (
              <Select
                {...p}
                value={from}
                onChange={(e) => {
                  setFrom(e.target.value);
                  if (e.target.value === to) setTo(godowns.find((g) => g.id !== e.target.value)?.id ?? "");
                }}
              >
                {godowns.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <ArrowRight className="mb-2.5 size-4 text-ink-400" aria-hidden />
          <Field label="To" error={errors.toGodownId}>
            {(p) => (
              <Select {...p} value={to} onChange={(e) => setTo(e.target.value)}>
                {godowns.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>
        <Field
          label="Quantity"
          error={errors.qty}
          hint={item ? `${formatNumber(available)} ${item.unit} available in ${fromName}` : undefined}
        >
          {(p) => (
            <Input
              {...p}
              inputMode="numeric"
              className="text-right tabular-nums"
              value={qty}
              onChange={(e) => setQty(e.target.value.replace(/[^\d]/g, ""))}
              placeholder="0"
            />
          )}
        </Field>
        <Field label="Note" optional>
          {(p) => <Input {...p} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Weekend demand at city counter" />}
        </Field>
        {item && valid ? (
          <EffectBox>
            <span>
              {fromName}: {available} → <b>{available - n}</b> · {toName}: {qtyIn(data, item.id, to)} →{" "}
              <b>{qtyIn(data, item.id, to) + n}</b>. Total stays {formatNumber(totalQty(data, item.id))}.
            </span>
          </EffectBox>
        ) : null}
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ */
/* Adjust                                                              */
/* ------------------------------------------------------------------ */

export function AdjustDialog() {
  const prefill = useUI((s) => s.adjust);
  const close = useUI((s) => s.close);
  const data = useInventory();
  const adjustStock = useInventory((s) => s.adjustStock);
  const items = useItemOptions();
  const godowns = Object.values(data.godowns);

  const [itemId, setItemId] = useState<ID>("");
  const [godownId, setGodownId] = useState<ID>("bhw");
  const [dir, setDir] = useState<"-" | "+">("-");
  const [qty, setQty] = useState("");
  const [reason, setReason] = useState<AdjustmentReason | "">("");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!prefill) return;
    setItemId(prefill.itemId ?? "");
    setGodownId(prefill.godownId ?? (data.godownScope !== "all" ? data.godownScope : "bhw"));
    setDir("-");
    setQty("");
    setReason("");
    setNote("");
    setErrors({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefill]);

  const item = itemId ? data.items[itemId] : undefined;
  const current = item ? qtyIn(data, item.id, godownId) : 0;
  const n = Number(qty);
  const signed = dir === "-" ? -n : n;
  const result = current + (Number.isInteger(n) ? signed : 0);
  const godownName = data.godowns[godownId]?.name ?? "";
  const newTotal = item ? totalQty(data, item.id) + signed : 0;
  const newStatus = item ? statusFor(newTotal, item.minLevel) : "in";

  const submit = () => {
    const errs: Record<string, string> = {};
    if (!item) errs.itemId = "Choose an item.";
    if (!Number.isInteger(n) || n < 1) errs.qty = "Quantity must be at least 1.";
    else if (result < 0) errs.qty = "This would take stock below zero.";
    if (!reason) errs.reason = "Choose a reason.";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const r = adjustStock({ itemId, godownId, qty: signed, reason, note });
    if (!r.ok) {
      setErrors({ [r.error.field ?? "qty"]: r.error.message });
      return;
    }
    close("adjust");
    toast.success(`Adjusted ${item!.name} by ${dir === "-" ? "−" : "+"}${n}`, {
      description: `${godownName} now has ${result} ${item!.unit}. Reason: ${reason}.`,
    });
  };

  return (
    <Dialog
      open={!!prefill}
      onOpenChange={(o) => !o && close("adjust")}
      size="form"
      icon={<DialogIcon tone="warning"><PenLine /></DialogIcon>}
      title="Adjust stock"
      description="Correct stock after damage, loss or a physical count. A reason is required."
      footer={
        <>
          <Button onClick={() => close("adjust")}>Cancel</Button>
          <Button variant="primary" onClick={submit}>
            Save adjustment
          </Button>
        </>
      }
    >
      <form
        className="flex flex-col gap-4 py-1"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <Field label="Item" error={errors.itemId}>
          {(p) => (
            <Select {...p} value={itemId} onChange={(e) => setItemId(e.target.value)}>
              <option value="">Choose an item…</option>
              {items.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name} · {i.sku}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Godown" hint={item ? `${current} ${item.unit} now` : undefined}>
            {(p) => (
              <Select {...p} value={godownId} onChange={(e) => setGodownId(e.target.value)}>
                {godowns.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Change" error={errors.qty}>
            {(p) => (
              <div className="flex gap-2">
                <div role="group" aria-label="Direction" className="inline-flex shrink-0 rounded-md border border-ink-200 p-0.5">
                  {(["-", "+"] as const).map((d) => (
                    <button
                      key={d}
                      type="button"
                      aria-pressed={dir === d}
                      aria-label={d === "-" ? "Remove stock" : "Add stock"}
                      onClick={() => setDir(d)}
                      className={cn(
                        "h-[30px] w-9 rounded-[6px] text-[16px] font-medium",
                        dir === d ? (d === "-" ? "bg-danger-bg text-danger" : "bg-success-bg text-success") : "text-ink-500",
                      )}
                    >
                      {d === "-" ? "−" : "+"}
                    </button>
                  ))}
                </div>
                <Input
                  {...p}
                  inputMode="numeric"
                  className="text-right tabular-nums"
                  value={qty}
                  onChange={(e) => setQty(e.target.value.replace(/[^\d]/g, ""))}
                  placeholder="0"
                />
              </div>
            )}
          </Field>
        </div>
        <Field label="Reason" error={errors.reason}>
          {(p) => (
            <Select {...p} value={reason} onChange={(e) => setReason(e.target.value as AdjustmentReason)}>
              <option value="">Choose a reason…</option>
              {ADJUSTMENT_REASONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Note" optional>
          {(p) => <Textarea {...p} rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What happened?" />}
        </Field>
        {item && n > 0 ? (
          <EffectBox tone={result < 0 ? "danger" : newStatus !== "in" ? "warning" : "brand"}>
            <span>
              {result < 0 ? (
                "This would take stock below zero."
              ) : (
                <>
                  {godownName}: {current} → <b>{result}</b> {item.unit}. Total {formatNumber(newTotal)}
                  {newStatus === "out" ? " · will be out of stock" : newStatus === "low" ? ` · at or below the reorder point (${item.minLevel})` : ""}.
                </>
              )}
            </span>
          </EffectBox>
        ) : null}
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ */
/* Reset & shortcuts                                                   */
/* ------------------------------------------------------------------ */

export function ResetDialog() {
  const open = useUI((s) => s.reset);
  const setOpen = useUI((s) => s.setReset);
  const reset = useInventory((s) => s.reset);
  return (
    <Dialog
      open={open}
      onOpenChange={setOpen}
      icon={<DialogIcon tone="danger"><RotateCcw /></DialogIcon>}
      title="Reset sample data?"
      description="All changes made in this browser are discarded and the demo starts again from 23 Nov 2026."
      footer={
        <>
          <Button onClick={() => setOpen(false)}>Cancel</Button>
          <Button
            variant="danger"
            onClick={() => {
              reset();
              setOpen(false);
              toast.success("Sample data restored", { description: "Everything is back to how it started." });
            }}
          >
            Reset sample data
          </Button>
        </>
      }
    />
  );
}

const SHORTCUTS: [string, string][] = [
  ["⌘ K / Ctrl K", "Search and quick actions"],
  ["N", "Open the New menu"],
  ["/", "Focus the list search"],
  ["Esc", "Close dialogs and menus"],
  ["?", "Show this list"],
];

export function ShortcutsDialog() {
  const open = useUI((s) => s.shortcuts);
  const setOpen = useUI((s) => s.setShortcuts);
  return (
    <Dialog open={open} onOpenChange={setOpen} title="Keyboard shortcuts">
      <ul className="flex flex-col divide-y divide-ink-100 pb-3">
        {SHORTCUTS.map(([k, d]) => (
          <li key={k} className="flex items-center justify-between py-2.5 text-[14px]">
            <span className="text-ink-700">{d}</span>
            <Kbd>{k}</Kbd>
          </li>
        ))}
      </ul>
      <p className="pb-4 text-small text-ink-500">
        Tip: every list keeps its filters in the link, so you can share{" "}
        <Link href="/stock?status=low" className="text-brand-700 hover:text-brand-800" onClick={() => setOpen(false)}>
          /stock?status=low
        </Link>
        .
      </p>
    </Dialog>
  );
}
