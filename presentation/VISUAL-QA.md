# Visual QA report: v3 pitch decks (12 Dec 2026)

## Merged deck check (12 Dec, later)

The merged deck (v3 + the team's v4) was rendered three times. Each round: the pptx validator passed for EN and AR, and every EN and AR preview was looked at. Fixed along the way:
- slide 2: the catch column crowded the ERP column; the promise line left "22." alone on a line;
- slide 3: the subtitle wrapped onto a second line;
- slide 4 (EN): dates broke between day and month ("16" / "Nov"), now joined with a no-break space;
- slide 5: the "ERP − WMS" header ran into the status column, and the third status ran into the case column; the first-hour labels overlapped in Arabic (time and owner are now on two lines);
- slide 6: "−20%" broke into "−20" and "%", and the axis caption sat under the focal number;
- slide 7: the lever text on the third target wrapped onto the next row; the pilot bullets were too tight.
- Arabic: runs with mixed Latin text are now set right-to-left run by run, so labels such as "الواجهة." no longer flip to the wrong end.

Still unverified: the decks were not opened in PowerPoint in this session; LibreOffice renders the Arabic. Open both decks in PowerPoint once before the event. There is no Morph any more: every transition is a fade.

The sections below are the earlier v3 report. Their slide numbers and the hostile-judge review refer to the previous v3 (git commit 2688949).

Both decks have 10 slides: 7 for the pitch, an end slide, and the organisers' "Q&A / Judging" and "Up Next: Team (3)" slides (added 12 Dec at the judges' request). The backup slides were removed on request; their evidence lives in the judge Q&A. Each build was checked as follows:
- the pptx validator, which passed for EN and AR on every build;
- a LibreOffice render at 1920 px into `previews/`, with contact sheets saved as `contact-sheet-en.png` and `contact-sheet-ar.png`;
- a look at every slide.

The PDFs come from a print variant. It is the same deck, but every build is complete and slide 4 shows all six steps as a film strip. The animated decks were also exported, and each slide's final state was checked: on slide 4 each step replaces the last (same screen frame, same card), and the last step shows cleanly.

## What could not be checked

- **Morph in PowerPoint.** Slides 2 and 3 are written with a Morph transition. PowerPoint versions without Morph fall back to a fade. LibreOffice does not play Morph, and no copy of PowerPoint was driven in this session. The rails are named `!!rail-erp`, `!!rail-wms` and `!!rail-shelf`, so Morph should match them. **Treat Morph as unverified.** The fade fallback is certain. Before the event, open the deck in PowerPoint and play slides 1 to 3.
- **Click timing.** The builds use standard fade and wipe effects. Their order was checked in the XML and in the final rendered state, not by playing them in PowerPoint.
- **Fonts on another machine.** The PDFs embed Manrope and IBM Plex Sans Arabic. The PPTX needs those fonts installed from `fonts/`, or PowerPoint substitutes them.

## Pass 1: storytelling and composition

| Found | Fixed |
| --- | --- |
| S1: the numerals wrapped in narrow columns, and the headline wrapped | Three full-width columns at 165 pt; headline lines widened |
| S2 and S6: titles ran into the content | Titles set at 36 pt on the full width; the 48 h block narrowed |
| S5: the bars crowded the focal −1.65 | Bar scale reduced; focal number given its own column |
| S6: stage descriptions collided with the evidence labels | Evidence row moved down |
| Print film strip: captions collided with the provenance line | Grid tightened |
| S4 animated: the stage frame and the screenshots were different heights, so a lower layer showed through | Crops and frame both set to 8.3 × 4.65 in; the right panel's cover extended |

## Pass 2: typography and craft

| Found | Fixed |
| --- | --- |
| Very large numerals used body line spacing and sat low | Numeric text uses 0.92 line spacing |
| S1 labels used system jargon ("Client's ERP") | Plain labels: "The client's order system", "FLOW's warehouse system", "Physically counted" |
| S7 EN: the Arabic wordmark ran in the wrong direction and font | Mixed runs, each with its own font, in an RTL paragraph; the Arabic slogan in IBM Plex Sans Arabic |
| AR: lines that began with a Latin code (SKU-70022, PR-AUC) flipped the paragraph direction | Each starts with an Arabic word |
| AR: Unicode isolates rendered as visible boxes in LibreOffice | Replaced by left-to-right marks around signed numbers. Minus signs, ranges and percentages now read correctly in AR |
| AR: bare Latin product names at the start of lines (npm, Python, Prisma, RFID) | Preceded by an Arabic noun |
| S6: uneven spacing in the safety list | One 0.5 in rhythm |
| Arrows (→ ←) are missing from both brand fonts, so the PDF fell back to Linux Libertine and DejaVu | Replaced with words ("from 4.90 to 3.20"). Both PDFs now embed only Manrope and IBM Plex Sans Arabic |

## Pass 3: accuracy and polish

