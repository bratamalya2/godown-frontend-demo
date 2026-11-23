# Godown — Functional Requirements

What the system must **do**, screen by screen. Each requirement (FR-xx) traces to a business requirement in [Business_Requirements.md](Business_Requirements.md). Rules and formulas referenced here are defined in [Business.md](Business.md).

---

## 1. Global

| ID | Requirement | Traces to |
|---|---|---|
| FR-01 | The app shell has a left sidebar (Dashboard, Sales, Purchases, Stock, Reports; then Godowns, Transfers, Customers, Suppliers) and a top bar with page title, global search and a "New" menu. | — |
| FR-02 | The sidebar collapses to icons at < 1024 px and becomes a drawer at < 768 px. | — |
| FR-03 | **Global search** (`⌘K` / `Ctrl K`) finds items, orders, customers and suppliers by name, SKU or document number, and opens the result. | BR-25 |
| FR-04 | The **New** menu creates a Sales order, Purchase order, Transfer or Stock adjustment from any page. | — |
| FR-05 | Every list supports text search, at least one filter, column sorting and shows a count ("Showing 12 of 24"). | BR-25 |
| FR-06 | Search and filter state is kept in the URL query (e.g. `?status=pending&q=prestige`) so views can be shared and survive refresh. | BR-25 |
| FR-07 | Every list has an **empty state** (no data yet, with a primary action) and a **no-results state** (with "Clear filters"). | — |
| FR-08 | Every successful action shows a toast; destructive or stock-changing actions ask for confirmation first, stating the stock effect. | BR-04 |
| FR-09 | Data persists across reloads in the browser. **Reset sample data** (top-bar menu) restores the seed after confirmation. | — |
| FR-10 | Money is shown in INR with Indian grouping; dates as "23 Nov 2026"; relative time ("2h ago") in activity feeds. | BR-18 |

## 2. Dashboard

| ID | Requirement | Traces to |
|---|---|---|
| FR-11 | Show KPI tiles: **Stock value**, **Sales this month** (with % change vs last month), **Pending POs** (count and value), **Low stock items** (count, Out-of-stock shown separately). | BR-20 |
| FR-12 | Each KPI tile links to the filtered list behind it (e.g. Low stock → `/stock?status=low`). | BR-20 |
| FR-13 | **Low stock alerts** card lists items with status Low or Out, sorted Out first then by shortfall; shows qty, min level, on-order qty and a **Reorder** button. | BR-21, BR-11, BR-12 |
| FR-14 | **Reorder** opens a new PO prefilled with the item, its preferred supplier, the main godown and the suggested quantity. | BR-12 |
| FR-15 | **Recent activity** shows the latest 10 entries with icon by kind, message, and relative time; each links to its document. | BR-22 |
| FR-16 | A **Sales vs purchases** chart shows the last 8 weeks. | BR-23 |
| FR-17 | Dashboard values update immediately after any action elsewhere, with no reload. | BO-1 |

## 3. Sales

| ID | Requirement | Traces to |
|---|---|---|
| FR-18 | **List** columns: Order no., Customer, Godown, Date, Items, Amount, Status. Status tabs: All · Draft · Invoiced · Overdue · Paid · Cancelled, each with a count. | BR-13, BR-14, BR-19 |
| FR-19 | Filters: search (order no. or customer), customer, godown, date range. | BR-25 |
| FR-20 | **Create**: choose customer and godown, add lines via item picker; each line shows available qty in that godown, unit price (editable), and line total. Totals panel shows subtotal, GST 18%, grand total. | BR-13, BR-18 |
| FR-21 | A line whose qty exceeds available stock is marked inline with rule S1's message; **Create invoice** is disabled while any line is invalid; **Save draft** stays enabled. | BR-16 |
| FR-22 | Changing the godown re-checks availability for all lines. | BR-16 |
| FR-23 | **Detail** page shows header (customer, godown, dates, due date, status), lines, totals, a status timeline, and actions allowed for the current status only. | BR-14 |
| FR-24 | Actions: **Invoice** (Draft), **Mark paid** (Invoiced), **Cancel** (Draft, Invoiced), **Edit** (Draft). Confirmation for Invoice and Cancel states the stock effect. | BR-15, BR-17 |
| FR-25 | **Print / Download invoice** opens a print-friendly invoice view. | BR-18 |

