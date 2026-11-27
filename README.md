# Godown

Inventory management for a small home & kitchenware distributor with two godowns (Bhiwandi and Andheri). Purchases, sales and stock are connected: receiving a purchase order adds stock, invoicing a sale removes it, and anything at or below its reorder point shows on the Dashboard straight away.

Version 1.1 adds an analytics layer on top of that workflow: days of cover, reorder-point working, A/B/C classes, FIFO stock age, turnover, a stock-value waterfall, supplier on-time scores, receivables by age and a Dashboard briefing, with about a dozen chart types.

Built with **Next.js 15 (App Router) · TypeScript (strict) · Tailwind CSS v4**. No login and no backend. Sample data lives in your browser.

> Live demo: _add your Vercel URL here_

## Try it in a minute (demo script)

The sample business's "today" is **Monday, 23 Nov 2026**.

1. **Dashboard.** The briefing says *Mixer Grinder 750W* (an A-class item) is out of stock, **PO-2043** is 2 days late, and ₹65,490 is overdue. In **Needs reordering**, *Non-stick Tawa 28cm* runs out in ~3 days but is covered by **PO-2041**, arriving tomorrow.
2. **Sales → New sales order.**
   - Pick *Sharma Home Store* and add **30 × Steel Tiffin 3-tier**.
   - The line shows *"Only 18 left in Bhiwandi. Reduce the quantity or transfer stock."* and **Create invoice** is disabled.
   - Click **Set to 18**, then **Create invoice**.
3. **Dashboard.** The tiffin joins **Needs reordering** (3 left, all in Andheri), with 30 on order through PO-2041. **Reorder** on the Mixer Grinder opens a purchase order already filled in with Kaveri Appliances, Bhiwandi and the suggested quantity.
4. **Purchases.** PO-2041 is due tomorrow on the arrivals timeline, and Lakshmi Glassware is on time for 40% of orders. Open **PO-2041 → Mark as received**. The confirmation shows each item's Bhiwandi stock before → after. Back on the Dashboard, the Tawa has left the list, stock value has gone up and the activity feed shows the receipt.
5. **Stock → Non-stick Tawa 28cm.** The 60-day stock chart, why its reorder point is 10 (and why Godown suggests 12: 57 sold in the last 56 days), units sold per week, and every movement linked to its document.
6. **Reports → Stock** for the waterfall, stock age, ABC chart and overstocked items; **Reports → Purchases** for the supplier scorecard.

**Reset sample data** (in the sidebar card, the avatar menu, or *More* on mobile) restores everything exactly.

> Steps 2–4 run in a different order from Features.md on purpose. PO-2041 brings 30 tiffins, so receiving it first would leave 48 in stock and the "Only 18 left" warning would never appear. Selling first keeps the reference data intact and still shows every rule. After the sale the tiffin is Low (3 left in Andheri) rather than Out: §10.3 fixes Andheri's stock at 318 units / ₹4,96,450, and no swap of Andheri items keeps that exact.

## What's included

