---
name: "Schedule Swap — Swiss Academic Ledger"
description: "Direction A: a crisp, desktop-first ledger for arranging cover and period swaps; implemented in the root app (index.html, css/app.css, js/ renderers)."
spec: "docs/DESIGN-SPEC-swiss-ledger.md"
colors:
  ground: "#F5F7FA"
  surface: "#FFFFFF"
  surface-sub: "#F9FAFC"
  surface-hover: "#F1F5F9"
  ink: "#0F172A"
  ink-2: "#334155"
  ink-3: "#64748B"
  ink-4: "#94A3B8"
  rule: "#DCE2EA"
  rule-strong: "#B8C4D4"
  rule-dark: "#0F172A"
  accent: "#1B4378"
  accent-hover: "#13325C"
  accent-tint: "#EDF3FA"
  accent-rule: "#B6CBE6"
  ok: "#15663C"
  ok-tint: "#ECF7F0"
  ok-rule: "#A9D9BD"
  warn: "#9A4E0B"
  warn-tint: "#FEF6EC"
  warn-rule: "#E8C79B"
  wait: "#1D4E89"
  wait-tint: "#EEF4FC"
  wait-rule: "#B3CBE8"
  bad: "#A62626"
  bad-tint: "#FDF1F0"
  bad-rule: "#E6B5B2"
typography:
  screen:
    fontFamily: "IBM Plex Sans Thai, Sukhumvit Set, Leelawadee UI, Thonburi, system-ui, sans-serif"
    fontSize: "14.5px"
    lineHeight: 1.5
  page-title:
    fontSize: "22px"
    fontWeight: 700
    letterSpacing: "-0.02em"
  section-title:
    fontSize: "15px"
    fontWeight: 700
  table:
    fontSize: "13.5px"
  helper:
    fontSize: "12.5px"
  numerals:
    fontFamily: "IBM Plex Mono, ui-monospace, Menlo, Consolas, monospace"
    fontVariantNumeric: "tabular-nums"
  paper:
    fontFamily: "TH Sarabun New, Sarabun, Thonburi, serif"
rounded:
  xs: "2px"
  sm: "4px"
metrics:
  topbar: "48px"
  plan-rail: "264px"
  pick-inspector: "440px"
  subs-summary: "320px"
  form-controls: "420px"
components:
  button:
    height: "34px"
    rounded: "{rounded.sm}"
    border: "1px solid {colors.rule-strong}"
  button-sm:
    height: "28px"
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "#FFFFFF"
  input:
    height: "32px"
    rounded: "{rounded.sm}"
    border: "1px solid {colors.rule-strong}"
  segmented:
    border: "1px solid {colors.rule-strong}"
    divider: "1px solid {colors.rule}"
    selected: "{colors.accent} fill, white text"
  status-dot:
    size: "7px"
    rounded: "1px"
  dialog:
    border: "1px solid {colors.rule-strong}"
    rounded: "{rounded.sm}"
    shadow: "0 16px 40px rgba(15,23,42,.16)"
---

# Design System: Schedule Swap — Swiss Academic Ledger

## Overview

**Creative North Star: "Swiss Academic Ledger"** — an operational timetable tool with the sharpness of a printed Swiss school ledger (references: Notion Calendar, Linear, Float, offset-printed timetables). The authoritative brief is `docs/DESIGN-SPEC-swiss-ledger.md`; this file records what is implemented.

- **Desktop first.** Built for 1280–1920px laptops/desktops. 1024–1279px narrows columns; wide 9-period grids scroll locally. Below 1024px panes simply stack — there is no mobile layout, bottom nav or card stacking.
- **Structure from hairlines, not shadows.** Every boundary is a crisp `1px solid` rule. Only floating layers (`<dialog>`, `.toast`) cast a shadow.
- **Signals are geometric.** Status is a 7×7px square (1px radius) plus a coloured label; notes are a 5px square plus text. No pills, no tag soup, no thick side bars, no emoji glyphs.

## Colors

Exact values live in the frontmatter and in `:root` of `css/app.css`.

