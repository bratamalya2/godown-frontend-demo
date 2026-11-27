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
| FR-06 | Search and filter state is kept in the URL query (e.g. `?status=pending&q=shree`) so views can be shared and survive refresh. | BR-25 |
| FR-07 | Every list has an **empty state** (no data yet, with a primary action) and a **no-results state** (with "Clear filters"). | — |
| FR-08 | Every successful action shows a toast; destructive or stock-changing actions ask for confirmation first, stating the stock effect. | BR-04 |
| FR-09 | Data persists across reloads in the browser. **Reset sample data** (top-bar menu) restores the seed after confirmation. | — |
| FR-10 | Money is shown in INR with Indian grouping; dates as "23 Nov 2026"; relative time ("2h ago") in activity feeds. | BR-18 |

## 2. Dashboard

| ID | Requirement | Traces to |
|---|---|---|
| FR-11 | **Briefing strip** at the top shows up to 3 alerts chosen by the rules in Business.md §9, each with an icon, a bold one-line headline, one sentence of detail, and a link to the screen that fixes it. | BR-39 |
| FR-12 | **KPI tiles:** Stock value (change since the 1st), Sales this month (% vs same days last month), Pending purchases (value, count, late count), Low or out of stock (count, split into Low/Out badges). Each has an 8-week **sparkline** and links to the filtered list behind it. | BR-20 |
| FR-13 | **Secondary metric strip:** inventory turnover, days of inventory, supplier on-time rate, stock aged 90+ days. Each has a one-line note on how it is calculated. | BR-34, BR-36, BR-33 |
| FR-14 | **Needs reordering** card: Low and Out items sorted by days of cover. It shows ABC class, stock vs reorder point bar, "Runs out in ~N days" with a covered / at-risk note, on-order qty with PO link, and a context action (**Reorder N**, **View PO**, **Chase supplier**). | BR-21, BR-30, BR-11, BR-12 |
| FR-15 | **Reorder** opens a new PO prefilled with the item, its preferred supplier, the main godown and the suggested quantity. | BR-12 |
| FR-16 | **Stock health** card: donut of Healthy / Overstock / Low / Out with counts, a legend that has an icon and label for each, and a note giving the overstock value. | BR-03, BR-33 |
| FR-17 | **How stock value changed** card: waterfall from opening value through purchases received, sold at cost and adjustments to today, with values on each bar and the net change. The y-axis may start above zero; this is stated under the chart. | BR-35 |
| FR-18 | **Where the value sits** card: stacked bars by godown and by category, each with a legend showing ₹ and %. | BR-02 |
| FR-19 | **Sales vs purchases** chart: grouped weekly bars for the last 8 complete weeks, with a legend. | BR-23 |
| FR-20 | **Money to collect** card: unpaid invoices by age (stacked bar + legend) and a link to overdue invoices. | BR-37 |
| FR-21 | **Recent activity** (latest 6–10, two columns on wide screens) and **Top sellers this month** (5 items, bars by net sales with units). | BR-22 |
| FR-22 | A period switch (7 days · This month · Quarter) changes every period-based figure on the page. | BR-23 |
| FR-23 | Dashboard values update immediately after any action elsewhere, with no reload. | BO-1 |

## 3. Sales

| ID | Requirement | Traces to |
|---|---|---|
| FR-24 | **Order pipeline** card above the list: Draft → Awaiting payment → Paid this month, each with count, amount and a note. It also shows average days to pay. | BR-14, BR-37 |
| FR-25 | **Unpaid by age** card next to it (stacked bar + legend), with the overdue total highlighted. | BR-37, BR-19 |
| FR-26 | **List** columns: Order no., Customer (+ city), Godown, Date, Items, Amount, Status (+ due date or "N days late"). Status tabs: All · Draft · Invoiced · Overdue · Paid · Cancelled, each with a count. | BR-13, BR-14, BR-19 |
| FR-27 | Filters: search (order no. or customer), customer, godown, date range. | BR-25 |
| FR-28 | **Create**: choose customer and godown, add lines via item picker; each line shows available qty in that godown, unit price (editable), and line total. Totals panel shows subtotal, GST 18%, grand total, and states the stock effect and due date. | BR-13, BR-18 |
| FR-29 | A line whose qty exceeds available stock is marked inline with rule S1's message and offers **Set to N** and **Transfer from {other godown}**. **Create invoice** is disabled while any line is invalid; **Save draft** stays enabled. | BR-16 |
| FR-30 | Changing the godown re-checks availability for all lines. | BR-16 |
| FR-31 | **Detail** page shows header, lines, totals, status timeline and only the actions allowed for the current status: **Invoice** (Draft), **Mark paid** (Invoiced), **Cancel** (Draft, Invoiced), **Edit** (Draft). Confirmations state the stock effect. | BR-14, BR-15, BR-17 |
| FR-32 | **Print / Download invoice** opens a print-friendly invoice view. | BR-18 |

