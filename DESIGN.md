# TALAFI design system

Mode: **Operate** (control room + floor app). Light theme chosen from the use scene: daylight office and bright warehouse floors. Ambition shows as precision, density and restraint, not decoration.

## World: "the reconciled ledger"

The product is about three records of one truth. The visual world borrows from a stock ledger and a control room: deep green navigation rail, ivory canvas, white data sheets, hairline rules, numbers set in tabular figures and aligned to the decimal edge. Colour is rare and always means state.

**Signature element (spend boldness here only): the Three Truths strip.** ERP, WMS and Shelf drawn as three thin ledger bars on one shared scale, with bracketed gaps labelled by signed delta. It appears in the reconciliation drawer, exception header and control-tower risk list. Unknown/non-comparable sources render as an outlined empty bar with the word "Not comparable", never as zero.

**Mark:** three horizontal strokes of different lengths (ERP, WMS, Shelf) converging into a single check vertex. Single colour, works at 16px. File: `apps/web/components/brand/mark.tsx`.

## Colour tokens

Brand (pinned): deep green `#102D2B`, jade `#569F8C`, sand `#F1E9D7`, ivory `#F8F9F6`, charcoal `#192321`.

Jade on white is 3.0:1, so jade is never small text. Text uses `--accent-ink`.

| Token | Value | Use |
|---|---|---|
| `--canvas` | `#F8F9F6` | app background (ivory) |
| `--surface` | `#FFFFFF` | tables, panels, sheets |
| `--surface-2` | `#F2F4F0` | toolbars, table header, sunken |
| `--nav` | `#102D2B` | navigation rail |
| `--nav-ink` / `--nav-muted` | `#E4ECE9` / `#9DB5AE` | rail text |
| `--ink` | `#192321` | primary text |
| `--ink-2` | `#4B5854` | secondary text (≥7:1) |
| `--ink-3` | `#66726E` | metadata (≥4.6:1 on white) |
| `--border` / `--border-strong` | `#DFE3DE` / `#C6CEC8` | 1px rules |
| `--accent` | `#569F8C` | focus ring, selection bar, chart series |
| `--accent-ink` | `#2A6656` | links, active labels |
| `--accent-soft` | `#E5F1ED` | selected row |
| `--primary` | `#102D2B` | primary buttons (white text) |
| `--sand` | `#F1E9D7` | evidence highlight, row in focus |
| danger | ink `#A8251C` / soft `#FBECEA` | confirmed short, blocked |
| warning | ink `#8A5300` / soft `#FCF1DB` | overdue, at risk |
| success | ink `#1D6A4C` / soft `#E3F1E9` | verified, resolved |
| info | ink `#27598A` / soft `#E7EFF8` | pending posting, scheduled |
| unknown | ink `#56606A` / soft `#EEF0F2` + dashed border | stale, non-comparable, missing |
| series ERP / WMS / Shelf | `#3D6A92` / `#2A6656` / `#9A6F22` | always labelled, never colour-only |

## Type

- Latin: Manrope Variable (self-hosted, OFL). Arabic: IBM Plex Sans Arabic 400/500/600/700 (self-hosted, OFL). One family per script; no display face.
- Scale (rem, fixed, ratio ~1.15): 12 meta · 13 dense table · 14 body · 16 section title · 20 panel title · 26 page title · 36 key metric.
- `font-variant-numeric: tabular-nums` on every number; numbers right-aligned in tables.
- SKUs, IDs, quantities inside Arabic text are wrapped in `<bdi dir="ltr">` (`<Ltr>` component).
- Sentence case everywhere. No all-caps eyebrows, no kicker labels above headings.
- Codes (SKU, order, location, case IDs) never wrap: `<Ltr>` sets `white-space: nowrap`.
- Large displays: every size is in rem, so the root scales the whole system: 112.5% from 1800px wide, 131.25% from 2400px (presentation screens and wall monitors). Layout widths (rail 14.5rem, content max 90rem, side columns) scale with it.

## Space, shape, depth

- 4px scale: 4, 8, 12, 16, 20, 24, 32, 40, 48.
- Radii: 6px chips/badges, 8px buttons/inputs, 10px panels, 12px dialogs/drawers.
- 1px borders define structure. Shadows only on floating layers (popover, drawer, dialog): `0 8px 24px -8px rgb(16 45 43 / .18), 0 2px 6px -2px rgb(16 45 43 / .10)`.
- No gradients, glass, glow, one-sided accent bars, or nested cards.