- **Ground / Surface** — cool archival paper (`ground`) under white ledger surfaces (`surface`); `surface-sub` for secondary headers, inspector and day bars; `surface-hover` for row/button hover.
- **Ink** — four steps: headings/strong values (`ink`), body (`ink-2`), metadata and column headers (`ink-3`), disabled and empty placeholders (`ink-4`).
- **Rules** — `rule` for grid and row dividers, `rule-strong` for control borders and outer frames, `rule-dark` for total rows.
- **Accent: Prussian academic ink** (`accent`) — primary buttons, active nav underline, selected segment, selected week, selected candidate name. `accent-tint` is the selected-row wash.
- **Signals** (archival print inks), each with `-tint` (background) and `-rule` (border):
  - `ok` อนุมัติแล้ว / ย้ายเข้า / load goes down
  - `warn` เสนอ / extra load / caveats / draft frames
  - `wait` รออนุมัติ / informational banners
  - `bad` ยังไม่มีคนแทน / ย้ายออก / สอนซ้อน / destructive actions

**Banned:** the old warm cream / dark green / gold trio (`#f2f0e9`, `#12302b`, `#e9c46a`) must not return.

## Scale (owner's 13" MacBook)

The app is now a personal tool for its owner, read on a 13" Liquid Retina MacBook set to 1470×956 ("More Space"), where 12–14px type is tiring. The whole screen stylesheet is in `rem` from one root: `html{font-size:calc(16px * var(--ui-scale))}`, default **1.2** (body ≈ 17.4px, nothing below ~14px). The top bar has a `ก− 120% ก+` control (steps 1.0–1.4, saved per device in `localStorage['swap_ui_scale']`, outside the data store).

Layout tiers follow the **effective** width (window ÷ scale), set by `A.applyScale` as `html.w-lt1280` / `html.w-lt1024` classes instead of `@media` widths, so larger text never squeezes the columns. Pixel sizes in this document are at scale 1.0. Print always uses a 16px root (`@media print` and `html:has(body.printing)`) and fixed pt/mm sizes, so paper output does not change with the screen scale.

## Typography

- **Screen:** IBM Plex Sans Thai (400–700), loaded from Google Fonts with `display=swap`; offline it falls back to the system Thai sans (Sukhumvit Set, Leelawadee UI, Thonburi). The font link is written `href` before `rel` so the ready-file exporter (`A.acts.exportReady`) still inlines only `css/app.css`.
- **Numerals:** IBM Plex Mono + `tabular-nums` (`.mono`, `.num`) only for measurements — period numbers (`01–09`), short dates, teacher IDs, load counts (`3 → 4`), rank/score (`#1 · 102`), phone numbers. Never for Thai sentences.
- **Paper:** TH Sarabun New stays reserved for พพ.1-1 and print (`--paper-font`, self-hosted woff2).
- **Hierarchy:** page title 22px/700/-0.02em; section titles 15px/700; tables 13.5px; helper text 12–12.5px. No kicker/eyebrow text above headings.
- **Browser surfaces:** accent `::selection`, `caret-color`, `:focus-visible` 2px accent outline (offset 2px), 8px `#CBD5E1` scrollbars.

## Layout

- **Shell:** a 48px sticky top rail (`.topbar`): brand mark + name + school | five tabs (`จัดคาบที่ลา · รายการ · ตารางสอน · ใบขอแลกคาบ · ข้อมูล`, active = accent text + 2px underline, `รายการ` carries a square mono count of pending items) | global context (`ผู้ลา ▾` picker available on every page, semester label / read-only, backup-age warning linking to `#data/out`, `เว็บเดิม ↗`). The read-only bar (`#roBar`) is a full-width warn strip under it.
- **Page frame:** `.view` pads 24px 32px; pages that need full-bleed panes (`#plan`, `#pick`) set `A.bleed` and the view drops its padding.
- **#plan:** 264px sticky round rail (ruled list, segmented 4px progress bar by real status, ad-hoc date at the bottom) + canvas. Each day is a `.day-block`: day bar, a ruled 9-period strip where open cells link to `#pick/<date>/<p>` and arranged cells link to `#packet/…` (stretched link; the 22×22 leave tick sits above it), then a `.ledger-tbl` of only the periods that need action.
- **#pick:** fixed-height page: context bar (back, title, slot spec, count; mode segment, external sub, search, filters, sort, advanced popover) over a split workspace `minmax(0,1fr) | 440px`. The candidate table and inspector scroll independently and keep their scroll across re-renders (`data-scroll-key`). The inspector ends in a sticky action footer.
- **#subs:** `minmax(0,1fr) | 320px` — slots on the left (live search via `data-inp="sbQ"`), sticky day-summary rail on the right with the save button and a repeated-teacher warning.
- **#form:** 420px controls in two sub-tabs | sticky scrolling A4 preview.
- **#data:** three sub-tabs — ข้อมูลของฉัน · การจัดอันดับ · สำหรับผู้ดูแลและเครื่องมือ. Deep links `#data/<section>` open the right tab.

