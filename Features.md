# Godown — Features

A user-facing list of what Godown does, with build priority. **Must** ships in the trial no matter what. **Should** ships if the Musts are done. **Could** is a nice touch if time is left over.

The analytics layer (days of cover, reorder-point maths, A/B/C classes, aging, supplier scores and the infographics) is mostly **Should**. It sits on top of the core workflow and can be cut feature by feature without breaking anything.

---

## At a glance

| Module | Must | Should | Could |
|---|---|---|---|
| Dashboard | 4 | 6 | 3 |
| Sales | 6 | 5 | 1 |
| Purchases | 5 | 5 | 1 |
| Stock | 6 | 7 | 1 |
| Reports | 4 | 6 | 2 |
| Godowns & Transfers | — | 4 | 2 |
| Customers & Suppliers | 2 | 2 | — |
| Mobile | 2 | 2 | — |
| Platform & polish | 6 | 5 | 3 |

---

## Dashboard
| Feature | Priority |
|---|---|
| KPI tiles: stock value, sales this month, pending purchases, low/out count | Must |
| Needs-reordering list with stock vs reorder point | Must |
| Recent activity feed linked to source documents | Must |
| Live updates after any action | Must |
| **Briefing strip**: up to 3 plain-language alerts (best-seller out, late PO, overdue money) | Should |
| 8-week **sparkline** on each KPI tile | Should |
| Reorder list ranked by **days of cover**, with "covered by PO" / "at risk" notes | Should |
| One-click **Reorder** from an alert (prefilled PO) | Should |
| **Stock health donut**: Healthy / Overstock / Low / Out | Should |
| Sales vs purchases weekly chart, last 8 weeks | Should |
| Stock-value **waterfall** (opening → purchases → sold → adjustments → today) | Could |
| Value by godown and category, money to collect by age | Could |
| Secondary metrics: turnover, days of inventory, supplier on-time, aged stock; top sellers | Could |

## Sales
| Feature | Priority |
|---|---|
| Sales order list with status tabs and counts | Must |
| Search by order no. or customer; filter by customer, godown, date | Must |
| Create order with item picker showing available stock | Must |
| Automatic subtotal, GST 18% and total | Must |
| Blocks invoicing beyond available stock, with a clear inline message | Must |
| Invoice → Mark paid → (or Cancel) with status timeline | Must |
| Overdue tag and "N days late" based on customer credit days | Should |
| Cancelling an invoice returns stock | Should |
| One-tap fixes on a short line: **Set to N** or **Transfer from other godown** | Should |
| **Order pipeline** (Draft → Awaiting payment → Paid) with average days to pay | Should |
| **Unpaid by age** bar | Should |
| Print-friendly invoice | Could |

## Purchases
| Feature | Priority |
|---|---|
| Purchase order list with status tabs (Pending, Late, Received, Cancelled) | Must |
| Search by PO no. or supplier; filter by supplier, godown, date | Must |
| Create PO with cost defaults from item master | Must |
| **Mark as received** adds stock, with a before → after confirmation | Must |
| Cancel and edit while pending | Must |
| Expected date from supplier lead time; "Late", "Tomorrow", "On time" tags | Should |
| "On order" quantities shown across the app | Should |
| Summary tiles: pending, received this month, on-time rate, late now | Should |
| **Arrivals timeline** for the next 2 weeks | Should |
| **Suppliers on time** bars with a 90% target | Should |
| Receive several POs at once from the list | Could |

## Stock
| Feature | Priority |
|---|---|
| Item list with qty per godown, total, reorder point, health, value | Must |
| Search by name or SKU; filter by category, godown, health | Must |
| Health chips with counts (Healthy / Overstock / Low / Out) | Must |
| Item detail with per-godown quantities | Must |
| Full stock history with links to source documents | Must |
| Status never shown by colour alone (label + icon) | Must |
| **Days of cover** column with risk colouring | Should |
| **A / B / C class** badge and filter | Should |
| Summary cards: value by category, stock age, ABC share | Should |
| **60-day stock-level chart** with reorder band, receipts and projected delivery | Should |
| **Reorder-point working** with a suggested value | Should |
| Weekly demand chart, cost-vs-margin bar, supplier reliability on item detail | Should |
| Stock adjustment with reason; add / edit item | Should |
| Bulk select and export | Could |

