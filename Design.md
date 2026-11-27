# Godown — Design System

The visual and interaction language for Godown. Tokens are defined once in `app/globals.css` with Tailwind v4 `@theme` and used everywhere through utility classes. If a value is not in this document, it should not be in the UI.

---

## 1. Principles

1. **Calm by default, loud only for problems.** The interface is mostly neutral; colour is reserved for status and the one primary action per screen.
2. **Numbers first.** Quantities and money are the content. They get tabular figures, right alignment and room to breathe.
3. **Always show the consequence.** Any action that changes stock says what will happen before it happens ("Adds 120 units to Bhiwandi").
4. **One obvious next step.** Every screen has a single primary button; everything else is secondary or in a menu.
5. **Nothing is ever blank.** Every list has an empty, loading and no-results state.

## 2. Brand

- **Name:** Godown
- **Mark:** a rounded tile in teal with a gabled roof over three shelves; the shortest shelf is amber — a quiet nod to low stock.
- **Files:** `logo.png` (full lockup, transparent), `public/logo.svg`. Use the mark alone at ≤ 32 px (sidebar collapsed, favicon).
- **Clear space:** at least half the mark's height on all sides. Don't recolour, stretch or add effects.

## 3. Colour

### 3.1 Brand

| Token | Hex | Use |
|---|---|---|
| `brand-50` | `#F0FDFA` | Selected row, active nav background |
| `brand-100` | `#CCFBF1` | Subtle highlights |
| `brand-500` | `#14B8A6` | Logo gradient start, focus ring |
| `brand-600` | `#0D9488` | Icons, active nav indicator, chart series (non-text only: 3.7:1 on white) |
| `brand-700` | `#0F766E` | Primary button, links, logo gradient end (5.5:1 with white) |
| `brand-800` | `#115E59` | Primary hover / pressed |
| `accent-300` | `#FCD34D` | Logo shelf, rare highlight only |

### 3.2 Neutrals (ink scale)

| Token | Hex | Use |
|---|---|---|
| `ink-950` | `#0B1220` | Headings, key numbers |
| `ink-700` | `#334155` | Body text |
| `ink-500` | `#64748B` | Secondary text, labels |
| `ink-400` | `#94A3B8` | Placeholder and disabled text only (never for content) |
| `ink-200` | `#E2E8F0` | Borders, dividers |
| `ink-100` | `#F1F5F9` | Table header, hover row |
| `ink-50` | `#F8FAFC` | App background |
| `white` | `#FFFFFF` | Cards, inputs, sidebar |

### 3.3 Status

Each status has a text, background and border shade. Status is **always** shown with a label and icon too, never colour alone.

| Status | Text | Bg | Used for |
|---|---|---|---|
| Success | `#15803D` | `#F0FDF4` | Healthy, Received, Paid, On time |
| Warning | `#B45309` | `#FFFBEB` | Low stock, Pending, Late |
| Danger | `#BE123C` | `#FFF1F2` | Out of stock, Overdue, errors |
| Info | `#1D4ED8` | `#EFF6FF` | Invoiced, Overstock, Transfers |
| Neutral | `#475569` | `#F1F5F9` | Draft, Cancelled |

### 3.4 Charts

Chart colours have their own rules. See **§8 Data visualisation**.

All text/background pairs meet **WCAG AA** (4.5:1 for text, 3:1 for UI elements and large text).

## 4. Typography

**Geist Sans** for UI, **Geist Mono** for SKUs and document numbers. All numbers use `font-variant-numeric: tabular-nums` (`tabular-nums` utility).

