# Godown — Technical Architecture

How Godown is built. The guiding idea: **business rules in pure functions, state in one store, UI as thin as possible.** Behaviour is specified in [Business.md](Business.md).

---

## 1. Stack

| Concern | Choice | Why |
|---|---|---|
| Framework | **Next.js 15** (App Router) | Required; file-based routing, layouts, easy Vercel deploy |
| Language | **TypeScript** (strict) | Safer domain model, self-documenting |
| Styling | **Tailwind CSS v4** | Required; design tokens via `@theme` |
| UI primitives | **shadcn/ui** on **Radix** | Accessible dialogs, menus, popovers; code we own and restyle |
| State | **Zustand** + `persist` middleware | Tiny, no boilerplate, persists to `localStorage` |
| Charts | **Recharts** | Simple, composable, good enough for 3–4 charts |
| Icons | **lucide-react** | Consistent 1.5px stroke set |
| Dates | **date-fns** | Tree-shakeable, simple |
| Toasts | **sonner** | Polished defaults |
| Command palette | **cmdk** | Powers `⌘K` |
| Tests | **Vitest** | Fast unit tests for `lib/domain` |
| Fonts | **Geist Sans / Geist Mono** via `next/font` | No layout shift; tabular numbers |
| Hosting | **Vercel** | Required |

No backend, database or auth. See §6 for why and how to add one later.

## 2. High-level design

```
┌──────────────────────────────────────────────────────────────┐
│  app/ (routes, layouts)          — server components shells  │
│    └── renders client "views"                                │
├──────────────────────────────────────────────────────────────┤
│  components/                                                 │
│    ui/        generic primitives (Button, Badge, DataTable)  │
│    layout/    Sidebar, Topbar, PageHeader, CommandMenu       │
│    <module>/  feature components (SalesForm, LowStockCard)   │
├──────────────────────────────────────────────────────────────┤
│  lib/store/   Zustand store: state + actions                 │
│     actions call ↓ and commit the returned state             │
├──────────────────────────────────────────────────────────────┤
│  lib/domain/  PURE: types, rules, workflows, selectors       │
│     no React, no storage, fully unit-tested                  │
├──────────────────────────────────────────────────────────────┤
│  lib/data/seed.ts   deterministic sample data                │
└──────────────────────────────────────────────────────────────┘
```

**Dependency rule:** arrows point down only. `lib/domain` imports nothing from React, the store or components.

## 3. Folder structure

```
godown/
├── app/
│   ├── layout.tsx                 # fonts, <Toaster/>, html/body
│   ├── globals.css                # Tailwind + design tokens (@theme)
│   └── (app)/
│       ├── layout.tsx             # AppShell: Sidebar + Topbar + StoreHydrator
│       ├── page.tsx               # Dashboard
│       ├── sales/
│       │   ├── page.tsx           # list
│       │   ├── new/page.tsx
│       │   └── [id]/page.tsx      # detail (+ ?edit)
│       ├── purchases/  (same shape)
│       ├── stock/
│       │   ├── page.tsx
│       │   └── [id]/page.tsx      # item detail + history
│       ├── reports/page.tsx       # ?tab=stock|sales|purchases
│       ├── godowns/[[...id]]/page.tsx
│       ├── transfers/page.tsx
│       ├── customers/[[...id]]/page.tsx
│       └── suppliers/[[...id]]/page.tsx
├── components/
│   ├── ui/            button, badge, card, dialog, input, select, tabs,
│   │                  data-table, empty-state, stat-tile, skeleton, ...
│   ├── layout/        app-shell, sidebar, topbar, page-header, command-menu
│   ├── dashboard/     kpi-row, low-stock-card, activity-feed, trend-chart
│   ├── sales/         sales-table, sales-form, sales-status-badge, invoice-print
│   ├── purchases/     purchase-table, purchase-form, receive-dialog
│   ├── stock/         item-table, item-detail, movement-table, adjust-dialog
│   ├── reports/       date-range, stock-report, sales-report, purchase-report
│   └── shared/        line-items-editor, totals-panel, status-timeline,
│                      confirm-dialog, filter-bar
├── lib/
│   ├── domain/
│   │   ├── types.ts         # entities & enums
│   │   ├── stock.ts         # applyMovement, status, totals
│   │   ├── purchases.ts     # create/receive/cancel
│   │   ├── sales.ts         # create/invoice/markPaid/cancel
│   │   ├── transfers.ts     # transfer, adjust
│   │   ├── money.ts         # lineTotal, subtotal, gst, grandTotal
│   │   ├── selectors.ts     # dashboard KPIs, low stock, report aggregates
│   │   ├── result.ts        # Result<T> = { ok: true, state } | { ok: false, error }
│   │   └── __tests__/       # vitest specs
│   ├── store/
│   │   ├── inventory-store.ts
│   │   └── use-hydrated.ts
│   ├── data/seed.ts
│   ├── hooks/use-url-filters.ts
│   └── format.ts            # currency, date, relative time
├── public/logo.svg
└── README.md
```

## 4. Domain layer

### 4.1 State shape

```ts
interface InventoryState {
  items: Record<ID, Item>;
  godowns: Record<ID, Godown>;
  customers: Record<ID, Customer>;
  suppliers: Record<ID, Supplier>;
  stock: Record<ID /*item*/, Record<ID /*godown*/, number>>;
  movements: StockMovement[];      // append-only, newest last
  purchases: Record<ID, PurchaseOrder>;
  sales: Record<ID, SalesOrder>;
  transfers: Record<ID, Transfer>;
  activity: Activity[];            // newest last
  counters: { po: number; so: number; tr: number; mv: number };
}
```

