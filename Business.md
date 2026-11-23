# Godown — Business Logic

This is the single source of truth for **how Godown behaves**: entities, states, rules and calculations. All of it lives in pure functions under `lib/domain/` (see [Architecture.md](Architecture.md)). The UI never changes stock directly.

---

## 1. Entities

| Entity | Key fields | Notes |
|---|---|---|
| **Item** | `id`, `sku`, `name`, `category`, `unit`, `costPrice`, `sellPrice`, `minLevel`, `preferredSupplierId` | `unit` is `pcs`, `box` or `set` |
| **Godown** | `id`, `code`, `name`, `city` | Seed: `BHW` Bhiwandi (main), `AND` Andheri (city) |
| **StockLevel** | `itemId`, `godownId`, `qty` | Stored as `stock[itemId][godownId] = qty` |
| **StockMovement** | `id`, `itemId`, `godownId`, `type`, `qty` (signed), `balanceAfter`, `refType`, `refId`, `note`, `at` | Append-only; never edited or deleted |
| **Customer** | `id`, `name`, `contact`, `phone`, `city`, `gstin`, `creditDays` | |
| **Supplier** | `id`, `name`, `contact`, `phone`, `city`, `gstin`, `leadTimeDays` | |
| **PurchaseOrder** | `id` (`PO-2041`), `supplierId`, `godownId`, `lines[]`, `status`, `orderDate`, `expectedDate`, `receivedAt?` | Line: `itemId`, `qty`, `unitCost` |
| **SalesOrder** | `id` (`SO-1087`), `customerId`, `godownId`, `lines[]`, `status`, `orderDate`, `invoicedAt?`, `dueDate?`, `paidAt?` | Line: `itemId`, `qty`, `unitPrice` |
| **Transfer** | `id` (`TR-0312`), `itemId`, `fromGodownId`, `toGodownId`, `qty`, `at`, `note` | Completed immediately |
| **Activity** | `id`, `kind`, `message`, `refType`, `refId`, `at` | Feed for Dashboard; derived from events |

### Movement types

| Type | Sign | Created by |
|---|---|---|
| `PURCHASE_IN` | + | Receiving a PO |
| `SALE_OUT` | − | Invoicing an SO |
| `SALE_REVERSAL` | + | Cancelling an invoiced SO |
| `TRANSFER_OUT` | − | Transfer, source godown |
| `TRANSFER_IN` | + | Transfer, destination godown |
| `ADJUSTMENT` | ± | Manual stock correction with reason |
| `OPENING` | + | Seed data only |

## 2. Golden rule

> **Stock only changes through `applyMovement()`.**
> It checks the result is not negative, updates `stock[item][godown]`, appends a `StockMovement` with `balanceAfter`, and returns either the new state or an error. Every workflow below is built from it.

Because each workflow is applied as a whole, a document with several lines either succeeds for **all** lines or changes **nothing**.

## 3. Purchase order lifecycle

```
            receive()                 
 Pending ─────────────▶ Received  (final)
    │
    │ cancel()
    ▼
 Cancelled (final)
```

| Action | Allowed from | Effect |
|---|---|---|
| `createPurchase` | — | Status `Pending`. No stock effect. Needs a supplier, godown and ≥1 line with qty ≥ 1 and cost ≥ 0. |
| `receivePurchase` | `Pending` | For each line: `PURCHASE_IN` +qty in the PO's godown. Sets `receivedAt`. Activity: "Received PO-2041 from Prestige Supplies · 4 items". |
| `cancelPurchase` | `Pending` | Status `Cancelled`. No stock effect. |
| Edit | `Pending` | Lines, supplier, godown, dates can change. Received/Cancelled are read-only. |

**On order** for an item = sum of `qty` on lines of `Pending` POs for that item.

## 4. Sales order lifecycle

```
          invoice()           markPaid()
 Draft ─────────────▶ Invoiced ───────────▶ Paid (final)
   │                    │
   │ cancel()           │ cancel()  (returns stock)
   ▼                    ▼
 Cancelled (final) ◀────┘
```