| Token | Size / line | Weight | Use |
|---|---|---|---|
| `display` | 30 / 36 | 600, tracking −0.02em | KPI values |
| `h1` | 24 / 32 | 600, tracking −0.01em | Page titles |
| `h2` | 18 / 28 | 600 | Card and section titles |
| `h3` | 15 / 22 | 600 | Sub-sections, dialog titles |
| `body` | 14 / 20 | 400 | Default text, table cells |
| `body-strong` | 14 / 20 | 500 | Names in tables, buttons |
| `small` | 13 / 18 | 400 | Secondary info, helper text |
| `caption` | 12 / 16 | 500, uppercase, tracking 0.04em | Table headers, labels on KPI tiles |
| `mono` | 13 / 18 | 500 | `SO-1087`, `GD-CW-014` |

Rules: one `h1` per page; sentence case everywhere (not Title Case); no text below 12 px.

## 5. Spacing, layout and shape

- **Base unit 4 px.** Allowed steps: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64.
- **Layout:** sidebar 240 px (collapsed 64 px); top bar 56 px; content max-width 1280 px, padding 32 px (24 px on tablet, 16 px on mobile).
- **Grid:** 12 columns, 24 px gutter. Dashboard: 4 KPI tiles in a row → 2×2 under 1024 px → 1 column under 640 px.
- **Card padding:** 20 px; gap between cards 24 px.
- **Table row height:** 52 px default, 40 px compact (Reports).

| Radius token | Value | Use |
|---|---|---|
| `radius-sm` | 6 px | Badges, inputs' inner elements |
| `radius-md` | 8 px | Buttons, inputs |
| `radius-lg` | 12 px | Cards, dialogs, popovers |
| `radius-full` | 9999 px | Avatars, status dots, chips |

| Shadow | Value | Use |
|---|---|---|
| `shadow-xs` | `0 1px 2px rgb(15 23 42 / 0.05)` | Cards (with 1 px `ink-200` border) |
| `shadow-md` | `0 4px 12px rgb(15 23 42 / 0.08)` | Popovers, dropdowns |
| `shadow-lg` | `0 16px 40px rgb(15 23 42 / 0.16)` | Dialogs, command palette |

Borders do most of the work; shadows stay subtle.

## 6. Iconography

lucide-react, 1.5 px stroke. 16 px in tables, buttons and badges; 20 px in nav; 24 px in empty states (inside a 48 px tinted circle).

| Concept | Icon |
|---|---|
| Dashboard | `LayoutDashboard` |
| Sales | `ReceiptText` |
| Purchases | `ShoppingCart` |
| Stock | `Boxes` |
| Reports | `BarChart3` |
| Godowns | `Warehouse` |
| Transfers | `ArrowLeftRight` |
| Customers | `Users` |
| Suppliers | `Truck` |
| Healthy / Overstock / Low / Out | `CircleCheck` / `Package` / `TriangleAlert` / `CircleX` |
| Late / Overdue | `Clock` |
| Trend up | `TrendingUp` |

## 7. Components

### Buttons
| Variant | Style | Use |
|---|---|---|
| Primary | `brand-700` bg, white text; hover `brand-800` | One per screen |
| Secondary | white bg, `ink-200` border, `ink-950` text; hover `ink-50` | Other actions |
| Ghost | transparent; hover `ink-100` | Toolbar, table row actions |
| Danger | `#BE123C` bg, white text | Confirm destructive action only |

Sizes: `sm` 32 px, `md` 36 px (default), `lg` 40 px. Icon + label gap 8 px. Loading state replaces icon with a spinner and keeps width.

### Inputs
36 px height, `radius-md`, `ink-200` border, white bg. Focus: 2 px `brand-500` ring with 2 px offset. Error: danger border + message below in `small`. Labels above the field, always visible. Number inputs right-aligned.

### Badge (status)
22 px height, `radius-full`, 12 px medium text, 6 px dot or 14 px icon + label. Colours from §3.3. Example: `● Low stock`.

### Stat tile
White card. `caption` label → `display` value → `small` delta ("▲ 12.4% vs last month", success/danger colour). Whole tile is a link with hover border `brand-700`.

### Data table
Sticky header (`ink-50` bg, `caption` text). Rows 52 px, hover `ink-50`, clickable rows show a chevron on hover. Numbers right-aligned. First column: primary text + secondary line (e.g. name + SKU). Row actions in a ghost `…` menu. Footer: "Showing 12 of 24".

