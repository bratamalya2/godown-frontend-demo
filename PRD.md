# Godown — Product Requirement Document

| | |
|---|---|
| **Product** | Godown — inventory management for small distributors |
| **Version** | 1.0 (trial build) |
| **Status** | Ready for build |
| **Stack** | Next.js (App Router), TypeScript, Tailwind CSS |
| **Time budget** | ~6 hours of build, delivered within 3 days |
| **Deliverables** | GitHub repository + live Vercel URL |

Related documents: [Business_Requirements.md](Business_Requirements.md) · [Functional.md](Functional.md) · [Features.md](Features.md) · [Business.md](Business.md) · [Architecture.md](Architecture.md) · [Design.md](Design.md)

---

## 1. Summary

Godown is a web app that lets a small trading business see what it has, what it is selling and what it is buying, all in one place. Purchases, sales and stock are connected: receiving a purchase order adds stock, invoicing a sale removes it, and anything that drops below its minimum level shows on the Dashboard straight away.

The goal of this build is a small, well-made product that feels as polished as software from a large company, not a broad but rough one.

## 2. Problem

Small distributors usually track stock in spreadsheets, paper registers or a billing tool that does not talk to their purchase records. As a result:

- Nobody knows the real stock level until someone walks into the godown and counts.
- Items run out because nobody noticed they were low.
- Sales get confirmed for stock that is not there.
- Owners cannot quickly answer "what did we sell this month?" or "what is still on order?".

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
3. **Premium feel** — consistent design system, fast interactions, thoughtful empty, loading and error states.
4. **Clean code** — business rules in pure, testable functions; UI only calls them.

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

## 7. Success criteria (for the trial)

| Criterion | How we know |
|---|---|
| Workflow connects | J1–J3 work end to end on the live link, and survive a page refresh |
| Easy to use | A reviewer completes J1 and J2 without instructions in under a minute each |
| Premium feel | Consistent spacing, type and colour; no layout shift; every list has empty and no-results states |
| Search and filter | Every module list has search plus at least one filter |
| Clean code | Domain logic in `lib/domain`, unit-tested; no business rules in components |
| Reviewable | One click resets sample data; README explains decisions |

## 8. Build plan (~6 hours)

| Block | Time | Output |
|---|---|---|
| 1. Setup | 0:30 | Next.js + Tailwind, design tokens, app shell (sidebar, top bar) |
| 2. Domain | 1:00 | Types, seed data, pure rule functions, store, unit tests |
| 3. Stock | 0:45 | Item list, filters, item detail with history |
| 4. Purchases | 0:45 | PO list, detail, create, receive |
| 5. Sales | 0:45 | SO list, detail, create, invoice, cancel |
| 6. Dashboard | 0:45 | KPI tiles, low-stock card, activity feed, chart |
| 7. Reports | 0:45 | Three report tabs, date range, CSV export |
| 8. Polish & ship | 0:45 | Empty/loading states, responsive pass, README, Vercel deploy |

Godowns view and Transfers fit into blocks 3 and 8 if time allows; they are the first things to drop.

## 9. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Scope creep beyond 6 hours | Strict Must / Should / Could list in Features.md; ship Musts first |
| Browser storage makes data look "stuck" for reviewers | Visible **Reset sample data** action |
| Hydration mismatch from browser-persisted state | Store hydrates on the client; skeletons shown until ready |
| Stock going negative | All stock changes go through one validated function |

## 10. Future (after the trial)

Real database and API, login and roles, partial receipts, returns, GST-compliant invoices with PDF, barcode scanning, notifications for low stock, mobile app for godown staff.
