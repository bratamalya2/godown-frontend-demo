# Godown — Product Requirement Document

| | |
|---|---|
| **Product** | Godown — inventory management for small distributors |
| **Version** | 1.1 (trial build, with richer analytics after client review) |
| **Status** | Ready for build |
| **Stack** | Next.js (App Router), TypeScript, Tailwind CSS |
| **Time budget** | ~6 hours of build, delivered within 3 days |
| **Deliverables** | GitHub repository + live Vercel URL |

Related documents: [Business_Requirements.md](Business_Requirements.md) · [Functional.md](Functional.md) · [Features.md](Features.md) · [Business.md](Business.md) · [Architecture.md](Architecture.md) · [Design.md](Design.md)

---

## 1. Summary

Godown is a web app that lets a small trading business see what it has, what it is selling and what it is buying, all in one place. Purchases, sales and stock are connected: receiving a purchase order adds stock, invoicing a sale removes it, and anything that drops below its minimum level shows on the Dashboard straight away.

The goal of this build is a small, well-made product that feels as polished as software from a large company, not a broad but rough one.

**v1.1 change.** After reviewing the first mockups, the client asked for more detail and richer infographics. Godown now also tells the user what to do next. It ranks items by how soon they run out, explains each reorder point, classes items A/B/C by sales, shows how old the stock is and how fast it turns, and scores suppliers on delivery. All of it is calculated from the same stock movements, so every chart agrees with the tables. The core workflow and its Must features are unchanged.

## 2. Problem

Small distributors usually track stock in spreadsheets, paper registers or a billing tool that does not talk to their purchase records. As a result:

- Nobody knows the real stock level until someone walks into the godown and counts.
- Items run out because nobody noticed they were low.
- Sales get confirmed for stock that is not there.
- Owners cannot quickly answer "what did we sell this month?" or "what is still on order?".
- Cash sits in slow-moving stock while best-sellers run out, and nobody can see which is which.
- Reorder levels are guesses, and nobody tracks which suppliers deliver late.

## 3. Target users

| Persona | Role | What they need most |
|---|---|---|
| **Rakesh, owner** | Runs a home & kitchenware distributor with two godowns | A one-screen view of stock value, sales and problems |
| **Priya, operations manager** | Raises POs, receives goods, invoices customers | Fast, error-proof forms and a clear status for every order |
| **Imran, godown in-charge** | Counts and moves stock | Accurate quantities per godown and a history of every change |

## 4. Goals and non-goals

### Goals
1. **Connected workflow** — every stock change comes from a purchase, sale, transfer or adjustment, and is recorded in history.
2. **Instant awareness** — low and out-of-stock items surface on the Dashboard without the user searching.
3. **Decisions, not just data** — every key screen answers "what should I do now?": what to reorder first, which supplier to chase, what stock is tying up cash.
4. **Premium feel** — consistent design system, fast interactions, thoughtful empty, loading and error states.
5. **Clean code** — business rules in pure, testable functions; UI only calls them.

### Non-goals (v1)
- Login, roles and permissions
- A real backend or database (sample data persisted in the browser)
- Payments, e-invoicing, GST filing, barcode scanning
- Partial receipts, returns, batches or expiry tracking
- Multi-currency and multi-company

## 5. Scope

### Required modules
| # | Module | Purpose |
|---|---|---|
| 1 | **Dashboard** | Totals, low-stock alerts, recent activity |
| 2 | **Sales** | Sales orders / invoices: customer, amount, status |
| 3 | **Purchases** | Purchase orders: supplier, pending or received |
| 4 | **Stock** | Items, quantity, minimum level, status, stock history |
| 5 | **Reports** | Stock, sales and purchase reports |

### Added modules
| Module | Why it is included |
|---|---|
| **Godowns** | The product is named after it; shows stock per location |
| **Transfers** | Moves stock between godowns, completing the stock workflow |
| **Customers / Suppliers** | Lightweight directories used by Sales and Purchases |

### Analytics layer (v1.1)
| Area | What it adds |
|---|---|
| **Dashboard** | Briefing alerts, KPI sparklines, stock-health donut, stock-value waterfall, value by godown and category, money to collect by age, top sellers |
| **Stock** | Days of cover, A/B/C class, stock age; item detail with a 60-day stock chart, reorder-point working and weekly demand |
| **Purchases** | Arrivals timeline, supplier on-time scores |
| **Sales** | Order pipeline, unpaid invoices by age |
| **Reports** | Three full tabs: Sales (weekday heatmap, margin by category), Stock (ABC chart, aging, turnover, overstock), Purchases (supplier scorecard) |
| **Godowns** | Space used, category mix, in/out, transfer flow |

Formulas are in [Business.md §7](Business.md). The chart rules are in [Design.md §8](Design.md).

Priorities for every feature are in [Features.md](Features.md).

## 6. Core user journeys

**J1. Receive a purchase order**
Purchases → open PO-2041 (Pending) → **Mark as received** → confirm → stock for each line goes up in the selected godown → PO shows Received → movement appears in Stock history and Dashboard activity → any low-stock alert for those items clears.

