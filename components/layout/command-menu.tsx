"use client";

import { Command } from "cmdk";
import * as RD from "@radix-ui/react-dialog";
import { useRouter } from "next/navigation";
import {
  ArrowLeftRight,
  BarChart3,
  LayoutDashboard,
  Package,
  PenLine,
  ReceiptText,
  Search,
  ShoppingCart,
  Truck,
  Users,
  Warehouse,
  type LucideIcon,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { grandTotal } from "@/lib/domain/money";
import { totalQty } from "@/lib/domain/stock";
import { formatINR0 } from "@/lib/format";
import { useInventory } from "@/lib/store/inventory-store";
import { useUI } from "@/lib/store/ui-store";

function Item({
  value,
  onSelect,
  icon: Icon,
  children,
  hint,
}: {
  value: string;
  onSelect: () => void;
  icon: LucideIcon;
  children: ReactNode;
  hint?: ReactNode;
}) {
  return (
    <Command.Item
      value={value}
      onSelect={onSelect}
      className="flex h-10 cursor-pointer items-center gap-3 rounded-md px-3 text-[14px] text-ink-700 data-[selected=true]:bg-ink-100 data-[selected=true]:text-ink-950"
    >
      <Icon className="size-4 shrink-0 text-ink-500" strokeWidth={1.75} aria-hidden />
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {hint ? <span className="shrink-0 text-[12px] text-ink-500">{hint}</span> : null}
    </Command.Item>
  );
}

const group =
  "[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:pb-1.5 [&_[cmdk-group-heading]]:text-[12px] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:tracking-[0.04em] [&_[cmdk-group-heading]]:text-ink-500 [&_[cmdk-group-heading]]:uppercase";

/** ⌘K / Ctrl K — find items, orders, customers and suppliers; run quick actions (FR-03). */
export function CommandMenu() {
  const open = useUI((s) => s.palette);
  const setOpen = useUI((s) => s.setPalette);
  const openTransfer = useUI((s) => s.openTransfer);
  const openAdjust = useUI((s) => s.openAdjust);
  const router = useRouter();
  const data = useInventory();
  const [q, setQ] = useState("");

  const go = (href: string) => {
    setOpen(false);
    setQ("");
    router.push(href);
  };

  const showRecords = q.trim().length > 0;
  const sales = Object.values(data.sales).sort((a, b) => b.id.localeCompare(a.id));
  const pos = Object.values(data.purchases).sort((a, b) => b.id.localeCompare(a.id));

  return (
    <RD.Root
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) setQ("");
      }}
    >
      <RD.Portal>
        <RD.Overlay className="fixed inset-0 z-50 bg-ink-950/40 data-[state=open]:animate-fade-in" />
        <RD.Content className="fixed top-[12vh] left-1/2 z-50 w-[calc(100%-24px)] max-w-[600px] -translate-x-1/2 overflow-hidden rounded-lg border border-ink-200 bg-white shadow-lg outline-none data-[state=open]:animate-fade-in">
          <RD.Title className="sr-only">Search and quick actions</RD.Title>
          <RD.Description className="sr-only">Search items, orders, customers and suppliers, or run an action.</RD.Description>
          <Command label="Search and quick actions" loop>
            <div className="flex items-center gap-2 border-b border-ink-200 px-4">
              <Search className="size-4 text-ink-500" aria-hidden />
              <Command.Input
                value={q}
                onValueChange={setQ}
                autoFocus
                placeholder="Search items, SKUs, SO/PO numbers, customers…"
                className="h-12 flex-1 border-0 bg-transparent text-[15px] text-ink-950 outline-none placeholder:text-ink-400"
              />
            </div>
            <Command.List className="max-h-[min(60vh,440px)] overflow-y-auto p-2">
              <Command.Empty className="px-3 py-8 text-center text-small text-ink-500">
                No matches for &ldquo;{q}&rdquo;. Try an item name, SKU or order number.
              </Command.Empty>

              {!showRecords ? (
                <>
                  <Command.Group heading="Quick actions" className={group}>
                    <Item value="new sales order invoice" icon={ReceiptText} onSelect={() => go("/sales/new")} hint="N">
                      New sales order
                    </Item>
                    <Item value="new purchase order po" icon={ShoppingCart} onSelect={() => go("/purchases/new")}>
                      New purchase order
                    </Item>
                    <Item
                      value="new transfer move stock"
                      icon={ArrowLeftRight}
                      onSelect={() => {
                        setOpen(false);
                        openTransfer();
                      }}
                    >
                      Transfer stock between godowns
                    </Item>
                    <Item
                      value="adjust stock correction damaged"
                      icon={PenLine}
                      onSelect={() => {
                        setOpen(false);
                        openAdjust();
                      }}
                    >
                      Adjust stock
                    </Item>
                  </Command.Group>
                  <Command.Group heading="Go to" className={group}>
                    <Item value="dashboard home" icon={LayoutDashboard} onSelect={() => go("/dashboard")}>Dashboard</Item>
                    <Item value="sales orders invoices" icon={ReceiptText} onSelect={() => go("/sales")}>Sales</Item>
                    <Item value="purchases purchase orders" icon={ShoppingCart} onSelect={() => go("/purchases")}>Purchases</Item>
                    <Item value="stock items" icon={Package} onSelect={() => go("/stock")}>Stock</Item>
                    <Item value="low out of stock reorder point items" icon={Package} onSelect={() => go("/stock?status=attention")}>Low and out-of-stock items</Item>
                    <Item value="overstock overstocked items" icon={Package} onSelect={() => go("/stock?health=overstock")}>Overstocked items</Item>
                    <Item value="reports" icon={BarChart3} onSelect={() => go("/reports")}>Reports</Item>
                    <Item value="godowns warehouses" icon={Warehouse} onSelect={() => go("/godowns")}>Godowns</Item>
                    <Item value="transfers" icon={ArrowLeftRight} onSelect={() => go("/transfers")}>Transfers</Item>
                    <Item value="customers" icon={Users} onSelect={() => go("/customers")}>Customers</Item>
                    <Item value="suppliers" icon={Truck} onSelect={() => go("/suppliers")}>Suppliers</Item>
                  </Command.Group>
                </>
              ) : (
                <>
                  <Command.Group heading="Items" className={group}>
                    {Object.values(data.items).map((i) => (
                      <Item key={i.id} value={`${i.name} ${i.sku} ${i.category}`} icon={Package} onSelect={() => go(`/stock/${i.id}`)} hint={`${totalQty(data, i.id)} ${i.unit}`}>
                        {i.name} <span className="font-mono text-[12px] text-ink-500">{i.sku}</span>
                      </Item>
                    ))}
                  </Command.Group>
                  <Command.Group heading="Sales orders" className={group}>
                    {sales.map((so) => (
                      <Item key={so.id} value={`${so.id} ${data.customers[so.customerId]?.name ?? ""}`} icon={ReceiptText} onSelect={() => go(`/sales/${so.id}`)} hint={formatINR0(grandTotal(so.lines))}>
                        <span className="font-mono">{so.id}</span> · {data.customers[so.customerId]?.name}
                      </Item>
                    ))}
                  </Command.Group>
                  <Command.Group heading="Purchase orders" className={group}>
                    {pos.map((po) => (
                      <Item key={po.id} value={`${po.id} ${data.suppliers[po.supplierId]?.name ?? ""}`} icon={ShoppingCart} onSelect={() => go(`/purchases/${po.id}`)} hint={formatINR0(grandTotal(po.lines))}>
                        <span className="font-mono">{po.id}</span> · {data.suppliers[po.supplierId]?.name}
                      </Item>
                    ))}
                  </Command.Group>
                  <Command.Group heading="Customers" className={group}>
                    {Object.values(data.customers).map((c) => (
                      <Item key={c.id} value={`${c.name} ${c.city} customer`} icon={Users} onSelect={() => go(`/customers/${c.id}`)} hint={c.city}>
                        {c.name}
                      </Item>
                    ))}
                  </Command.Group>
                  <Command.Group heading="Suppliers" className={group}>
                    {Object.values(data.suppliers).map((sp) => (
                      <Item key={sp.id} value={`${sp.name} ${sp.city} supplier`} icon={Truck} onSelect={() => go(`/suppliers/${sp.id}`)} hint={sp.city}>
                        {sp.name}
                      </Item>
                    ))}
                  </Command.Group>
                </>
              )}
            </Command.List>
            <div className="flex items-center gap-4 border-t border-ink-200 px-4 py-2 text-[12px] text-ink-500">
              <span>↑↓ to navigate</span>
              <span>↵ to open</span>
              <span>Esc to close</span>
            </div>
          </Command>
        </RD.Content>
      </RD.Portal>
    </RD.Root>
  );
}
