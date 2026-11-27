# Godown — Business Requirements

This document states **what the business needs** and why, without describing screens or code. Each requirement has an ID (BR-xx) that [Functional.md](Functional.md) traces back to.

---

## 1. Business context

The client is a small-to-medium distributor of home and kitchenware based in Maharashtra, India. It buys from about five suppliers, stores goods in two godowns (Bhiwandi and Andheri) and sells to around ten retail customers on credit. Today, stock is tracked in spreadsheets that are updated separately from purchase and sales records.

## 2. Business objectives

| ID | Objective | Measure |
|---|---|---|
| BO-1 | Know the true stock position at any moment | Stock on screen matches physical stock without a manual recount |
| BO-2 | Stop running out of fast-moving items | Every item at or below minimum is visible on the Dashboard |
| BO-3 | Never sell stock that is not there | Invoices cannot exceed available stock in the chosen godown |
| BO-4 | Understand sales and purchasing at a glance | Monthly sales, purchases and stock value available in under 3 clicks |
| BO-5 | Make every stock change traceable | Each change has a date, quantity, godown and source document |
| BO-6 | Free up cash tied in slow stock | Overstocked and aged stock (90+ days) is visible with its value |
| BO-7 | Reorder at the right time, not by guesswork | Each item shows days of cover and a suggested reorder point based on its sales and supplier lead time |
| BO-8 | Know which suppliers can be relied on | On-time rate and actual vs promised lead time per supplier |

## 3. Stakeholders

| Stakeholder | Interest |
|---|---|
| Owner | Stock value, sales performance, risk of stock-outs |
| Operations manager | Creating and tracking POs and invoices quickly |
| Godown in-charge | Accurate per-location quantities and transfer records |
| Accountant (indirect) | Reliable invoice totals and purchase values |

## 4. Business requirements

### Stock
| ID | Requirement | Priority |
|---|---|---|
| BR-01 | The business must keep a single list of items with SKU, name, category, unit, cost price, selling price and minimum stock level. | Must |
| BR-02 | Stock quantity must be held **per item per godown**, and shown as both per-godown and total. | Must |
| BR-03 | Each item must have a clear health status: **Out of stock**, **Low** (at or below its reorder point), **Overstock** (more than 90 days of cover) or **Healthy**. | Must |
| BR-04 | Every change in quantity must be recorded as a stock movement with date, type, quantity, godown, resulting balance and source document. | Must |
| BR-05 | Stock must never go below zero. | Must |
| BR-06 | Authorised staff must be able to correct stock (damage, count differences) with a reason. | Should |
| BR-07 | Stock must be movable between godowns, with both sides recorded. | Should |

### Purchasing
| ID | Requirement | Priority |
|---|---|---|
| BR-08 | The business must raise purchase orders to a supplier, for a godown, with item lines (quantity and cost). | Must |
| BR-09 | A purchase order must be either **Pending**, **Received** or **Cancelled**. | Must |
| BR-10 | Receiving a purchase order must increase stock in its godown by the ordered quantities. | Must |
| BR-11 | Pending quantities must be visible as "on order" so staff do not reorder twice. | Should |
| BR-12 | Low-stock items should be reorderable in one step, using the item's preferred supplier. | Should |

### Sales
| ID | Requirement | Priority |
|---|---|---|
| BR-13 | The business must create sales orders for a customer, from a godown, with item lines (quantity and price). | Must |
| BR-14 | A sales order must move through **Draft → Invoiced → Paid**, or be **Cancelled**. | Must |
| BR-15 | Invoicing a sales order must reduce stock in its godown. Drafts must not affect stock. | Must |
| BR-16 | An invoice must not be created if any line exceeds available stock in that godown. | Must |
| BR-17 | Cancelling an invoiced (unpaid) order must return its stock. | Should |
| BR-18 | Invoices must show subtotal, GST (18% default) and grand total in INR. | Must |
| BR-19 | Unpaid invoices past their due date must be identifiable as **Overdue**. | Should |

### Oversight
| ID | Requirement | Priority |
|---|---|---|
| BR-20 | A dashboard must show total items, stock value, month-to-date sales, pending purchase orders and low-stock count. | Must |
| BR-21 | The dashboard must list items at or below their reorder point, those running out soonest first. | Must |
| BR-22 | The dashboard must show recent activity across purchases, sales, transfers and adjustments. | Must |
| BR-23 | The business must have stock, sales and purchase reports filterable by date range. | Must |
| BR-24 | Reports should be exportable to CSV for the accountant. | Should |
| BR-25 | Each list (items, orders, customers, suppliers) must be searchable and filterable. | Must |

### Planning and analysis
| ID | Requirement | Priority |
|---|---|---|
| BR-29 | Each item must show its selling pace and **days of cover**: how long current stock lasts at that pace. | Should |
| BR-30 | Items that need reordering should be ranked by how soon they run out, and show whether a pending PO arrives in time. | Should |
| BR-31 | The system should **suggest a reorder point** per item from its sales rate, supplier lead time and a safety buffer, and show the working. The user decides whether to apply it. | Should |
| BR-32 | Items should be classed **A / B / C** by share of sales, so the business protects its best-sellers first. | Should |
| BR-33 | Stock value should be shown by **age** (days since received) and the value of **overstocked** items should be visible. | Should |
| BR-34 | The business should see **inventory turnover** and **days of inventory**, overall and by category. | Should |
| BR-35 | The business should see how **stock value changed** over the period: opening, purchases, sales at cost, adjustments, closing. | Could |
| BR-36 | Each supplier should have a record of **on-time deliveries** and **actual vs promised lead time**, against a 90% on-time target. | Should |
| BR-37 | Unpaid invoices should be shown **by age** (not yet due, 1–15, 16–30, 30+ days late). | Should |
| BR-38 | Each godown should show **space used** against its capacity, its category mix, and stock in/out, including transfers. | Could |
| BR-39 | The dashboard should open with up to **3 plain-language alerts** about the most urgent problems (best-seller out, late PO, overdue money). | Should |
| BR-40 | Every chart must show what its numbers mean in words: a title, a one-line explanation, and a short note where a conclusion is obvious. | Should |

### Master data
| ID | Requirement | Priority |
|---|---|---|
| BR-26 | The business must keep customer records: name, contact, city, GSTIN, credit days. | Must |
| BR-27 | The business must keep supplier records: name, contact, city, GSTIN, lead time. | Must |
| BR-28 | The business must keep godown records: name, code, city, capacity (units) and in-charge. | Must |

## 5. Constraints

- **No login** for this version; all users share one view.
- **Sample data only**; no integration with accounting or billing software.
- **Single currency (INR)**, Indian number formatting (e.g. ₹1,24,500).
- **Single tax rate** (GST 18%) applied at order level; no HSN-wise tax.
- Must run in a modern desktop browser; tablet layout is a plus.

## 6. Assumptions

- Goods are received in full; partial receipts are not needed yet.
- Minimum stock level is the **reorder point**. It is set per item across all godowns, not per godown.
- Selling pace uses the last 28 days. Reorder-point suggestions use the last 56 days, so one busy week doesn't swing them.
- Stock age is worked out first-in, first-out from purchase receipt dates.
- A supplier's promised lead time is the one on its record. On time means received on or before the PO's expected date.
- Godown capacity is measured in units, not volume, which is good enough for a trial.
- Selling price on an order defaults to the item's selling price but can be changed per line.
- "Today" in the sample data is a fixed reference date so reports always show meaningful numbers.

## 7. Out of scope

Returns, credit notes, batch/expiry tracking, barcode scanning, payments collection, e-way bills, e-invoicing, multi-company, approvals and user roles.