**J2. Invoice a sale**
Sales → **New sales order** → pick customer and godown → add items (available quantity shown per line) → **Save draft** or **Create invoice** → stock goes down → if an item falls to or below its minimum, it appears in Dashboard low-stock alerts.

**J3. Act on a low-stock alert**
Dashboard → Low stock card → **Reorder** on an item → a new PO opens with the item, its preferred supplier and a suggested quantity already filled in.

**J4. Investigate an item**
Stock → search "pressure cooker" → open item → see quantity per godown, status, and every movement with its source document linked.

**J5. Review the month**
Reports → choose a date range → switch between Stock, Sales and Purchase tabs → export CSV.

**J6. Morning check (owner)**
Dashboard → read the 3 briefing alerts → open the most urgent (an A-class item out of stock) → **Reorder** → back on the Dashboard, the alert is gone.

**J7. Chase a late supplier**
Purchases → the arrivals timeline shows PO-2043 is 2 days late → the supplier is rated *At risk* (40% on time) → open the PO and contact the supplier → the Purchase report suggests ordering glassware 3 days earlier.

**J8. Free up cash**
Reports → Stock → overstocked items (₹2,14,800 at more than 90 days of cover) → pause their reorders, or transfer stock to the godown that sells it.

## 7. Success criteria (for the trial)

| Criterion | How we know |
|---|---|
| Workflow connects | J1–J3 work end to end on the live link, and survive a page refresh |
| Easy to use | A reviewer completes J1 and J2 without instructions in under a minute each |
| Premium feel | Consistent spacing, type and colour; no layout shift; every list has empty and no-results states |
| Search and filter | Every module list has search plus at least one filter |
| Clean code | Domain logic in `lib/domain`, unit-tested; no business rules in components |
| Reviewable | One click resets sample data; README explains decisions |
| Numbers agree | Every figure in Business.md §10.3 appears identically wherever it is shown, checked by a unit test that runs on the seed |
| Charts explain themselves | Every chart has a title, a subtitle on what it measures, a legend for 2+ series, tooltips, and a table view |

## 8. Build plan

The brief suggests about 6 hours. The core workflow (Musts) still fits in that. The analytics layer adds roughly **4–5 hours** and is built in order of impact, so it can stop at any point within the 3-day deadline.

| Block | Time | Output | Priority |
|---|---|---|---|
| 1. Setup | 0:30 | Next.js + Tailwind, design tokens, app shell (sidebar, top bar, mobile tabs) | Must |
| 2. Domain | 1:00 | Types, seed data, pure rule functions, store, unit tests | Must |
| 3. Stock | 0:45 | Item list, filters, item detail with history | Must |
| 4. Purchases | 0:45 | PO list, detail, create, receive | Must |
| 5. Sales | 0:45 | SO list, detail, create, invoice, cancel | Must |
| 6. Dashboard | 0:45 | KPI tiles, needs-reordering list, activity feed | Must |
| 7. Reports | 0:45 | Three report tabs with totals and tables, date range, CSV | Must |
| 8. Polish & ship | 0:45 | Empty/loading states, responsive pass, README, Vercel deploy | Must |
| 9. Analytics selectors | 1:00 | `analytics.ts`: daily rate, cover, reorder point, health, ABC, aging, turnover, supplier scores, receivables aging; tests against §10.3 | Should |
| 10. Chart kit | 0:45 | Sparkline, stacked bar, donut, grouped bars, step line, heatmap, timeline, target bars | Should |
| 11. Rich Dashboard + Stock | 1:15 | Briefing, sparklines, health, cover column, item chart and reorder working | Should |
| 12. Rich Purchases + Reports | 1:15 | Arrivals timeline, supplier scorecard, heatmap, ABC chart, aging, waterfall | Should |
| 13. Godowns + mobile richness | 0:45 | Godown cards, transfer flow, mobile charts | Could |

**Cut order if time runs short:** 13 → waterfall and heatmap → ABC chart → supplier scorecard. The briefing, days of cover and item stock chart stay in, because they show the analytics best for the least effort.

## 9. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Scope creep beyond 6 hours | Strict Must / Should / Could list in Features.md; ship Musts first |
| Browser storage makes data look "stuck" for reviewers | Visible **Reset sample data** action |
| Hydration mismatch from browser-persisted state | Store hydrates on the client; skeletons shown until ready |
| Stock going negative | All stock changes go through one validated function |
| Charts disagree with tables | All figures come from shared selectors; a seed test asserts the reference figures |
| Too many charts make screens noisy | Every chart has to answer a stated question; status colours are reserved; one note per chart at most |
| Analytics push past the deadline | Analytics are Should/Could and come after a working Must build is deployed |

## 10. Future (after the trial)

Real database and API, login and roles, partial receipts, returns, GST-compliant invoices with PDF, barcode scanning, low-stock notifications (WhatsApp or email), demand forecasting with seasonality, automatic reorder suggestions per godown, and a mobile app for godown staff.
