# Godown

Inventory management for a small home & kitchenware distributor with two godowns (Bhiwandi and Andheri). Purchases, sales and stock are connected: receiving a purchase order adds stock, invoicing a sale removes it, and anything at or below its minimum level shows on the Dashboard straight away.

Built with **Next.js 15 (App Router) · TypeScript (strict) · Tailwind CSS v4**. No login and no backend. Sample data lives in your browser.

> Live demo: _add your Vercel URL here_

## Try it in a minute (demo script)

The sample business's "today" is **Monday, 23 Nov 2026**.

1. **Dashboard.** *Non-stick Tawa 28cm* is Low (4 / 10) with 40 on order in **PO-2041**. PO-2043 is late.
2. **Sales → New sales order.**
   - Pick *Sharma Home Store* and add **30 × Steel Tiffin 3-tier**.
   - The line shows *"Only 18 left in Bhiwandi. Reduce the quantity or transfer stock."* and **Create invoice** is disabled.
   - Click **Set to 18**, then **Create invoice**.
3. **Dashboard.** The tiffin is now **Out of stock**, with 30 on order through PO-2041.
4. **Purchases → PO-2041 → Mark as received.**
   - The confirmation shows each item's Bhiwandi stock before → after.
   - Back on the Dashboard, the Tawa and tiffin alerts are gone, stock value has gone up, and the activity feed shows the receipt.
5. **Dashboard → Reorder 16** on *Mixer Grinder 750W* opens a purchase order already filled in with the preferred supplier (Voltline Appliances), the Bhiwandi godown and the suggested quantity.
6. **Stock → Non-stick Tawa 28cm** shows every movement, each linked to its source document (SO, PO or TR).

**Reset sample data** (in the sidebar card, the avatar menu, or *More* on mobile) restores everything exactly.

> This order differs from the original brief on purpose. The mockups put 30 tiffins on PO-2041, so receiving it first would leave 48 in stock and the "Only 18 left" warning would never appear. Selling first keeps the mockup data intact and still shows every rule.

## What's included

| Module | Highlights |
|---|---|
| **Dashboard** | KPI tiles (stock value, sales MTD vs the same days last month, pending POs incl. late, low/out). Low-stock alerts sorted worst first, with Reorder or View PO. Activity feed linked to documents. 8-week sales vs purchases chart. |
| **Sales** | Status tabs with counts (Draft, Invoiced, Overdue, Paid, Cancelled) and summary tiles. Search and filters (customer, godown, date). Item picker showing available stock. Inline S1 check with "Set to N" or "Transfer from …". Draft → Invoice → Paid, or Cancel (returns stock if invoiced). Status timeline, print-ready GST invoice, Duplicate. |
| **Purchases** | Tabs (Pending, Late, Received, Cancelled). Expected date from supplier lead time and a Late tag. Prefill from Reorder (`?item=&qty=`). Mark as received with a before → after summary. Edit or cancel while pending. |
| **Stock** | Quantity per godown, total vs minimum bar, on order, status label and icon, value. Item detail with pricing, margin, supplier, last purchase, and a filterable history with CSV export. Adjust (reason required), Transfer, Add/Edit item (unique SKU). |
| **Reports** | Stock, Sales and Purchases tabs with one shared date range (This month, Last month, Last 30 days, Custom). Valuation by category and godown. Net sales, GST, gross margin, outstanding/overdue, weekly chart vs the previous period, top items and customers. Purchases by supplier and late POs. CSV export and print for each. |
| **Godowns · Transfers · Customers · Suppliers** | Godown cards and per-godown stock. Two-sided transfer list. Directories with totals and linked orders. |
| **Platform** | Responsive shell: sidebar → icon rail → bottom tab bar on mobile. Dialogs become bottom sheets on mobile. ⌘K / Ctrl K palette. Shortcuts: `N` new, `/` search, `?` help, `Esc` close. Filters kept in the URL. Global godown switcher. Skeleton, empty and no-results states. Toasts that name the stock effect. A landing page at `/`. |

## Architecture

```
app/                 routes (thin server shells) — landing at /, app under (app)/
components/          ui primitives · layout · feature views per module
lib/domain/          PURE business rules — no React, no storage, unit-tested
lib/store/           Zustand store (+ persist to localStorage) calling the domain
lib/data/seed.ts     deterministic sample data
```

- **Golden rule:** stock only changes through `applyMovement()` (`lib/domain/stock.ts`). It refuses anything that would go below zero, writes an append-only movement with `balanceAfter`, and logs "goes low" only when an item drops from In stock to Low or Out.
- **All-or-nothing:** workflows take state and return a new state or an error. A failure partway through simply discards the work in progress, so nothing is ever half-applied (NFR-04).
- **The UI never touches stock.** Store actions call the domain function and commit only on `ok`.
- **Derived values** (status, KPIs, overdue, late, on order, report aggregates) are computed by selectors and never stored.
- **Clock:** `lib/domain/clock.ts` starts at 23 Nov 2026 09:30 IST and advances with real elapsed time. Change one function to switch to real time.
- **Dates** are computed in IST, so month boundaries and due dates don't depend on the viewer's timezone.

### The seed is honest

`lib/data/seed.ts` runs about two months of real documents through the actual domain functions, so every movement, balance and activity entry is genuine. Opening balances are worked out backwards from the target current stock, so the replay lands exactly on the mockup figures:

- 24 items, 1,186 units, ₹18,42,650 at cost
- November invoiced ₹6,84,920, up 12.4% on the same days in October
- 3 pending POs worth ₹2.02L, one of them late
- 3 Low and 1 Out of stock
- 2 drafts and 2 overdue invoices
- the Tawa's exact history

Unit tests assert all of this.

## Decisions and trade-offs

- **No backend.** In-memory serverless data would reset on every cold start. Browser persistence is reliable for a demo. To add a database, expose the same `lib/domain` workflows as Server Actions. Components and domain code stay unchanged (see `Architecture.md` §6).
- **Mockups win over the docs where they differ:**
  - a bottom tab bar on mobile instead of a drawer
  - reset in a sidebar card
  - a 60 px top bar with notifications
  - the godown switcher
  - extra fields: customer reference, invoice notes and PO notes
- **Godown switcher** scopes the Dashboard figures and pre-sets the godown filter on lists and new orders. Low-stock status stays global, because minimum levels are set per item across all godowns.
- **Charts are plain CSS bars** matching the mockups. This drops Recharts and keeps the first load at about 145 kB.
- **Filters live in the URL**, so views can be shared and survive a refresh. `godown=*` means "all godowns" even while a scope is set.

## Scripts

```bash
npm install
npm run dev     # http://localhost:3000
npm run build   # production build
npm run lint    # ESLint (next/core-web-vitals + typescript)
npm run test    # Vitest — domain rules + seed integrity
```

Optional environment variables:

- `NEXT_PUBLIC_REPO_URL` shows the Docs and GitHub links on the landing page.
- `NEXT_PUBLIC_SITE_URL` sets the canonical and OG base URL. On Vercel it defaults to the production domain.

## Deploy

Push to GitHub, import the repo in Vercel, and deploy. The framework is detected automatically and no environment variables are required.

## Docs

The product specs are in the repo root: [PRD](PRD.md) · [Business requirements](Business_Requirements.md) · [Functional](Functional.md) · [Features](Features.md) · [Business logic](Business.md) · [Architecture](Architecture.md) · [Design](Design.md).