Records keyed by id give O(1) lookups; arrays are used only where order matters.

### 4.2 Workflows are pure

```ts
type Result = { ok: true; state: InventoryState } | { ok: false; error: DomainError };

export function receivePurchase(s: InventoryState, poId: ID, now: Date): Result {
  const po = s.purchases[poId];
  if (!po || po.status !== 'pending') return fail('INVALID_STATUS');

  let next = s;
  for (const line of po.lines) {
    const r = applyMovement(next, {
      itemId: line.itemId, godownId: po.godownId, qty: +line.qty,
      type: 'PURCHASE_IN', ref: { type: 'PO', id: po.id }, at: now,
    });
    if (!r.ok) return r;            // nothing committed — all-or-nothing
    next = r.state;
  }
  next = setPurchase(next, { ...po, status: 'received', receivedAt: now });
  return ok(logActivity(next, { kind: 'po_received', refId: po.id, at: now }));
}
```

Because functions take state and return new state, a failure part-way simply discards `next`. That is how NFR-04 (no half-applied actions) is guaranteed without transactions.

### 4.3 Selectors

Derived values (stock status, KPIs, low-stock list, report aggregates) are computed by pure selectors in `selectors.ts`, never stored. Components use them through the store with `useMemo` or Zustand's `useShallow` to avoid needless re-renders.

## 5. Store layer

```ts
export const useInventory = create<Store>()(
  persist(
    (set, get) => ({
      ...seed(),
      receivePurchase: (id) => commit(set, get, s => domain.receivePurchase(s, id, now())),
      invoiceSale:     (id) => commit(set, get, s => domain.invoiceSale(s, id, now())),
      // ...
      reset: () => set(seed()),
    }),
    { name: 'godown:v1', version: 1, skipHydration: true }
  )
);
```

- `commit()` runs the domain function; on `ok` it calls `set(state)`, on error it returns the error so the UI can show it. Actions return the `Result` so forms can display messages inline.
- **Hydration:** `skipHydration: true` plus a `<StoreHydrator/>` in the app layout that calls `useInventory.persist.rehydrate()` on mount. Until hydrated, pages show skeletons. This avoids server/client mismatch.
- **Versioning:** storage key `godown:v1` with a `version`; bumping it after a data-model change resets stale browser data instead of crashing.
- **Clock:** `now()` reads a fixed reference date offset by real elapsed time, so the seed's "today" (23 Nov 2026) stays meaningful in demos. Isolated in one function so it is easy to switch to real time.

## 6. Why no backend (and how to add one)

The brief asks for sample data and no login. A server with in-memory data would reset whenever a Vercel serverless function cold-starts, which would make the workflow look broken to reviewers. Browser persistence is reliable for a demo and costs no setup.

To move to a real backend later, only the store changes:

1. Add a database (e.g. Postgres via Prisma/Drizzle).
2. Expose the same workflows as **Server Actions** (`receivePurchase(id)`) that load state, call the **same** `lib/domain` function and save in a transaction.
3. Replace Zustand actions with calls to those Server Actions; keep selectors.

Components and domain code stay unchanged — that is the point of the layering.

## 7. Routing and URL state

- Each list reads and writes filters via `useUrlFilters()` (wrapper over `useSearchParams` + `router.replace`), e.g. `/sales?status=overdue&customer=c3`.
- Detail pages use dynamic segments (`/purchases/PO-2041`). Unknown ids render a friendly not-found state.
- Create flows are routes (`/sales/new`) rather than modals because they are long; quick actions (Adjust, Transfer, Receive confirmation) are dialogs.
- `Reorder` navigates to `/purchases/new?item=i12&qty=40` — the form reads its prefill from the URL.

## 8. Components

| Component | Responsibility |
|---|---|
| `DataTable<T>` | Columns config, sorting, row click, sticky header, empty and no-results slots |
| `FilterBar` | Search input + filter selects + "Clear"; bound to URL |
| `LineItemsEditor` | Add/remove lines, item combobox, qty/price inputs, per-line validation message |
| `TotalsPanel` | Subtotal / GST / total, uses `lib/domain/money` |
| `StatusBadge` | Maps a status to colour, icon and label from one config |
| `StatusTimeline` | Created → Invoiced → Paid (or Cancelled) with dates |
| `ConfirmDialog` | Title, stock-effect summary, confirm/cancel |
| `StatTile` | Label, value, delta, link |
| `EmptyState` | Icon, title, text, primary action |

Feature components compose these; they read from the store and call store actions, nothing more.

## 9. Quality

- **TypeScript strict**, `noUncheckedIndexedAccess` on.
- **ESLint** (`next/core-web-vitals`) + **Prettier**.
- **Vitest** specs for: `applyMovement` never negative; receive adds exact quantities; invoice blocked over stock (incl. duplicate lines); cancel invoiced returns stock; paid cannot be cancelled; transfer is two-sided; status thresholds; GST rounding; seed replays to current stock.
- No business logic in components — reviewed by grepping components for direct `stock[` access.

## 10. Performance

- Server component layouts; client components only where interactive.
- `next/font` for Geist (no FOUT/CLS).
- Recharts loaded with `next/dynamic` on Dashboard and Reports only.
- Lists are small (≤ ~200 rows in seed); virtualisation not needed but `DataTable` keeps rows memoised.

## 11. Deployment

1. Push to GitHub (`godown` repo, `main` branch).
2. Import in Vercel → framework auto-detected → deploy. No environment variables needed.
3. Preview deployments per branch; production on `main`.
4. README links the live URL and includes the demo script from [Features.md](Features.md).

## 12. Scripts

```bash
npm run dev       # local dev
npm run build     # production build
npm run lint      # eslint
npm run test      # vitest
```