## Elevation & Depth

Flat. Grouping comes from tone (`ground` → `surface` → `surface-sub`) and 1px rules. Shadows exist only on `.dlg-box` (`0 16px 40px rgba(15,23,42,.16)`) and `.toast`. The advanced-options popover uses a dark hairline instead of a shadow.

## Shapes

`--r-xs` 2px (brand mark, flags, small chips of data) and `--r-sm` 4px (buttons, fields, blocks, dialogs). Nothing rounder; no 999px pills, no 50% dots.

## Components

- **Status `.st`** — `.st.st-todo|prop|wait|done|cancel|none`: 7px square + 12.5px/600 label. Use `A.chip(status)` or `A.stLabel(cls, text)`. The status dropdown `select.st-sel.st-*` is a 4px-corner control tinted by status.
- **Notes `.note-list` / `.note-item`** — inline semantic list (`warn`, `ok`, `bad`, `info`, neutral). Use `A.notes([{t, lv}])` / `A.note(t, lv)`; never `.tag` or `.chip`.
- **Capacity micro-bar `.cap-cell`** — `A.capBars(before, after)`: mono `before → after คาบ` over ≥5 cells (9×5px, 2px gap): existing = `ink-2`, added ≤ `DAY_OVERLOAD_THRESHOLD` = `accent`, added above it = `warn` (and the after-number turns warn).
- **Score** — `#rank` mono + 7px square score dot (`g/y/r` bands from settings) + mono score.
- **Buttons** — 34px (`.btn-sm` 28px), 4px, 1px `rule-strong`; primary accent; ghost transparent; danger / danger-ghost in `bad`.
- **Segmented `.seg`** (radio labels) and filter tabs `.fchips` — one 1px frame, 1px internal dividers; selected = accent fill (status filter = ink fill), counts in `.num`.
- **Sub-tabs `.subtabs`** — same underline language as the top nav.
- **Banners** — tint + 1px rule, 4px; no side bar. `.draft-strip` = `1px dashed warn` on `warn-tint`, and carries the bulk status buttons on #packet.
- **Week strip `.wk-strip`** — ruled grid of give-back weeks: date (mono), relation, score; selected = accent fill; tighter-than-plain weeks = `warn-tint`; blocked = ground + `ink-4`.
- **Timetable `.tt-grid`** — 1px `rule` grid, mono headers, changed cells tinted (`ok-tint` in / `bad-tint` out) with a 1px dashed inner outline; drafts get a dashed warn outline; `.tt-flag` labels have 2px corners. Print uses darker rules and exact colours.
- **Icons** — one inline SVG set (`A.icon`), `stroke-width:1.65`, square caps, miter joins.

## Print & export

- `@media print` hides the top rail, read-only bar, toast and dialogs. `#timetable` / `#packet` print one week per page; `#form` prints the full-bleed A4 canvases (`@page{margin:0}` injected by `renderShell`).
- `js/formdoc.js` (PDF/DOCX), `js/core.js`, `js/dynamic.js`, `js/modes.js` and `legacy/index.html` are untouched by the design layer.

## Do's and Don'ts

**Do:** keep dates, load and caveats visible beside the selection; keep every action explicit (opening a cell, previewing or printing never saves or approves); reuse the helpers above for new status or note UI; use mono only for measurements.

**Don't:** add drop shadows to workspace surfaces; add `border-left`/`border-right` wider than 1px or inset side bars; reintroduce pills, multi-colour tags, kicker text, diagonal stripes or emoji icons; edit the protected files or the storage schema (`swapApp.preview.v1`) for visual reasons.