| Action | Allowed from | Effect |
|---|---|---|
| `createSale` | — | Status `Draft` by default, or straight to `Invoiced` via "Create invoice". |
| `invoiceSale` | `Draft` | Validates stock for every line (rule S1). For each line: `SALE_OUT` −qty. Sets `invoicedAt` and `dueDate = invoicedAt + customer.creditDays`. |
| `markPaid` | `Invoiced` | Sets `paidAt`. No stock effect. |
| `cancelSale` | `Draft` | Status `Cancelled`. No stock effect. |
| `cancelSale` | `Invoiced` | For each line: `SALE_REVERSAL` +qty. Status `Cancelled`. |
| `cancelSale` | `Paid` | **Not allowed** (would need a credit note — out of scope). |
| Edit | `Draft` | Everything editable. Invoiced/Paid/Cancelled are read-only. |

**Overdue** is a display state, not a stored one: `status = Invoiced` and `today > dueDate`.

## 5. Transfers and adjustments

**Transfer** — `TRANSFER_OUT` −qty from source, then `TRANSFER_IN` +qty to destination, applied together. Rules: source ≠ destination; qty ≥ 1; qty ≤ available in source.

**Adjustment** — one `ADJUSTMENT` movement of ±qty with a required reason: `Damaged`, `Count correction`, `Lost`, `Found`, `Other`. Result must not be negative.

## 6. Validation rules

| ID | Rule | Message shown |
|---|---|---|
| S1 | Invoice line qty ≤ available qty of that item in the SO's godown. If an item appears on two lines, their sum is checked. | "Only 6 left in Bhiwandi. Reduce the quantity or transfer stock." |
| S2 | No movement may make stock negative. | "This would take stock below zero." |
| S3 | Every document needs ≥1 line; qty is a whole number ≥ 1. | "Add at least one item." / "Quantity must be at least 1." |
| S4 | Prices and costs are ≥ 0, max 2 decimals. | "Enter a valid amount." |
| S5 | Same item cannot appear twice on one PO or SO (lines are merged). | Lines auto-merge with a toast. |
| S6 | Status actions only from the allowed states above. | Buttons for disallowed actions are not shown. |
| S7 | Transfer source and destination must differ. | "Choose a different destination godown." |

## 7. Calculations

| Value | Formula |
|---|---|
| Total qty of an item | Σ `stock[item][g]` over all godowns |
| **Stock status** | `qty = 0` → **Out of stock**; `0 < qty ≤ minLevel` → **Low stock**; otherwise **In stock** |
| Stock value | Σ (total qty × `costPrice`) over all items |
| Line total | `qty × unitPrice` (or `unitCost`) |
| Subtotal | Σ line totals |
| GST | `round2(subtotal × 0.18)` |
| Grand total | `subtotal + GST` |
| Sales MTD | Σ grand total of SOs with `invoicedAt` in current month and status `Invoiced` or `Paid` |
| Pending POs | Count of POs with status `Pending`; value = Σ their grand totals |
| Suggested reorder qty | `max(minLevel × 2 − totalQty − onOrder, minLevel)` rounded up to whole units |
| Shortfall (for sorting alerts) | `minLevel − totalQty`; alerts sorted by status (Out first), then shortfall descending |
| Gross margin (report) | Σ `(unitPrice − item.costPrice) × qty` on invoiced/paid lines |

All money is stored as numbers in rupees with 2 decimals and formatted with `Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })`.

## 8. Activity feed

Each successful action writes one Activity entry. Examples:

| Event | Message |
|---|---|
| PO received | Received **PO-2041** from Prestige Supplies · 4 items into Bhiwandi |
| SO invoiced | Invoiced **SO-1087** to Sharma Home Store · ₹48,380 |
| SO paid | **SO-1079** marked paid · ₹21,240 |
| SO cancelled | Cancelled **SO-1084** · stock returned |
| Transfer | Moved 20 × Steel Tiffin 3-tier from Bhiwandi to Andheri |
| Adjustment | Adjusted Glass Jar 1L in Andheri by −3 · Damaged |
| Item goes low | **Non-stick Tawa 28cm** is low on stock (4 left, min 10) |

The "goes low" entry is written when a movement moves an item from In stock to Low or Out — not on every movement while already low.

## 9. Sample data

- **Reference date:** 23 Nov 2026 (used as "today" for reports and overdue).
- **Items:** 24 across Cookware, Storage, Appliances, Tableware, Cleaning.
- **Godowns:** 2. **Suppliers:** 5. **Customers:** 10.
- **History:** ~60 days of POs, SOs, transfers and adjustments, generated so that movements replay exactly to current stock.
- **Deliberate states for review:** 3 items Low, 1 Out of stock, 3 Pending POs (one of which resolves a low item), 2 Draft SOs, 2 Overdue invoices.
- **Reset:** "Reset sample data" restores the seed exactly.
