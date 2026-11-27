# Godown — Business Logic

This is the single source of truth for **how Godown behaves**: entities, states, rules and calculations. All of it lives in pure functions under `lib/domain/` (see [Architecture.md](Architecture.md)). The UI never changes stock directly.

---

## 1. Entities

| Entity | Key fields | Notes |
|---|---|---|
| **Item** | `id`, `sku`, `name`, `category`, `unit`, `costPrice`, `sellPrice`, `minLevel`, `safetyStock`, `preferredSupplierId` | `unit` is `pcs`, `box` or `set`. `minLevel` **is the reorder point**. The UI calls it "reorder point" and offers a suggested value (§7.3). |
| **Godown** | `id`, `code`, `name`, `city`, `capacityUnits`, `inCharge` | Seed: `BHW` Bhiwandi (main, 1,400 units), `AND` Andheri (city, 500 units) |
| **StockLevel** | `itemId`, `godownId`, `qty` | Stored as `stock[itemId][godownId] = qty` |
| **StockMovement** | `id`, `itemId`, `godownId`, `type`, `qty` (signed), `balanceAfter`, `refType`, `refId`, `note`, `at` | Append-only; never edited or deleted |
| **Customer** | `id`, `name`, `contact`, `phone`, `city`, `gstin`, `creditDays` | |
| **Supplier** | `id`, `name`, `contact`, `phone`, `city`, `gstin`, `leadTimeDays` | `leadTimeDays` is the **promised** lead time. Actual lead time is measured from received POs (§7.5). |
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
| `receivePurchase` | `Pending` | For each line: `PURCHASE_IN` +qty in the PO's godown. Sets `receivedAt`. Activity: "Received PO-2041 from Shree Metal Works · 4 items". |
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

All calculations are pure selectors (`lib/domain/selectors.ts` and `lib/domain/analytics.ts`). None are stored; they are recomputed from items, stock, movements and documents.

### 7.1 Stock and documents

| Value | Formula |
|---|---|
| Total qty of an item | Σ `stock[item][g]` over all godowns |
| Stock value | Σ (total qty × `costPrice`) over all items |
| Line total | `qty × unitPrice` (or `unitCost`) |
| Subtotal | Σ line totals |
| GST | `round2(subtotal × 0.18)` |
| Grand total | `subtotal + GST` |
| Sales MTD | Σ grand total of SOs with `invoicedAt` in current month and status `Invoiced` or `Paid` |
| Pending POs | Count of POs with status `Pending`; value = Σ their grand totals |
| Suggested reorder qty | `max(minLevel × 2 − totalQty − onOrder, minLevel)` rounded up to whole units |
| Gross margin (report) | Σ `(unitPrice − item.costPrice) × qty` on invoiced/paid lines |
| Average invoice | Invoiced total ÷ number of invoices in the period |

### 7.2 Selling pace and stock health

| Value | Formula |
|---|---|
| **Daily sales rate** (velocity) | Units sold (`SALE_OUT` − `SALE_REVERSAL`) in the last 28 days ÷ 28 |
| **Days of cover** | `totalQty ÷ dailyRate`. Shown as "~N days". If `dailyRate = 0` → "No recent sales". |
| **Runs out on** | Today + days of cover, shown when cover < 30 days |
| **Covered by a PO** | A pending PO for the item has `expectedDate` ≤ run-out date. Shown as "Covered · PO arrives tomorrow". |
| **At risk** | Cover < supplier `leadTimeDays`, or the covering PO is late |
| **Health status** (one per item, checked in this order) | `qty = 0` → **Out of stock** · `qty ≤ minLevel` → **Low** · cover > 90 days → **Overstock** · otherwise **Healthy** |
| Needs-reordering sort | Out first, then by days of cover ascending |
| Missing sales (out of stock) | `dailyRate × sellPrice`, using the 28 days before it ran out. Shown as "Missing ~₹2,000 of sales a day". |

### 7.3 Reorder point

```
reorderPoint = ceil(dailyRate₅₆ × supplier.leadTimeDays) + safetyStock
```

- `dailyRate₅₆` uses the last **56 days** (8 weeks), so one busy week doesn't swing it.
- `safetyStock` defaults to `ceil(dailyRate₅₆ × 2)` and can be overridden per item.
- Godown shows this as the **suggested** reorder point next to the item's `minLevel`. If they differ by ≥ 20%, item detail shows a hint ("Sales are rising. Godown would suggest raising the reorder point to 12."). The user decides. Godown never changes `minLevel` on its own.