## Reports
| Feature | Priority |
|---|---|
| Sales report: totals, GST, margin, top items, top customers | Must |
| Stock report: valuation by category and godown | Must |
| Purchase report: by supplier, received vs pending | Must |
| Shared date-range control with presets | Must |
| CSV export for each report | Should |
| Sales: weekly chart vs last month, **weekday heatmap**, **margin by category** | Should |
| Stock: **aging**, **turnover by category**, overstocked items with suggestions | Should |
| Stock: **ABC chart** (ranked items + running-total line + bands) | Should |
| Purchases: **supplier scorecard** with on-time bars and ratings | Should |
| Computed one-line notes under charts ("Mondays bring in the most…") | Should |
| Stock-value waterfall in Stock report | Could |
| Print view for reports | Could |

## Godowns & Transfers
| Feature | Priority |
|---|---|
| Godown cards with value, units, items under half their minimum | Should |
| **Space used** bar against capacity; category mix bar | Should |
| In / out this month per godown | Should |
| Transfer stock between godowns (two-sided history) | Should |
| **Transfer flow diagram** with units and value each way | Could |
| Computed rebalancing suggestion ("a transfer of 48 units would cover them") | Could |

## Customers & Suppliers
| Feature | Priority |
|---|---|
| Customer and supplier pickers in order forms | Must |
| Seeded directories used across modules | Must |
| Searchable list pages | Should |
| Detail pages with totals, days to pay (customers) or on-time and lead time (suppliers) | Should |

## Mobile
| Feature | Priority |
|---|---|
| Bottom tab bar, 44 px touch targets | Must |
| Stock list as cards with health, bar and godown split | Must |
| Mobile dashboard with briefing, sparkline tiles, health bar, run-out list | Should |
| Mobile item with stock chart and reorder working; receive confirmation as a bottom panel | Should |

## Platform & polish
| Feature | Priority |
|---|---|
| Responsive app shell with collapsible sidebar | Must |
| Data persists across refresh | Must |
| **Reset sample data** for reviewers | Must |
| Empty, no-results and loading (skeleton) states everywhere | Must |
| Toasts and confirmations that state the stock effect | Must |
| Filters stored in the URL | Must |
| Chart tooltips on every mark; text summary and "View as table" for each chart | Should |
| Command palette (`⌘K`) for search and quick actions | Should |
| Keyboard shortcuts: `N` new, `/` search, `Esc` close | Should |
| Unit tests for business rules and analytics | Should |
| README with decisions and walkthrough | Should |
| Dark mode | Could |
| Subtle motion on dialogs, toasts and number changes | Could |
| Guided "Try this" tour (receive PO-2041, invoice SO-1088) | Could |

---

## Demo script for reviewers (put in README)

1. Open **Dashboard**. Read the briefing: *Mixer Grinder* (an A-class item) is out, **PO-2043** is late, and ₹65,490 is overdue. In **Needs reordering**, *Non-stick Tawa* runs out in ~4 days but is covered by **PO-2041**.
2. Go to **Purchases**. See PO-2041 due tomorrow on the arrivals timeline and Lakshmi Glassware at 40% on time. Open **PO-2041 → Mark as received**. Back on the Dashboard, the Tawa alert is gone, stock value has risen, and the activity feed shows the receipt.
3. Go to **Sales → New sales order**, pick *Sharma Home Store* and add 30 × *Steel Tiffin 3-tier*. See the "Only 18 left" warning. Tap **Set to 18**, then **Create invoice**.
4. Back on the **Dashboard**, the tiffin now shows as Out of stock. Click **Reorder** to open a prefilled PO.
5. Open *Non-stick Tawa* in **Stock**: the 60-day chart, why its reorder point is 10 (and why Godown suggests 12), and every movement with its source document.
6. Open **Reports → Stock** for the ABC chart and overstocked items, and **Reports → Purchases** for the supplier scorecard.