| Module | Highlights |
|---|---|
| **Dashboard** | Briefing strip (up to 3 alerts, Business.md §9). KPI tiles with 8-week sparklines; turnover, days of inventory, supplier on-time and aged-stock strip. Needs reordering sorted by days of cover, with class, covered / at-risk note and Reorder · View PO · Chase supplier. Stock health donut, stock-value waterfall, where the value sits, sales vs purchases, money to collect, activity, top sellers. Period switch (7 days · This month · Quarter). |
| **Sales** | Order pipeline (Draft → Awaiting payment → Paid, average days to pay) and unpaid-by-age cards. Status tabs, search and filters. Item picker showing available stock. Inline S1 check with "Set to N" or "Transfer from …". Draft → Invoice → Paid, or Cancel (returns stock if invoiced). Print-ready GST invoice. |
| **Purchases** | Pending, received this month, supplier on-time and late KPIs. Arrivals timeline for the next two weeks and suppliers-on-time bars. Delivery column ("Was due 21 Nov · 2 days late"). Prefill from Reorder. Mark as received with a before → after summary. |
| **Stock** | Value by category, stock age and ABC summary cards. Class, per-godown quantities, total vs reorder point, days of cover with a coloured bar, on order, health (Healthy · Overstock · Low · Out), value. Item detail: 60-day step chart with the pending delivery, the reorder-point working, units sold per week, pricing and supplier, filterable history with CSV. |
| **Reports** | Three pages (Sales · Stock · Purchases) with one range control (This month · Last month · Last 90 days · Custom). Weekday heatmap, margin by category, waterfall, aging, ABC Pareto, turnover by category, overstocked items, supplier scorecard, spend by supplier, arrivals. CSV export and print on each. |
| **Godowns · Transfers · Customers · Suppliers** | Godown cards with space used, category mix and this month's in/out; transfer flow between godowns. Transfers with value at cost. Customers' average days to pay; suppliers' promised vs actual lead and on-time rate. |
| **Platform** | Responsive shell: sidebar → icon rail → bottom tab bar on mobile, with dedicated mobile layouts for the Dashboard, Stock, Item, New sales order and Receive PO. ⌘K / Ctrl K palette. Filters kept in the URL. Global godown switcher. Every chart has a "View as table" toggle and an aria-label that states its takeaway. |

## Architecture

```
app/                 routes (thin server shells) — landing at /, app under (app)/
components/          ui primitives · layout · feature views per module
lib/domain/          PURE business rules — no React, no storage, unit-tested
lib/store/           Zustand store (+ persist to localStorage) calling the domain
lib/data/seed.ts     deterministic sample data
```

- **Golden rule:** stock only changes through `applyMovement()` (`lib/domain/stock.ts`). It refuses anything that would go below zero, writes an append-only movement with `balanceAfter`, and logs "reached its reorder point" only when an item drops from Healthy/Overstock to Low or Out.
- **All-or-nothing:** workflows take state and return a new state or an error. A failure partway through simply discards the work in progress, so nothing is ever half-applied (NFR-04).
- **The UI never touches stock.** Store actions call the domain function and commit only on `ok`.
- **Derived values** (status, KPIs, overdue, late, on order, report aggregates) are computed by selectors and never stored. The v1.1 analytics (daily rate, cover, health, reorder point, ABC, FIFO aging, turnover, waterfall, supplier scores, receivables) live in `lib/domain/analytics.ts`, and the briefing rules and chart notes in `lib/domain/insights.ts`. A chart, its table view, the KPI tile and the briefing all read the same function.
- **Clock:** `lib/domain/clock.ts` starts at 23 Nov 2026 09:30 IST and advances with real elapsed time. Change one function to switch to real time.
- **Dates** are computed in IST, so month boundaries and due dates don't depend on the viewer's timezone.

### The seed is honest

`lib/data/seed.ts` runs about four months of real documents (31 POs, ~80 SOs, transfers and adjustments) through the actual domain functions, so every movement, balance and activity entry is genuine. Opening balances on 1 Aug are worked out backwards per godown, and a deterministic calibration step tunes the planned documents before replay, so the result lands exactly on **every figure in Business.md §10.3**:

- 24 items, 1,186 units, ₹18,42,650 at cost, split exactly by godown and category
- stock age ₹7,12,400 / ₹5,46,300 / ₹3,08,750 / ₹2,75,200 (FIFO)
- health 14 / 6 / 3 / 1 (overstock ₹2,14,800); ABC 5 / 7 / 12 items with 70 / 20 / 10% of sales
- 1–23 Nov waterfall ₹17,96,200 + ₹4,56,631 − ₹4,08,081 − ₹2,100 = ₹18,42,650
- turnover 3.5× / 104 days; November sales net ₹5,80,441 + GST = ₹6,84,920 over 31 invoices, margin 29.7%, +12.4% on October
- receivables, pipeline, pending POs, November transfers, customers paying in 11 days
- the supplier table in §10.2 (POs, on time, actual vs promised lead) and the deliberate states in §10.4

