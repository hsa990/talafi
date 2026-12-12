# TALAFI pitch deck: design system (v3, 2026-12-12)

> **Merged deck (12 Dec, later).** The pitch now merges v3 with the team's v4. What changed: grounds run 1 night, 2 and 3 ivory, 4 sand, 5 night (quiet mark), 6 ivory, 7 sand, 8 to 10 forest. Every transition is a fade (no Morph), and every build is a presenter click; nothing plays by itself. The warehouse drawing and the rails on slides 2 and 3 are gone. Slide 3 uses ochre for floor causes and blue for interface causes, the same record colours as everywhere else. The rest of this file describes the previous v3 where it differs, kept in git commit 2688949.

This governs `TALAFI_Pitch_EN.pptx` and `TALAFI_Pitch_AR.pptx`. It applies DESIGN.md to a 16:9 stage watched from the back of a hall, and it replaces the v2 look (rounded white cards, the same title position on every slide, full-page screenshots placed in the middle).

## The idea

Three records, one decision. ERP, WMS and the shelf are drawn as three coloured rails that travel through the story:

| Slide | What the rails do |
| --- | --- |
| 1 | They are the three quantities: 15, 12, 10 |
| 2 | They stretch into rails under the warehouse and fall out of step at each handover |
| 3 | They lift into TALAFI and feed its three mechanisms |
| 7 | They curve into one verified decision; nothing leaves the node |

On slides 1 to 3 the rails carry the same object names, so PowerPoint's Morph moves them from one slide to the next. Every other PowerPoint shows a fade instead.

## Colour

| Role | Hex | Use |
| --- | --- | --- |
| Night | `#0B201D` | Cinematic slides: 1, 4, 7 |
| Forest | `#102D2B` | Reveal and end slides: 3, 8, 9, 10 |
| Ivory | `#F8F9F6` | Editorial slides: 2, 5 |
| Sand | `#F1E9D7` | Rollout slide (6), and callouts on light slides |
| Charcoal | `#192321` | Ink on light slides |
| Jade | `#569F8C` (`#7CC3AE` on dark) | TALAFI, the action, the verified state |
| ERP | `#8DB4D9` on dark, `#3D6A92` on light | ERP record only |
| WMS | `#6FBBA5` on dark, `#2A6656` on light | WMS record only |
| Shelf | `#D9AE5F` on dark, `#9A6F22` on light | Physical record only |
| Risk | `#E8877F` on dark, `#A8251C` on light | Unresolved discrepancy, a fault |
| Amber | `#E8B65A` on dark, `#8A5300` on light | Predicted, not yet confirmed |

The rhythm runs dark, light, dark, dark, light, sand, dark, then dark for the end slide: no two light slides sit next to each other in the pitch. There are no gradients, glows or glass effects. Depth comes from the colour of the ground, a hairline grid and scale.

## Backgrounds and logo (the site's theme)

The backgrounds are drawn from the site's own brand pieces by `build-v3/backgrounds.mjs`, as flat opaque tones (no gradients, no glow). Each has a mirrored twin for Arabic.

| Background | Slides | What it shows |
| --- | --- | --- |
| Mark | 1 | The site's TALAFI mark (`apps/web/components/brand/mark.tsx`) drawn very large: three record strokes, each tinted with its record colour, meet at the decision node |
| Quiet mark | 4 | The same, quieter, under the product screens |
| Ledger | 3 | A quiet mark at the top, and the sign-in panel's ledger bars with dashed check lines along the bottom edge (`components/auth/brand-panel.tsx`) |
| Node | 7 | One large two-tone decision node behind the slide's own point of convergence |
| End | 8 | The mark as the sign-off |
| Canvas | 2, 5, 6 | The site's ivory (or sand) canvas with the rack-position dot grid |

Every dark background carries the dot grid. The **logo** (the site mark in record colours and the TALAFI \| تلافي wordmark) sits in the footer at the reading-end corner of every slide except 3 and 7, where the wordmark is already the focus. The end slide opens with the logo and offers the live demo as a QR code on an ivory tile.

## Type

- English: Manrope (ExtraBold for display, SemiBold for labels, Regular for body).
- Arabic: IBM Plex Sans Arabic (Bold, SemiBold, Regular). Numbers, SKUs and codes stay in Manrope, isolated left to right.

| Role | Size (pt) | Notes |
| --- | --- | --- |
| Display numeral | 110–200 | One per slide at most: the focal point |
| Headline | 40–54 | Sentence case, at most two lines, no full stop on statements of fact |
| Section verb | 26–32 | Predict, Prioritize, Prevent |
| Body | 15–18 | At most two lines per item |
| Label | 12–13 | Sentence case, never all capitals |
| Provenance | 10.5–11 | Every figure says what it is: illustrative, synthetic, live product, external, pilot target |

## Grid

- 13.333 × 7.5 in, 12 columns, 0.75 in outer margins, 0.25 in gutters, 0.125 in baseline.
- The headline sits on the same line (y = 0.62 in) on every content slide, but compositions under it vary: split, full-bleed diagram, stage with rail, chart with scoreboard, roadmap.
- The Arabic deck mirrors every x position and every directional diagram (flows run right to left). Numerals keep their order.

## Components

- Rails: 0.07 in record bars in the record colours. They are never decoration; they always mean a record.
- Fault pin: a risk-red dot with a number, and a short label. Faults are the only red on slides 1 and 2.
- State tag: dot plus label (Predicted, Confirmed, Approved, Still short). Never a filled chip down a list.
- Screenshot composition: a real product crop in a hairline frame, a magnified inset of the one row that matters (jade outline), and one annotation. No full-page screenshot is ever centred on a slide.
- Hairline tables: no cell borders, 0.5 pt rules between groups, numbers right-aligned (left-aligned in Arabic).

## Motion

| Element | Effect | Duration |
| --- | --- | --- |
| Slides 1 to 3 | Morph (fade where Morph is unsupported) | Medium |
| Other pitch slides | Fade | Medium |
| Builds | Fade, or wipe from the reading start | 400–500 ms, staggers 80–150 ms |

- Every build is a presenter click, except three: slide 3's wordmark, slide 4's first screen and slide 7's rails, which play once the slide is shown.
- No slide ever advances by itself. Nothing flies, spins, bounces or zooms.
- The PDFs are built from a print variant: slide 4 shows all six product steps as a filmstrip, so the static file tells the whole story.

## Rules that every slide must pass

1. Its message reads in five seconds from the back of the room.
2. It has one focal point.
3. Every figure is traceable to `SOURCES-v3.md` and carries its provenance.
4. It fits its time budget (20, 35, 40, 75, 45, 45, 30 seconds).
5. It could not be produced by restyling a template.