## 4. Purchases

| ID | Requirement | Traces to |
|---|---|---|
| FR-33 | **Summary tiles:** Pending (value, count, units), Received this month (at cost), Supplier on-time rate vs 90% target, Late right now. | BR-11, BR-36 |
| FR-34 | **Arriving in the next 2 weeks** timeline: one marker per pending PO on its expected date, with supplier, units and destination. A "Today" line is drawn, and late POs are red and placed on their due date. | BR-11 |
| FR-35 | **Suppliers on time** card: one bar per supplier (on-time %, coloured by rating) with a 90% target tick, and the actual vs promised lead time under the name. Links to the full scorecard. | BR-36 |
| FR-36 | **List** columns: PO no., Supplier (+ city), Godown, Ordered, Delivery (expected or received, + "On time", "N days late" or "Tomorrow"), Items, Amount, Status. Status tabs: All · Pending · Late · Received · Cancelled. | BR-08, BR-09 |
| FR-37 | Filters: search (PO no. or supplier), supplier, godown, date range. | BR-25 |
| FR-38 | **Create**: choose supplier and godown; expected date defaults to today + supplier lead time; add lines with qty and unit cost (defaults to item cost). | BR-08 |
| FR-39 | **Detail** shows header, lines (with current stock in the godown), totals, timeline and allowed actions. **Mark as received** confirms with a before → after table per item and a note if any item leaves the low-stock list. **Cancel** and **Edit** are only available while Pending. | BR-09, BR-10 |

## 5. Stock

| ID | Requirement | Traces to |
|---|---|---|
| FR-40 | **Summary cards** above the list: Value by category (stacked bar + ₹/% legend), How long stock has waited (aging stacked bar), ABC classes (share of sales per class, with a note on A items out of stock). | BR-32, BR-33 |
| FR-41 | **Item list** columns: Item (name, SKU, category), Class (A/B/C badge), Bhiwandi, Andheri, Total vs reorder point (bar with tick), Cover (days + small bar coloured by risk), On order, Health, Value. Default sort: cover ascending. | BR-01–03, BR-29, BR-32 |
| FR-42 | Filters: search (name/SKU), category, godown, class; health chips with counts (All · Healthy · Overstock · Low · Out). | BR-25 |
| FR-43 | **Item detail, top:** health and class badges, an on-order banner ("40 arriving tomorrow… about 6 weeks of cover"), and KPI tiles for In stock vs reorder point (with godown split), Days of cover, Sold in last 4 weeks (vs previous 4), Margin this month. | BR-02, BR-29 |
| FR-44 | **Stock level chart (60 days):** total stock as a step line, a shaded band below the reorder point, markers for purchases received, and a dashed projection to the expected PO delivery. Hovering a marker shows the document. | BR-04, BR-29 |
| FR-45 | **Reorder point working:** daily rate × lead time + safety stock = reorder point, as three boxes and a result. Includes a list of the inputs used and, if different, the suggested value with a reason. | BR-31 |
| FR-46 | **Units sold per week** (8 weeks, with average) and **Pricing and supplier** card (cost-vs-margin bar, supplier on-time %, last purchase). | BR-29, BR-36 |
| FR-47 | **Stock history:** movements (date, type badge, godown, ± qty, balance after, reference link, note), filterable by godown and type, exportable to CSV. Actions on the page: **Reorder**, **Transfer**, **Adjust**. | BR-04, BR-06, BR-07 |
| FR-48 | **Add / edit item** form for master fields; SKU must be unique. **Adjust stock** dialog: godown, ± qty, reason (required), note; shows resulting qty before saving. | BR-01, BR-06 |

## 6. Reports