## 4. Purchases

| ID | Requirement | Traces to |
|---|---|---|
| FR-26 | **List** columns: PO no., Supplier, Godown, Order date, Expected, Items, Amount, Status. Status tabs: All · Pending · Received · Cancelled. Pending POs past expected date show a "Late" tag. | BR-08, BR-09 |
| FR-27 | Filters: search (PO no. or supplier), supplier, godown, date range. | BR-25 |
| FR-28 | **Create**: choose supplier and godown; expected date defaults to today + supplier lead time; add lines with qty and unit cost (defaults to item cost). | BR-08 |
| FR-29 | **Detail** shows header, lines, totals, timeline and allowed actions. | BR-09 |
| FR-30 | **Mark as received** (Pending) confirms with a summary ("Adds 120 units across 4 items to Bhiwandi"), then increases stock. | BR-10 |
| FR-31 | **Cancel** (Pending) and **Edit** (Pending) available; Received and Cancelled POs are read-only. | BR-09 |

## 5. Stock

| ID | Requirement | Traces to |
|---|---|---|
| FR-32 | **Item list** columns: Item (name + SKU), Category, Qty per godown, Total, Min level, On order, Status, Value. | BR-01–03, BR-11 |
| FR-33 | Filters: search (name/SKU), category, godown, status (In / Low / Out). Status chips show counts. | BR-25 |
| FR-34 | A small bar in each row shows qty against min level, coloured by status. | BR-03 |
| FR-35 | **Item detail**: summary (prices, margin, min level, preferred supplier), qty per godown, status, on-order, and actions **Reorder**, **Transfer**, **Adjust**. | BR-02, BR-06, BR-07 |
| FR-36 | **Stock history** on item detail: table of movements (date, type, godown, qty ±, balance after, reference link, note), filterable by godown and type. | BR-04, BO-5 |
| FR-37 | **Add / edit item** form for master fields; SKU must be unique. | BR-01 |
| FR-38 | **Adjust stock** dialog: godown, +/− qty, reason (required), note; shows resulting qty before saving. | BR-06 |

## 6. Reports

| ID | Requirement | Traces to |
|---|---|---|
| FR-39 | Tabs: **Stock** · **Sales** · **Purchases**, sharing one date-range control (presets: This month, Last month, Last 30 days, Custom). | BR-23 |
| FR-40 | **Stock report**: valuation by category and godown, list of items with qty, value and status; summary totals; filters by godown and category. Stock is "as of today". | BR-23 |
| FR-41 | **Sales report**: total invoiced, GST, gross margin, number of invoices; chart by day/week; top 5 items and top 5 customers; outstanding and overdue amounts. | BR-23, BR-19 |
| FR-42 | **Purchase report**: total purchased, received vs pending value; by supplier; late POs. | BR-23 |
| FR-43 | Each report exports its table to CSV. | BR-24 |

## 7. Supporting modules

| ID | Requirement | Traces to |
|---|---|---|
| FR-44 | **Godowns**: one card per godown with item count, units, stock value, low-stock count; opening one shows its stock list. | BR-02, BR-28 |
| FR-45 | **Transfers**: list (no., item, from → to, qty, date) with search; **New transfer** dialog validates rules S7 and S2. | BR-07 |
| FR-46 | **Customers**: list with search and city filter; detail shows contact, credit days, total billed, outstanding and their orders. | BR-26 |
| FR-47 | **Suppliers**: list with search and city filter; detail shows contact, lead time, total purchased, pending POs and their orders. | BR-27 |

## 8. Non-functional requirements

| ID | Requirement |
|---|---|
| NFR-01 | **Performance:** route changes feel instant (< 100 ms after hydration); lists of 500 rows stay smooth. Lighthouse performance ≥ 90 on the Dashboard. |
| NFR-02 | **Accessibility:** WCAG 2.2 AA colour contrast; full keyboard use; visible focus rings; dialogs trap focus; status never conveyed by colour alone. |
| NFR-03 | **Responsive:** fully usable from 1280 px down to 768 px; read-only use down to 375 px. |
| NFR-04 | **Reliability:** no action can leave data half-applied (all-or-nothing). |
| NFR-05 | **Code quality:** TypeScript strict; ESLint clean; domain functions unit-tested. |
| NFR-06 | **Browser support:** latest Chrome, Edge, Safari, Firefox. |
