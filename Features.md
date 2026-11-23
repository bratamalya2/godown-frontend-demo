# Godown — Features

A user-facing list of what Godown does, with build priority. **Must** ships in the trial no matter what. **Should** ships if the Musts are done. **Could** is a nice touch if time is left over.

---

## At a glance

| Module | Must | Should | Could |
|---|---|---|---|
| Dashboard | 4 | 2 | 1 |
| Sales | 6 | 3 | 1 |
| Purchases | 5 | 2 | 1 |
| Stock | 6 | 3 | 1 |
| Reports | 4 | 2 | 1 |
| Godowns & Transfers | — | 3 | — |
| Customers & Suppliers | 2 | 2 | — |
| Platform & polish | 6 | 4 | 3 |

---

## Dashboard
| Feature | Priority |
|---|---|
| KPI tiles: stock value, sales this month, pending POs, low-stock count | Must |
| Low-stock alerts, worst first, with qty vs minimum | Must |
| Recent activity feed linked to source documents | Must |
| Live updates after any action | Must |
| One-click **Reorder** from an alert (prefilled PO) | Should |
| Sales vs purchases chart, last 8 weeks | Should |
| Greeting with today's date and a one-line summary ("3 items need reordering") | Could |

## Sales
| Feature | Priority |
|---|---|
| Sales order list with status tabs and counts | Must |
| Search by order no. or customer; filter by customer, godown, date | Must |
| Create order with item picker showing available stock | Must |
| Automatic subtotal, GST 18% and total | Must |
| Blocks invoicing beyond available stock, with a clear inline message | Must |
| Invoice → Mark paid → (or Cancel) with status timeline | Must |
| Overdue tag based on customer credit days | Should |
| Cancelling an invoice returns stock | Should |
| Print-friendly invoice | Should |
| Duplicate an order | Could |

## Purchases
| Feature | Priority |
|---|---|
| Purchase order list with status tabs (Pending, Received, Cancelled) | Must |
| Search by PO no. or supplier; filter by supplier, godown, date | Must |
| Create PO with cost defaults from item master | Must |
| **Mark as received** adds stock, with confirmation summary | Must |
| Cancel and edit while pending | Must |
| Expected date from supplier lead time; "Late" tag | Should |
| "On order" quantities shown across the app | Should |
| Receive several POs at once from the list | Could |

## Stock
| Feature | Priority |
|---|---|
| Item list with qty per godown, total, min level, status, value | Must |
| Search by name or SKU; filter by category, godown, status | Must |
| Status chips with counts (In / Low / Out) | Must |
| Item detail with per-godown quantities | Must |
| Full stock history with links to source documents | Must |
| Status never shown by colour alone (label + icon) | Must |
| Qty-vs-minimum bar in each row | Should |
| Stock adjustment with reason | Should |
| Add / edit item | Should |
| Bulk select and export | Could |

## Reports
| Feature | Priority |
|---|---|
| Stock report: valuation by category and godown | Must |
| Sales report: totals, GST, top items, top customers | Must |
| Purchase report: by supplier, received vs pending | Must |
| Shared date-range control with presets | Must |
| CSV export for each report | Should |
| Gross margin and outstanding/overdue in sales report | Should |
| Print view for reports | Could |

## Godowns & Transfers
| Feature | Priority |
|---|---|
| Godown cards with units, value and low-stock count | Should |
| Stock list per godown | Should |
| Transfer stock between godowns (two-sided history) | Should |

## Customers & Suppliers
| Feature | Priority |
|---|---|
| Customer and supplier pickers in order forms | Must |
| Seeded directories used across modules | Must |
| Searchable list pages | Should |
| Detail page with totals and linked orders | Should |

## Platform & polish
| Feature | Priority |
|---|---|
| Responsive app shell with collapsible sidebar | Must |
| Data persists across refresh | Must |
| **Reset sample data** for reviewers | Must |
| Empty, no-results and loading (skeleton) states everywhere | Must |
| Toasts and confirmations that state the stock effect | Must |
| Filters stored in the URL | Must |
| Command palette (`⌘K`) for search and quick actions | Should |
| Keyboard shortcuts: `N` new, `/` search, `Esc` close | Should |
| Unit tests for business rules | Should |
| README with decisions and walkthrough | Should |
| Dark mode | Could |
| Subtle motion on dialogs, toasts and number changes | Could |
| Guided "Try this" tour (receive PO-2041, invoice SO-1088) | Could |

---

## Demo script for reviewers (put in README)

1. Open **Dashboard** — note *Non-stick Tawa 28cm* in Low stock and **PO-2041** pending.
2. Go to **Purchases → PO-2041 → Mark as received**. Return to Dashboard: the Tawa alert is gone, stock value rose, activity shows the receipt.
3. Go to **Sales → New sales order**, pick *Sharma Home Store*, add 30 × *Steel Tiffin 3-tier*. See the "Only 18 left" warning. Reduce to 18 and **Create invoice**.
4. Back on **Dashboard**: the tiffin now shows as Out of stock; click **Reorder** to open a prefilled PO.
5. Open the item in **Stock** to see each movement with its source document.