### Filter bar
Search input (left, 280 px, `/` shortcut hint) → filter dropdowns → status chips or tabs with counts → "Clear filters" link appears when any filter is active.

### Dialogs
Max width 480 px (forms 560 px), `radius-lg`, `shadow-lg`, backdrop `ink-950` at 40%. Title (`h3`), body, footer with Cancel (secondary) and confirm (primary/danger) right-aligned. Stock-changing confirmations include a summary box listing the effect.

### Empty state
Centered in the card: tinted icon circle, `h3` title, one-line `small` description, primary button. E.g. *"No purchase orders yet — Create your first PO to start receiving stock."*

### Skeletons
Match the final layout (tile shapes, table rows), `ink-100` with a slow shimmer. Never show a spinner for page loads.

### Toasts
Bottom-right, white, `shadow-md`, icon by type, 4 s auto-dismiss; include a link when relevant ("Received PO-2041 · View stock").

### Stock level bar
6 px tall, `radius-full`, `ink-100` track. Fill width = qty / (reorder point × 2), capped at 100%; colour by health. A 1 px `ink-400` tick at 50% marks the reorder point.

### Cover bar
4 px tall, under "N days" in the Cover column. Scale 0–60 days. Colour: < 8 days danger, < 15 days warning, > 90 days info (overstock), otherwise success.

### Class badge (ABC)
**A**: solid `brand-700` with white text. **B**: neutral badge. **C**: `ink-50` with an `ink-200` border and `ink-500` text. The letter is always shown.

### Briefing strip
One bordered card split into up to 3 equal cells with 1 px dividers. Each cell has a 36 px tinted icon square (danger, warning or info), a bold 14 px headline that states the problem, and one 13 px sentence giving the number and the consequence. The whole cell is a link. On mobile only the top alert shows, with "1 of 3".

### Insight note
Sits under a chart. `radius-lg` box, 12–14 px padding, tinted by tone (info blue, warning amber, success green), 13/19 text, at most 2 sentences, key figure in bold. At most one per chart.

## 8. Data visualisation

Charts follow one rule: **each chart answers a question the user has.** The question goes in the subtitle ("How long stock has waited"), and the chart shows the answer.

### 8.1 Picking the form

| Question | Form | Where |
|---|---|---|
| Is it going up or down? | **Sparkline** (8 points, last point dotted), no axes | KPI tiles |
| How is the total split? | **100% stacked bar** with 2 px gaps + legend showing ₹ and % | Value by category/godown, aging, receivables, spend |
| How many items are in each state? | **Donut** (≤ 4 segments) with the total in the centre | Stock health |
| What changed between two totals? | **Waterfall**, with the value on every bar and the axis start stated | Stock-value change |
| How do two series compare each week? | **Grouped bars**, 2 series max | Sales vs purchases |
| How has a level moved over time? | **Step line** with a reorder-point band and event markers; a dashed segment for projections | Item stock level |
| When does it happen? | **Heatmap** (weekday × week), one-hue ramp, value printed in every cell | Sales by weekday |
| Which few items matter most? | **Pareto**: ranked bars + running-total line + 70% reference + A/B/C bands | ABC analysis |
| Who is meeting the target? | **Target bars**: one bar per row with a 2 px `ink-950` target tick and the value on the right | Supplier on-time, turnover, margin |
| What's coming and when? | **Timeline**: day grid, "Today" line, one marker per PO | Arrivals |
| Where did stock move? | **Flow**: two godown boxes, arrows sized by units | Transfers |
| Just one number? | **Stat tile**, not a chart | KPIs |

Never: dual y-axes, 3D, pie charts with more than 4 slices, a chart that only repeats a single number.

### 8.2 Colour

Colour comes **after** the form, and each colour has one job.

**Categorical** (identity, e.g. category). Fixed order, never cycled, never reassigned by rank:

| Slot | Category | Hex |
|---|---|---|
| 1 | Cookware | `#0D9488` |
| 2 | Appliances | `#F47230` |
| 3 | Storage | `#6366F1` |
| 4 | Tableware | `#EE7FAC` |
| 5 | Cleaning | `#257DE0` |

Stacked bars always draw categories in this order, so this exact order was run through a colour-blind safety validator. It passed the lightness band, chroma floor, adjacent-pair colour-blind separation (worst ΔE 11.0) and normal-vision separation (worst 26.9). An earlier order placed indigo next to blue and **failed** (ΔE 8.0 even for full colour vision), so do not reorder the slots without re-running the check. Slots 2 and 4 (orange, pink) are below 3:1 contrast on white, so any chart using them **must also print its values** (legend with ₹ and %, or labels).

**Godowns:** Bhiwandi `#0D9488`, Andheri `#6366F1`, everywhere, including card top borders.

**Series:** Sales `#0D9488`, Purchases `#6366F1`, previous period `#CBD5E1`.

**Sequential** (magnitude: heatmap, ABC bands) is one hue only, teal, light → dark: `#F0FDFA` `#CCFBF1` `#99F6E4` `#5EEAD4` `#2DD4BF` `#0F766E`. Cells in the darkest step use white text; all others use ink.

**Status is reserved.** Green `#16A34A`, amber `#F59E0B`, rose `#E11D48` and blue `#2563EB` are used **only** for health, lateness and risk (Healthy / Low / Out / Overstock, on time / late). They are never used as "series 4". In charts they always appear with an icon and label (badges, legends) and never carry meaning alone.

**Text never takes series colours.** Values and labels use the ink scale; the coloured mark next to them carries identity.

### 8.3 Anatomy

- **Card:** `h2` title → 13 px `ink-500` subtitle (what is measured, units, period) → legend (if 2+ series) → chart → optional insight note.
- **Marks:** bars ≤ 22 px wide with 4 px rounded tops, anchored to the baseline; stacked segments 2 px apart; lines 2 px; markers ≥ 10 px with a 2 px white ring.
- **Axes and grid:** 12 px `ink-500` labels; dashed `ink-200` gridlines, solid baseline; at most 3 y-axis labels. Show only the labels the chart needs.
- **Direct labels:** use them where they fit (waterfall values, heatmap cells, target-bar values). Never put a number on every point of a line.
- **Legends:** always present for 2+ series. Swatches are 10 px with radius 3 px. Legends for split bars show value and % in tabular figures.
- **Money:** chart axes and tiles may use lakh short form (₹2.5L); tooltips and tables use full figures.

### 8.4 Interaction and access

- **Hover and focus:** every bar, segment, cell and marker shows a tooltip with label, exact value and period (e.g. "Sales, week of 16 Nov: ₹221K"). Hit areas are larger than the mark. Lines get a crosshair.
- **Text alternative:** every chart has an `aria-label` that states the takeaway, not just "chart", plus a **View as table** toggle in its card.
- **Colour-blind and print:** status is never colour alone, and categorical charts print values. Forced-colours mode falls back to borders and labels.
- **Motion:** bars grow in for 300 ms on first view only; none with `prefers-reduced-motion`.

### 8.5 Chart tokens

```css
@theme {
  --color-chart-1: #0D9488; /* Cookware · Bhiwandi · Sales */
  --color-chart-2: #F47230; /* Appliances */
  --color-chart-3: #6366F1; /* Storage · Andheri · Purchases */
  --color-chart-4: #EE7FAC; /* Tableware */
  --color-chart-5: #257DE0; /* Cleaning */
  --color-chart-prev: #CBD5E1;
  --color-seq-1: #F0FDFA; --color-seq-2: #CCFBF1; --color-seq-3: #99F6E4;
  --color-seq-4: #5EEAD4; --color-seq-5: #2DD4BF; --color-seq-6: #0F766E;
  --color-status-good: #16A34A; --color-status-warn: #F59E0B;
  --color-status-bad: #E11D48;  --color-status-info: #2563EB;
}
```