`lib/data/__tests__/reference-figures.test.ts` asserts each row. `lib/domain/__tests__/analytics.test.ts` checks the formulas on small fixtures: health order, the Tawa's suggested reorder point of 12, ABC shares, FIFO aging, the waterfall, on-time counting and receivables buckets.

## Decisions and trade-offs

- **No backend.** In-memory serverless data would reset on every cold start. Browser persistence is reliable for a demo. To add a database, expose the same `lib/domain` workflows as Server Actions. Components and domain code stay unchanged (see `Architecture.md` §6). The persist key is `godown:v2`, so browsers holding v1.0 data start fresh.
- **Charts follow Architecture.md.** Recharts, loaded with `next/dynamic` only on the Dashboard, Item detail and Reports, draws the grouped bars, step line, waterfall and Pareto. Sparklines, stacked bars, the donut, heatmap, target bars, arrivals timeline and transfer flow are small in-house SVG/CSS components (`components/charts`).
- **Formulas win over mockup numbers.** Every §10.3 figure is exact. Where a mockup shows a per-item number that the formulas and §10.3 can't both produce, the screen shows the computed value:
  - **Catalogue.** Five low-value mockup items could not reach ₹18.4L in 1,186 units, so they were replaced by higher-value ones: Kitchen Chimney 60cm, Triply Cookware Set 5pc, Kitchen Trolley 4-tier, Bone China Dinner Set 36pc and Wet & Dry Vacuum Cleaner. As a result:
    - the A-class items are the Cookware Set, Chimney, Trolley, Bone China set and Mixer Grinder, not Cooker, Kadhai, Glass and Kettle
    - healthy items show 60–89 days of cover
    - "Top sellers" differs from the mockup
  - **Supplier spend (§10.2) is not met.** The §10.3 stock age needs ₹15,67,450 of today's stock (at cost) to have arrived in the last 90 days. That is more than the ₹15,42,950 *including GST* that §10.2 gives as 90-day spend. Both can't be true under FIFO, so stock age is exact and spend is whatever the receipts add up to (about ₹20.7L). POs, on-time rates and lead times match §10.2 exactly.
  - **Small differences:**
    - Mixer Grinder makes 9% of 90-day sales (mockup: 8%).
    - The Tawa sold 6 units in the week of 2 Nov, as its weekly chart shows, so its history has one more sale than the history mockup.
    - The week of 26 Oct shows a sales peak, because late-October demand sits inside the 28-day cover window.
- **Earlier mockup choices kept:** bottom tab bar on mobile, reset in a sidebar card, 60 px top bar with notifications, the godown switcher, customer reference / invoice notes / PO notes.
- **Godown switcher** scopes the Dashboard figures and pre-sets the godown filter on lists and new orders. Health stays global, because reorder points are set per item across all godowns.
- **Filters live in the URL**, so views can be shared and survive a refresh. `godown=*` means "all godowns" even while a scope is set.
- **Landing page unchanged**, as requested. Its hero screenshot (`public/hero-dashboard.png`) still shows the v1.0 dashboard.

## Scripts

```bash
npm install
npm run dev     # http://localhost:3000
npm run build   # production build
npm run lint    # ESLint (next/core-web-vitals + typescript)
npm run test    # Vitest — domain rules, analytics, §10 reference figures, seed integrity
```

Optional environment variables:

- `NEXT_PUBLIC_REPO_URL` shows the Docs and GitHub links on the landing page.
- `NEXT_PUBLIC_SITE_URL` sets the canonical and OG base URL. On Vercel it defaults to the production domain.

## Deploy

Push to GitHub, import the repo in Vercel, and deploy. The framework is detected automatically and no environment variables are required.

## Docs

The product specs are in the repo root: [PRD](PRD.md) · [Business requirements](Business_Requirements.md) · [Functional](Functional.md) · [Features](Features.md) · [Business logic](Business.md) · [Architecture](Architecture.md) · [Design](Design.md).
