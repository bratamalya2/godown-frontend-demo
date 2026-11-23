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
| Success | `#15803D` | `#F0FDF4` | In stock, Received, Paid |
| Warning | `#B45309` | `#FFFBEB` | Low stock, Pending, Late |
| Danger | `#BE123C` | `#FFF1F2` | Out of stock, Overdue, errors |
| Info | `#1D4ED8` | `#EFF6FF` | Invoiced, Transfers |
| Neutral | `#475569` | `#F1F5F9` | Draft, Cancelled |

### 3.4 Charts

Sales `#0D9488` (brand-600), Purchases `#6366F1`, comparison/previous period `#CBD5E1`. Max three series per chart.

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
| In stock / Low / Out | `CircleCheck` / `TriangleAlert` / `CircleX` |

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
6 px tall, `radius-full`, `ink-100` track. Fill width = qty / (minLevel × 2), capped at 100%; colour by status. A 1 px tick marks the minimum level.

## 8. Patterns

- **Page header:** breadcrumb (detail pages) → `h1` + count → primary action on the right.
- **List → detail:** clicking a row opens a full detail page; back link returns with filters intact (URL state).
- **Forms:** two-column header fields, full-width line-items editor, sticky totals panel on the right (desktop) or bottom (mobile). Primary action bottom-right, sticky footer on long forms.
- **Destructive actions:** require confirmation; text states exactly what changes.
- **Inline validation:** on blur and on submit; never block typing.
- **Dates:** "23 Nov 2026"; relative ("2h ago") only in activity feeds, with the full date on hover.
- **Money:** "₹1,24,500.00" in documents; "₹1.25L" allowed only in KPI tiles and chart axes.

## 9. Motion

| Interaction | Duration | Easing |
|---|---|---|
| Hover, focus colour | 120 ms | ease-out |
| Dropdown, popover | 150 ms | ease-out, fade + 4 px slide |
| Dialog | 200 ms | ease-out, fade + scale 0.98→1 |
| Toast | 250 ms | spring-like ease-out |
| KPI value change | 400 ms | count-up |

Honour `prefers-reduced-motion`: disable slides, scales and count-ups.

## 10. Accessibility

- AA contrast for all text; focus ring visible on every interactive element.
- Full keyboard path: Tab order follows layout; `Esc` closes overlays; `⌘K` opens command palette; `/` focuses search.
- Dialogs trap focus and return it to the trigger.
- Tables use proper `<table>`, `<th scope>`; sortable headers expose `aria-sort`.
- Icons-only buttons have `aria-label`; status badges include text.
- Hit targets ≥ 32 × 32 px (≥ 44 px on touch).

## 11. Voice and microcopy

Plain, short, specific. Use verbs on buttons ("Mark as received", not "Submit"). Say what happened ("Invoice SO-1087 created"), not "Success!". Errors say what to do next ("Only 6 left in Bhiwandi. Reduce the quantity or transfer stock.").

## 12. Tailwind tokens (excerpt)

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