Example (Non-stick Tawa): the item's reorder point was set to **10** (about 1 a day × 8 days lead time + 2 spare). That is the working shown on item detail. With 57 sold in the last 56 days (1.02 a day), the formula gives `ceil(1.02 × 8) + ceil(1.02 × 2)` = 9 + 3 = **12**, so item detail suggests raising it to 12.

### 7.4 Inventory analytics

| Value | Formula |
|---|---|
| **Inventory turnover** | Cost of goods sold over the period, annualised ÷ average stock value at cost. Seed: **3.5× a year**. |
| **Days of inventory** | `365 ÷ turnover` (seed: **104 days**) |
| Turnover by category | Same formula, restricted to the category's items |
| **Stock age** | Each unit's age = days since the `PURCHASE_IN` that brought it, consumed **first-in, first-out**. Value is bucketed into 0–30, 31–60, 61–90 and 90+ days. |
| **ABC class** | Rank items by sales value over the last 90 days. Items making up the first 70% of sales are **A**, the next 20% are **B**, the last 10% are **C**. Recomputed daily. |
| **Overstock value** | Σ stock value of items in Overstock status |
| **Stock-value change** (waterfall) | `opening value + purchases received at cost − cost of goods sold − adjustments at cost = value today`. This must reconcile exactly. |
| Value by category / by godown | Σ (qty × cost) grouped; percentages to 1 decimal |
| **Space used** (per godown) | `units in godown ÷ capacityUnits` |
| In / out per godown | Σ positive / negative movements in the period, including transfers |
| Net transfers | Σ `TRANSFER_IN` − Σ `TRANSFER_OUT` per godown, in units and at cost |

### 7.5 Purchasing and receivables

| Value | Formula |
|---|---|
| **Actual lead time** (per PO) | `receivedAt − orderDate` in days |
| **On time** | `receivedAt ≤ expectedDate` |
| **Supplier on-time rate** | On-time POs ÷ received POs, last 90 days. Target **90%**. Rated **Reliable** ≥ 90%, **Watch** 70–89%, **At risk** < 70%. |
| Supplier average lead | Mean actual lead time vs promised `leadTimeDays` (shown as "+0.3") |
| Late PO | `status = Pending` and `today > expectedDate` (display state, like Overdue) |
| Spend by supplier | Σ grand total of received POs, last 90 days |
| **Receivables by age** | Unpaid invoices grouped: Not yet due · 1–15 · 16–30 · 30+ days past `dueDate` |
| Average days to pay | Mean of `paidAt − invoicedAt` for invoices paid in the period |
| Sales by weekday | Net sales grouped by weekday × week (heatmap) |
| Margin by category | Gross margin ÷ net sales, per category |

All money is stored as numbers in rupees with 2 decimals and formatted with `Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })`. Short forms (₹18.43L) are used only in KPI tiles, chart axes and mobile.

## 8. Activity feed

Each successful action writes one Activity entry. Examples:

| Event | Message |
|---|---|
| PO received | Received **PO-2041** from Shree Metal Works · 4 items into Bhiwandi |
| SO invoiced | Invoiced **SO-1087** to Sharma Home Store · ₹48,380 |
| SO paid | **SO-1079** marked paid · ₹21,240 |
| SO cancelled | Cancelled **SO-1084** · stock returned |
| Transfer | Moved 20 × Steel Tiffin 3-tier from Bhiwandi to Andheri |
| Adjustment | Adjusted Glass Jar 1L in Andheri by −3 · Damaged |
| Item reaches reorder point | **Non-stick Tawa 28cm** reached its reorder point |

The reorder-point entry is written when a movement moves an item from Healthy/Overstock to Low or Out, not on every movement while it is already low.

## 9. Briefing (insights)

The Dashboard opens with up to **3 plain-language alerts**, chosen by these rules in priority order. Each links to the screen that fixes it.

| Priority | Trigger | Example |
|---|---|---|
| 1 | An **A-class** item is out of stock | "A best-seller is out of stock. Mixer Grinder 750W makes 8% of sales and has none left." |
| 2 | A pending PO is late **and** an item on it is Low | "PO-2043 is 2 days late. 48 Glass Jars are waiting on it." |
| 3 | Overdue receivables > 0 | "₹65,490 is overdue from 2 customers." |
| 4 | An item is At risk (cover < lead time, nothing on order) | "Dinner Set runs out in ~20 days; the supplier needs 8." |
| 5 | Overstock value > 10% of stock value | "6 overstocked items hold ₹2,14,800." |
| 6 | A supplier's on-time rate < 70% | "Lakshmi Glassware is on time for 40% of orders." |