| ID | Requirement | Traces to |
|---|---|---|
| FR-49 | Three tabs (**Sales · Stock · Purchases**), each its own route, sharing a header with Print, Export CSV and a date-range control (This month · Last month · Last 90 days · Custom). | BR-23, BR-24 |
| FR-50 | **Sales report:** KPIs (net sales vs last period, GST, gross margin %, average invoice); net sales by week compared with the same days last month; **weekday × week heatmap** with a colour scale and weekly totals; **margin by category** bars with an overall-margin tick; top 5 items (with share bars) and top 5 customers (with outstanding). | BR-23 |
| FR-51 | **Stock report:** KPIs (stock value, turnover, days of inventory, aged 90+); stock-value waterfall; aging bar; **ABC chart** (one bar per item, ranked, with a running-total line, a 70% reference line and A/B/C bands); turnover by category with a business-average tick; overstocked items table with cover and a suggestion; value by category and by godown. | BR-32–35 |
| FR-52 | **Purchase report:** KPIs (spend, on-time %, average lead vs promised, pending); **supplier scorecard** table (POs, on-time bar with target tick, actual vs promised lead, spend, rating badge); purchases per week; spend by supplier with a note; 2-week arrivals timeline. | BR-36 |
| FR-53 | Each chart has a title, a one-line subtitle saying what is measured, and where useful a short computed note (Business.md §9). | BR-40 |

## 7. Supporting modules

| ID | Requirement | Traces to |
|---|---|---|
| FR-54 | **Godowns:** one card per godown with code, type, in-charge, value (% of total), units, items under half their minimum, **space used** bar, category mix bar, and in/out this month. | BR-02, BR-28, BR-38 |
| FR-55 | **Stock moved between godowns:** flow diagram with an arrow each way, weighted by units, labelled with units, value and number of transfers; net movement figure; a computed suggestion when one godown is short of items the other holds. | BR-07, BR-38 |
| FR-56 | **Transfers:** list (no., date, item, route, units, value at cost, note) with search; **New transfer** dialog validates rules S7 and S2. | BR-07 |
| FR-57 | **Customers**: list with search and city filter; detail shows contact, credit days, total billed, outstanding, average days to pay and their orders. | BR-26, BR-37 |
| FR-58 | **Suppliers**: list with search and city filter; detail shows contact, promised vs actual lead time, on-time rate, spend, pending POs and their orders. | BR-27, BR-36 |

## 7a. Mobile

| ID | Requirement | Traces to |
|---|---|---|
| FR-59 | Bottom tab bar (Home · Sales · Stock · Purchases · More) replaces the sidebar under 768 px; tap targets ≥ 44 px. | — |
| FR-60 | **Mobile dashboard:** the top briefing alert (with "1 of 3"), 2×2 KPI tiles with sparklines, a stock-health bar with counts, "Runs out soonest" list with Reorder actions, sales vs purchases, value by godown, and money to collect. | BR-20, BR-30, BR-39 |
| FR-61 | **Mobile item:** stock, godown split, on-order link, stock-level chart, reorder-point working, quick actions (Adjust · Transfer · Reorder), pricing and history. | BR-29, BR-31 |
| FR-62 | **Mobile forms:** stepper quantity controls, inline stock errors with a one-tap fix, and a sticky footer with total and primary action. Stock-changing confirmations open as a panel from the bottom of the screen. | BR-16 |

## 8. Non-functional requirements

| ID | Requirement |
|---|---|
| NFR-01 | **Performance:** route changes feel instant (< 100 ms after hydration); lists of 500 rows stay smooth. Lighthouse performance ≥ 90 on the Dashboard. |
| NFR-02 | **Accessibility:** WCAG 2.2 AA colour contrast; full keyboard use; visible focus rings; dialogs trap focus; status never conveyed by colour alone. Every chart has a text summary (`aria-label` or caption), a legend when it has 2+ series, and a "View as table" option. |
| NFR-07 | **Charts:** every mark has a hover/focus tooltip with the exact value; numbers on charts match the tables and KPIs on the same screen; chart colours follow Design.md §8. |
| NFR-03 | **Responsive:** fully usable from 1280 px down to 768 px; read-only use down to 375 px. |
| NFR-04 | **Reliability:** no action can leave data half-applied (all-or-nothing). |
| NFR-05 | **Code quality:** TypeScript strict; ESLint clean; domain functions unit-tested. |
| NFR-06 | **Browser support:** latest Chrome, Edge, Safari, Firefox. |
