"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Hydrated, NotFoundState, Page, PageHeader } from "@/components/layout/page";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/field";
import type { ItemInput } from "@/lib/domain/items";
import { CATEGORIES, type Category, type Unit } from "@/lib/domain/types";
import { useInventory } from "@/lib/store/inventory-store";

const UNITS: Unit[] = ["pcs", "box", "set"];

function ItemFormContent({ id }: { id?: string }) {
  const router = useRouter();
  const data = useInventory();
  const createItem = useInventory((s) => s.createItem);
  const updateItem = useInventory((s) => s.updateItem);
  const existing = id ? data.items[id] : undefined;
  const suppliers = Object.values(data.suppliers);

  const [form, setForm] = useState({
    sku: existing?.sku ?? "",
    name: existing?.name ?? "",
    category: (existing?.category ?? "Cookware") as Category,
    unit: (existing?.unit ?? "pcs") as Unit,
    costPrice: existing ? String(existing.costPrice) : "",
    sellPrice: existing ? String(existing.sellPrice) : "",
    minLevel: existing ? String(existing.minLevel) : "",
    preferredSupplierId: existing?.preferredSupplierId ?? suppliers[0]?.id ?? "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  if (id && !existing) {
    return (
      <NotFoundState
        title="Item not found"
        description="This item doesn't exist in this browser's data."
        action={<ButtonLink href="/stock">Back to stock</ButtonLink>}
      />
    );
  }

  const upd = (k: keyof typeof form) => (e: { target: { value: string } }) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    if (errors[k]) setErrors((x) => ({ ...x, [k]: "" }));
  };

  const cost = Number(form.costPrice);
  const sell = Number(form.sellPrice);
  const margin = sell > 0 && form.costPrice !== "" ? ((sell - cost) / sell) * 100 : null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!form.sku.trim()) errs.sku = "Enter a SKU.";
    if (!form.name.trim()) errs.name = "Enter a name.";
    if (form.costPrice === "" || !(cost >= 0)) errs.costPrice = "Enter a valid amount.";
    if (form.sellPrice === "" || !(sell >= 0)) errs.sellPrice = "Enter a valid amount.";
    if (form.minLevel === "" || !Number.isInteger(Number(form.minLevel)) || Number(form.minLevel) < 0)
      errs.minLevel = "Reorder point must be a whole number.";
    setErrors(errs);
    if (Object.values(errs).some(Boolean)) return;

    const input: ItemInput = {
      sku: form.sku,
      name: form.name,
      category: form.category,
      unit: form.unit,
      costPrice: cost,
      sellPrice: sell,
      minLevel: Number(form.minLevel),
      preferredSupplierId: form.preferredSupplierId,
    };
    const r = existing ? updateItem(existing.id, input) : createItem(input);
    if (!r.ok) {
      setErrors({ [r.error.field ?? "sku"]: r.error.message });
      return;
    }
    toast.success(existing ? `Saved ${input.name}` : `Added ${input.name}`, {
      description: existing ? undefined : "Stock starts at 0. Receive a purchase order or adjust stock to add units.",
    });
    router.push(`/stock/${r.id}`);
  };

  return (
    <Page className="max-w-[860px]">
      <PageHeader
        title={existing ? `Edit ${existing.name}` : "Add item"}
        description={existing ? "Changes apply to new orders. Existing documents keep their prices." : "New items start with zero stock in every godown."}
      />
      <Card className="p-5 md:p-6">
        <form onSubmit={submit} className="grid gap-5 md:grid-cols-2" noValidate>
          <Field label="SKU" error={errors.sku} hint="Unique code, e.g. GD-CW-020">
            {(p) => <Input {...p} value={form.sku} onChange={upd("sku")} className="font-mono uppercase" autoFocus={!existing} />}
          </Field>
          <Field label="Name" error={errors.name}>
            {(p) => <Input {...p} value={form.name} onChange={upd("name")} placeholder="e.g. Steel Kadai 3L" />}
          </Field>
          <Field label="Category">
            {(p) => (
              <Select {...p} value={form.category} onChange={upd("category")}>
                {CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Unit">
            {(p) => (
              <Select {...p} value={form.unit} onChange={upd("unit")}>
                {UNITS.map((u) => (
                  <option key={u}>{u}</option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Cost price (₹)" error={errors.costPrice}>
            {(p) => <Input {...p} inputMode="decimal" className="text-right tabular-nums" value={form.costPrice} onChange={upd("costPrice")} placeholder="0.00" />}
          </Field>
          <Field
            label="Selling price (₹)"
            error={errors.sellPrice}
            hint={margin !== null ? `Margin ${margin.toFixed(1)}%` : "Default price on sales orders"}
          >
            {(p) => <Input {...p} inputMode="decimal" className="text-right tabular-nums" value={form.sellPrice} onChange={upd("sellPrice")} placeholder="0.00" />}
          </Field>
          <Field
            label="Reorder point"
            error={errors.minLevel}
            hint="Across all godowns. At or below this the item shows as Low stock. Rule of thumb: units sold a day × supplier lead time + a small buffer."
          >
            {(p) => <Input {...p} inputMode="numeric" className="text-right tabular-nums" value={form.minLevel} onChange={upd("minLevel")} placeholder="0" />}
          </Field>
          <Field label="Preferred supplier" hint="Used by Reorder">
            {(p) => (
              <Select {...p} value={form.preferredSupplierId} onChange={upd("preferredSupplierId")}>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <div className="flex flex-col-reverse gap-2 border-t border-ink-100 pt-5 sm:flex-row sm:justify-end md:col-span-2">
            <ButtonLink href={existing ? `/stock/${existing.id}` : "/stock"}>Cancel</ButtonLink>
            <Button type="submit" variant="primary">
              {existing ? "Save changes" : "Add item"}
            </Button>
          </div>
        </form>
      </Card>
    </Page>
  );
}

export function ItemFormView({ id }: { id?: string }) {
  return (
    <Hydrated>
      <ItemFormContent id={id} />
    </Hydrated>
  );
}