| Found | Fixed |
| --- | --- |
| B4 (since removed): two-line column headers ran into the rule | Shorter headers, defined in the footnote |
| B7 (since removed): test counts were credited to `test-report.md` | Credited to `docs/readiness-report.md` (12 Dec). The source line now says the 41 probes date from 11 Dec and were not re-run since. The Q&A says the same |
| Copilot claim in the Q&A said it "never sends data to an external service" | Corrected: evidence mode by default; an optional model provider needs an approved key, and the demo runs without one |
| `PRESENTATION_FACTS.md` lists the older test counts (61 / 13 / 47) | The decks use the newer counts. The difference is noted in `SOURCES-v3.md` |

Every figure was checked against its file. The map is in `SOURCES-v3.md`.

## Pass 4: feedback (backups removed, site theme and logo)

| Found | Fixed |
| --- | --- |
| The dark-green slides still read as bland | New backgrounds from the site's brand (`build-v3/backgrounds.mjs`): the TALAFI mark as a large flat-toned supergraphic, the sign-in panel's ledger bars and check lines, a two-tone decision node, the rack dot grid. Flat tones only |
| No logo on the slides | The site mark and wordmark in the footer of slides 1, 2, 4, 5, 6 and 8, and the opening lockup on the end slide |
| Ten backup slides and an index | Removed. The end slide now carries the logo, "Thank you", and a QR code to the live demo (checked: the URL answers 200) |
| Slide 4's flat cover shapes would show as patches on a patterned background | The step panel is now a site-style card that each step replaces; step labels overprint without covers |
| Slide 3's ledger bars sat behind lines of text and read as highlighter | Moved to the footer band, thinner, under a quiet mark |

## Hostile-judge review, slide by slide

Each row: the hardest question a sceptical judge could ask from the slide alone, and what answers it.

| Slide | Hostile question | Answer on the slide or in notes | Verdict |
| --- | --- | --- | --- |
| 1 Hook | "Are 15/12/10 your data?" | Provenance line: illustrative, from FLOW's brief, not DC 407 | Holds |
| 2 Problem | "Is that our warehouse?" | "Conceptual drawing, not DC 407"; the five pinned events and their quantities are credited to the A-1187 history in the brief | Holds |
| 2 Problem | "Why does agreement prove nothing?" | Line on the slide; the SKU-70022 case on slide 4 (20 / 20 vs shelf 17) shows it | Holds |
| 3 Brand | "Isn't this another WMS?" | "Not a WMS, not an ERP, not a fourth stock record. TALAFI never writes to source systems." | Holds |
| 4 Product | "Is this a mock-up?" | Real screens from the running app on the synthetic tenant, labelled. The phone shows a different task (A-18-01) from the case, and the step note on the slide says so | Holds, with the disclosure |
| 4 Product | "Did you just fix the record and hide the shortage?" | Step 6: 2 of 3 orders protected; the remaining 1-unit shortage goes to the client early | Holds |
| 5 Results | "Synthetic results, so what?" | "Synthetic" is on the title strip, the provenance line and each KPI tag; targets are tagged as targets | Holds |
| 5 Results | "ABC is more accurate. Why is yours better?" | The KPI strip says ABC ends higher (90.8% vs 84.9%); the claim is fewer short lines, with a CI | Holds; honest trade-off |
| 5 Results | "Is the model doing anything?" | "Adds −0.15 (−0.31 to 0.01): not significant, so the rules are the default" | Holds |
| 6 Rollout | "What do you need from us, and how long?" | One zone, read-only exports, 4 to 6 weeks in shadow mode, labelled as our proposal | Holds |
| 6 Rollout | "Can someone approve their own correction?" | Safety list: the proposer cannot approve, and admins cannot bypass | Holds |
| 7 Close | "What is the decision?" | "One verified decision, made by a person" | Holds |
| 8 End | "Where is the evidence?" | Spoken from the judge Q&A (model limits, security self-assessment with its open items, footprint); the QR opens the live demo | Holds, with no slides to show for the detail |

## Brief compliance

| Requirement | Status |
| --- | --- |
| At most 7 primary slides, 290 s | 7 slides; the script totals 290 s and the build fails otherwise |
| End slide; backups | End slide 8, then the organisers' slides 9 and 10. Backups removed at the user's request (12 Dec) |
| Full notes with timing | Every slide has notes; the pitch notes come from `build-v3/script.js`, the same source as the presenter scripts |
| Separate EN and AR decks, real RTL, mirrored diagrams | Yes: the warehouse art, rails, charts and tables are mirrored in AR; no bilingual text except the lockup on S3 and S7 |
| Brand colours and fonts; no gradients, purple, glass or glow | Yes. Backgrounds are flat opaque tones drawn from the site's mark and sign-in panel |
| One focal point per slide; no generic KPI cards or bullet walls | Yes |
| Original vector art; no FLOW facility imagery | The warehouse is drawn in `art.mjs` and labelled conceptual; no logos |
| Motion presenter-controlled, nothing auto-advances | Yes. Three builds start on their own after their slide appears (S3 wordmark, S4 step 1, S7 rails); no slide advances by itself |
| PDF works without animation | Print variant: all builds complete, S4 as a film strip |
| Old deck preserved | Kept during the redesign; the v2 decks were removed before submission (12 Dec) and remain in git history |
| Editable, 16:9, offline | Native text and shapes; images are local; no external links except the demo URL on the end slide |