Report pages and stock cards may also show **one short note** under a chart that states what it means ("Mondays bring in the most, about ₹33K on average"). Notes are computed from the same selectors, never written by hand.

## 10. Sample data

### 10.1 Setup

- **Reference date:** Monday 23 Nov 2026 (used as "today" for every calculation).
- **Items:** 24 across Cookware, Storage, Appliances, Tableware, Cleaning.
- **Godowns:** Bhiwandi (BHW, main, capacity 1,400 units, in-charge Imran Shaikh) and Andheri (AND, city, capacity 500 units, in-charge Sunil Patil).
- **Customers:** 10, credit 15 or 30 days.
- **History:** about 90 days of POs, SOs, transfers and adjustments, generated so that movements replay exactly to current stock.
- **Reset:** "Reset sample data" restores the seed exactly.

### 10.2 Suppliers

| Supplier | City | Promised lead | Actual (90 days) | On time | POs | Spend (90 days) |
|---|---|---|---|---|---|---|
| Apex Polymers | Daman | 6 days | 5.8 | 100% | 4 | ₹2,21,600 |
| Shree Metal Works | Rajkot | 8 days | 8.3 | 86% | 7 | ₹6,84,200 |
| Kaveri Appliances | Bengaluru | 12 days | 12.6 | 75% | 4 | ₹3,92,400 |
| Orbit Cleaning Co. | Ahmedabad | 7 days | 7.7 | 67% | 3 | ₹98,450 |
| Lakshmi Glassware | Firozabad | 3 days | 5.4 | 40% | 5 | ₹1,46,300 |
| **Total** | | 7.1 avg | 7.9 avg | **74%** | **23** | **₹15,42,950** |

### 10.3 Reference figures (all screens must agree)

| Figure | Value | Check |
|---|---|---|
| Stock value | ₹18,42,650 · 1,186 units | |
| By godown | Bhiwandi ₹13,46,200 (868 units, 62% of space) · Andheri ₹4,96,450 (318 units, 64%) | sums to total |
| By category | Cookware ₹6,21,400 · Appliances ₹4,48,900 · Storage ₹3,26,150 · Tableware ₹2,96,300 · Cleaning ₹1,49,900 | sums to total |
| By age | 0–30 d ₹7,12,400 · 31–60 d ₹5,46,300 · 61–90 d ₹3,08,750 · 90+ d ₹2,75,200 | sums to total |
| Health | Healthy 14 · Overstock 6 (₹2,14,800) · Low 3 · Out 1 | 24 items |
| ABC | A: 5 items, 70% of sales · B: 7 items, 20% · C: 12 items, 10% | |
| Value change, 1–23 Nov | ₹17,96,200 + ₹4,56,631 received − ₹4,08,081 sold at cost − ₹2,100 adjustments = ₹18,42,650 | reconciles |
| Turnover / days of inventory | 3.5× a year / 104 days | |
| Sales, 1–23 Nov | Net ₹5,80,441 + GST ₹1,04,479 = ₹6,84,920 · 31 invoices · margin ₹1,72,333 (29.7%) | |
| Margin by category | Cookware 31% · Tableware 33% · Appliances 23% · Storage 30% · Cleaning 32% | sums to margin |
| Receivables | ₹1,98,404 unpaid: not yet due ₹1,32,914 · 1–15 days late ₹65,490 (SO-1074, SO-1071) | |
| Pipeline (Nov) | Draft 2 · ₹28,060 → Awaiting payment 9 · ₹1,98,404 → Paid 24 · ₹5,52,006 | |
| Pending POs | PO-2041 (₹1,24,372, due 24 Nov) · PO-2043 (₹26,337.60, due 21 Nov, **late**) · PO-2044 (₹50,976, due 2 Dec) = ₹2,01,686 · 298 units | |
| Transfers, Nov | Bhiwandi → Andheri 86 units, ₹33,120 (4) · back 12 units, ₹8,280 (1) | |

### 10.4 Deliberate states for review

- **Out:** Mixer Grinder 750W (A-class, nothing on order).
- **Low:** Non-stick Tawa 28cm (covered by PO-2041 tomorrow), Glass Jar 1L (its PO-2043 is late), Dinner Set 24pc (nothing on order).
- **Overstock:** 6 items, including Airtight Container Set (96 days of cover).
- **Documents:** 2 Draft SOs, 2 Overdue invoices, 1 late PO, 1 cancelled PO.
