# DESIGN.md — University Chaos portal

Direction: **fair and verifiable.** The portal promises that seats are fair and fee records are real. Two things are bold — the **seat meter** and the **verified challan**. Everything else is quiet.

## Audit (before redesign)

| Page | Problems |
|---|---|
| Shell | Top bar + flat sidebar, no collapse, hamburger only on phones, no theme, no command palette, notification bell is a dropdown. |
| Login | Centered card, no promise statement, demo accounts look like debug text. |
| Student dashboard | Cards of equal weight; the "next action" is not obvious. |
| Fee | Paid state is a table; verification code is plain text; no confirmation step before pay. |
| Verify | Results differ only by a small badge; outcome not unmistakable. |
| Registration | Seats are "57 left (3/60)" text; disabled reasons sit far from buttons; credits tile scrolls away. |
| My Courses / Date sheet | Plain tables; date sheet not grouped by day. |
| Exam | Timer block is good; no question navigator or review step. |
| Results | Tables only; no GPA trend. |
| Admin | Identical cards; tables without sticky headers or sort; clash text is inline but dense. |
| All | Mixed CSS (index.css + admin.css), two helper sets (ui.jsx, adminUi.jsx), emoji icons, no dark mode, system font. |

## Tokens (`src/ui/tokens.css`)

| Token | Light | Dark |
|---|---|---|
| `--bg` | #F6F7FB | #0E1220 |
| `--surface` | #FFFFFF | #161B2E |
| `--surface-2` (raised/inset) | #EEF0F7 | #1E2439 |
| `--border` | #E1E4EE | #2A3150 |
| `--text` | #14213D | #E8ECF7 |
| `--text-2` (muted, ≥4.5:1) | #4A5670 | #A7B0C8 |
| `--primary` | #2F4BDB | #8B9CFF |
| `--on-primary` | #FFFFFF | #0E1220 |
| `--success` | #0F8A5F | #4CCB96 |
| `--warning` | #A86200 | #F0A840 |
| `--danger` | #C93838 | #FF7A7A |
| `*-soft` backgrounds | 10% tint | 16% tint |

Contrast: text on bg 14.9:1 light / 14.2:1 dark; text-2 ≥ 6:1; status colors ≥ 4.5:1 on surface in both themes (dark values lightened for that reason). Color is never the only signal: every status also has an icon and a word.

Theme: `data-theme="light|dark"` on `<html>`, default from `prefers-color-scheme`, saved in localStorage.

## Type

- Headings: **Bricolage Grotesque** 600/700. Text: **Figtree** 400/500/600. Self-hosted via `@fontsource` (works offline).
- Scale (rem): 0.75 caption · 0.875 small · 1 body · 1.125 lead · 1.375 h3 · 1.75 h2 · 2.25 h1 · 3 display.
- `.num` = `font-variant-numeric: tabular-nums` for money, marks, seats, timers, codes.
- Sentence case everywhere.

## Space, radius, depth

- 4/8 grid: `--s1` 4 · `--s2` 8 · `--s3` 12 · `--s4` 16 · `--s5` 24 · `--s6` 32 · `--s7` 48.
- Radius by importance: controls 8px, cards 12px, hero/document 16px, pills 999px.
- Depth by importance: flat (border only) for lists and tables; `--shadow-1` for cards; `--shadow-2` for the challan document, dialogs, drawers, palette.

## Layout

- App shell: sidebar 248px (collapses to 72px icons, remembered) on ≥1024px; on phones a top bar + **bottom tab bar** (4 main items + "More" drawer). Content max 1200px, padding 24/16.
- Page header: title, one-line description, primary action on the right (stacks on phones).
- No sideways page scroll: tables become cards below 640px.

## Components (`src/ui/`)

Button (primary / secondary / ghost / danger; sm/md; loading spinner; disabled with reason via `title` + helper text), Input, Select, Field (label + hint + error), Table (sticky header, sortable columns, cards on phones), Badge (tone + icon), Card, StatCard, Dialog, Drawer, Toast (`useToast`), Tabs, Skeleton, EmptyState, ErrorState (retry), PageHeader, Pagination, **SeatMeter**, **ChallanDocument** (seal, code + copy, QR to `/verify-challan?n=…&c=…`), CommandPalette (Ctrl+K), ThemeToggle. Icons: lucide-react.

All interactive components: hover, `:focus-visible` ring (2px primary + 2px offset), disabled, loading.

## The two bold moments

1. **SeatMeter** — ≤ 12 seats: one segment per seat (filled / empty). Larger: a bar. Tone: normal primary; amber when ≤ 10% or ≤ 1 seat left; red + "Full" when 0. Text always states "3 of 5 seats left" and waitlist position where relevant. Fill animates 200ms on change.
2. **Verified challan** — paper-like document (surface, 16px radius, shadow-2, perforated top), header with university mark and challan number, amount in large tabular numbers, a circular **verification seal** (check, "Paid & verified", date) that scales in on success, the 8-char code in mono with a copy button, and a QR code that opens the Verify page prefilled.

## Motion

Only in response to user action, 150–250ms ease-out: seat fill, seal appear, drawer/dialog slide, toast. All disabled under `prefers-reduced-motion`.

## Rules for page agents

Use only tokens and `src/ui` components. No new colors, fonts, shadows or libraries. Don't change API calls, routes or logic. Keep loading / empty / error-with-retry / success states on every page.