## 9. Patterns

- **Page header:** breadcrumb (detail pages) → `h1` + count → primary action on the right.
- **List → detail:** clicking a row opens a full detail page; back link returns with filters intact (URL state).
- **Forms:** two-column header fields, full-width line-items editor, sticky totals panel on the right (desktop) or bottom (mobile). Primary action bottom-right, sticky footer on long forms.
- **Destructive actions:** require confirmation; text states exactly what changes.
- **Inline validation:** on blur and on submit; never block typing.
- **Dates:** "23 Nov 2026"; relative ("2h ago") only in activity feeds, with the full date on hover.
- **Tell, then show:** lead with the conclusion in words (briefing, insight note, "~4 days"), then the chart that backs it up.
- **Every number links:** a KPI, alert or chart segment opens the filtered list behind it.
- **Money:** "₹1,24,500.00" in documents; "₹1.25L" allowed only in KPI tiles and chart axes.

## 10. Motion

| Interaction | Duration | Easing |
|---|---|---|
| Hover, focus colour | 120 ms | ease-out |
| Dropdown, popover | 150 ms | ease-out, fade + 4 px slide |
| Dialog | 200 ms | ease-out, fade + scale 0.98→1 |
| Toast | 250 ms | spring-like ease-out |
| KPI value change | 400 ms | count-up |

Honour `prefers-reduced-motion`: disable slides, scales and count-ups.

## 11. Accessibility

- AA contrast for all text; focus ring visible on every interactive element.
- Full keyboard path: Tab order follows layout; `Esc` closes overlays; `⌘K` opens command palette; `/` focuses search.
- Dialogs trap focus and return it to the trigger.
- Tables use proper `<table>`, `<th scope>`; sortable headers expose `aria-sort`.
- Icons-only buttons have `aria-label`; status badges include text.
- Hit targets ≥ 32 × 32 px (≥ 44 px on touch).

## 12. Voice and microcopy

Plain, short, specific. Use verbs on buttons ("Mark as received", not "Submit"). Say what happened ("Invoice SO-1087 created"), not "Success!". Errors say what to do next ("Only 6 left in Bhiwandi. Reduce the quantity or transfer stock."). Insights state a fact, then a consequence or action ("Lakshmi Glassware is on time 40% of the time. Order glassware 3 days earlier."), and never use hype.

## 13. Tailwind tokens (excerpt)

```css
@import "tailwindcss";

@theme {
  --font-sans: var(--font-geist-sans);
  --font-mono: var(--font-geist-mono);

  --color-brand-50:  #F0FDFA;
  --color-brand-100: #CCFBF1;
  --color-brand-500: #14B8A6;
  --color-brand-600: #0D9488;
  --color-brand-700: #0F766E;
  --color-brand-800: #115E59;
  --color-accent-300: #FCD34D;

  --color-ink-50:  #F8FAFC;
  --color-ink-100: #F1F5F9;
  --color-ink-200: #E2E8F0;
  --color-ink-400: #94A3B8;
  --color-ink-500: #64748B;
  --color-ink-700: #334155;
  --color-ink-950: #0B1220;

  --color-success: #15803D; --color-success-bg: #F0FDF4;
  --color-warning: #B45309; --color-warning-bg: #FFFBEB;
  --color-danger:  #BE123C; --color-danger-bg:  #FFF1F2;
  --color-info:    #1D4ED8; --color-info-bg:    #EFF6FF;

  --radius-sm: 6px;
  --radius-md: 8px;
  --radius-lg: 12px;

  --shadow-xs: 0 1px 2px rgb(15 23 42 / 0.05);
  --shadow-md: 0 4px 12px rgb(15 23 42 / 0.08);
  --shadow-lg: 0 16px 40px rgb(15 23 42 / 0.16);
}
```