## Layout

- Shell: 232px rail (collapsible to 64px), 56px top bar with: page context, warehouse/shift, source freshness, demo label, language switch, command search (⌘K), account menu.
- Page = header row (title, scope line with as-of time, one primary action) then a deliberate grid. Hero screens are dense working layouts: Control Tower, Match report, Priority planner, Trace investigation, Field task.
- Tables: sticky header, 36px rows (44px touch), right-aligned numbers, status column, row click opens a side drawer that keeps list context. Wide tables scroll inside their panel; the page never scrolls sideways.
- Status in dense views uses `<Status>`: a 8px tone dot plus the label in the tone ink, no fill or border (unknown: hollow dashed dot). The filled `<Chip>` is kept for the few states that must stand out alone (a chosen option, a simulated adapter, an effect label in the agent trace). Never the same chip repeated down every row.
- Top bar at tablet widths: user name, role and the long demo label collapse below 1280px (short demo label, avatar only) so the page title never truncates.
- Mobile floor app: single column task list, bottom navigation (Tasks, Scan, Report issue, Me), 48px controls.

## Motion

- Tokens: `--ease-out: cubic-bezier(0.23,1,0.32,1)`, `--ease-drawer: cubic-bezier(0.32,0.72,0,1)`. Durations: press 120ms, hover/colour 150ms, popover 180ms, drawer/dialog 240ms enter / 180ms exit.
- Allowed: button press scale(0.97), drawer slide from inline-end edge (mirrors in RTL), popover scale(0.97→1) from trigger origin, toast slide, skeleton shimmer off by default (static skeleton).
- Route change: one 200ms opacity + 6px rise on the main column (`.route-in`), nothing staggered inside it. Data bars that encode a value may grow once on mount (`.bar-grow` 520ms, `.cause-bar` 240ms), from the logical start edge (right in RTL).
- Never: page-load choreography, row-by-row table animation, chart entrance on repeat navigation, animation on keyboard-triggered command palette.
- `prefers-reduced-motion`: transforms removed, opacity kept.

## Presentation surfaces (`/presentation`, `/judges`)

- Same identity, staged for a room: deep ground `#0B201D` / surface `#102D2B`, ivory ink `#F8F9F6`, jade `#569F8C` (bright `#7CC3AE` on dark), sand `#F1E9D7` for callouts. Record colours keep their meaning everywhere: ERP blue, WMS jade, shelf ochre. Tokens are `--p-*` in `globals.css`.
- A fixed 1600×900 stage scaled to the screen, so a scene looks the same at 1280, 1440 and 1920 and on a projector. Type: Manrope and IBM Plex Sans Arabic, local files only; numbers in Manrope, isolated LTR inside Arabic.
- The symbol: three records (ERP, WMS, shelf) converging into one decision. No fourth line leaves the node. It opens the TALAFI scene and closes the deck.
- Provenance on every figure: *Live* (server response), *Replay · recorded* (captured run, with its time), *Synthetic* (simulation), *Target* (FLOW's target from the brief, or a pilot goal), *External* (cited source). Judge Evidence Mode uses the same tags.
- Motion is presenter-driven: each build is one key press, nothing advances on its own. Timings: 100–180ms for controls and feedback, 180–300ms for panels and overlays, 350–650ms for scene builds and the drawn symbol; stagger 0.1–0.25s. `S` or reduced motion makes every build instant.
- A number may tick once to its persisted value (600ms, skipped under reduced motion). Never on these surfaces: gradients, purple, glass blur, particles, glowing numbers, or any figure not read from a persisted run.

## States vocabulary

Every data view ships: loading (layout-matched skeleton), empty (explains how to get data), error (what failed + retry), stale (source age chip), permission denied, and AI/Python unavailable (deterministic fallback named).

Empty states teach the screen's job, not just its absence: the shift agent shows its four stages (read, check, compare, propose) with the run button; the verification plan explains what a plan decides (which shelves, who and when, compared with a baseline). The control tower carries a one-line shift agent summary (latest run status and lines protected, from the persisted run only) so the flagship is reachable from the first screen.

## Copy

Plain operational language. Buttons name the action ("Run reconciliation", "Submit count"). Unknowns say what is missing ("WMS export for 10 Dec not imported"). Never "AI magic", never percentages that are not calibrated.
