# TALAFI pitch: presenter script (English)

Eight slides, 290 seconds (4:50), inside the 5-minute slot with 10 seconds spare. Slide 8 says thank you and carries the logo and a QR code for the live demo. Then move to slide 9, Q&A / Judging, for the 2 minutes of questions, and finish on slide 10, Up Next: Team (3), as the organisers require. There are no backup slides: the answers are in Judge_QA_EN.md.

The deck answers every item in FLOW's brief on screen: the A-1187 rebuild (slide 2), the two causes to fix first (slide 3), same-day damage and returns controls (slide 4), the daily WMS-vs-ERP report and the first hour (slide 5), smarter cycle counting (slide 6) and the proof for the client (slide 7).

Bracketed lines are cues: what to click and what appears. No slide advances by itself, and nothing builds on its own.

Every figure below is in FLOW's Challenge 3 brief, `PRESENTATION_FACTS.md`, `docs/evaluation.md` or the demo database. Do not add figures on stage.

| Slide | Time | Starts at | Clicks |
| --- | --- | --- | --- |
| 1. The system says yes. The shelf says no. | 25 s | 0:00 | 3 |
| 2. The true stock was 30, not 120 | 40 s | 0:25 | 2 |
| 3. FLOW's data: fix damage and picking errors first | 35 s | 1:05 | 3 |
| 4. What changes on the floor on Monday | 40 s | 1:40 | 2 |
| 5. At 06:00, A-1187 is flagged 11 days early | 55 s | 2:20 | 2 |
| 6. Same labour, fewer short orders | 35 s | 3:15 | 3 |
| 7. Easy to prove, and safe to start | 45 s | 3:50 | 3 |
| 8. Thank you | 15 s | 4:35 | 0 |

## Slide 1: The system says yes. The shelf says no. (25 s, 0:00 to 0:25)

*[Slide opens on the empty rails]*

Monday, 07:40, at DC 407. One grey storage box, article A-1187. Three records.

*[Click 1: ERP and WMS]*

The client's ERP says 120. FLOW's warehouse system says 64.

*[Click 2: the shelf]*

The shelf has 18.

*[Click 3: the consequence]*

The ERP accepted an order for 40, so it ships 22 short. The system says yes; the shelf says no. This is FLOW's own case, and we traced it line by line.

## Slide 2: The true stock was 30, not 120 (40 s, 0:25 to 1:05)

*[Slide opens]*

We rebuilt FLOW's eighteen-event log for this box.

*[Click 1: the five splits]*

Five splits. A receipt posted twice: 48 phantom units. A failed nightly batch: 8 more. Thirty damaged units never booked, sixteen shipped as the white lookalike, twelve returns left unbooked. That is the whole 46 and the whole 56.

*[Click 2: the answer]*

Undo them and both systems say 30: the 18 on the shelf plus the 12 returns, if they pass inspection. The order still ships 10 short, but the store hears it before the dock. And every split had an earlier catch point, hours or days before the pick.

## Slide 3: FLOW's data: fix damage and picking errors first (35 s, 1:05 to 1:40)

*[Click 1: the six causes]*

Six months of FLOW's data: 1,015 discrepancies and 632 adjustments. The brief asks which two causes to fix first.

*[Click 2: the two]*

Ours: unrecorded damage and picking errors. 91 and 68 percent of them end in a stock correction. Together they are more than half of all adjustments, and both need a change on the floor.

*[Click 3: in parallel]*

Posting delay and double posting are 35 percent of discrepancies and why the ERP runs ahead. They need no floor labour, so IT fixes them in parallel. And watch returns: the fastest-growing cause, up 47 percent.

## Slide 4: What changes on the floor on Monday (40 s, 1:40 to 2:20)

*[Slide opens]*

So what changes on Monday morning? Five rules, each a scan step, not paperwork.

*[Click 1: the five rules]*

Receiving counts blind against the ASN. Nothing enters Recovery without a scan and a blocked location, so those 30 units are booked on the 9th, not found on the 16th. Returns go into a hold the same day. The ERP rejects a repeated reference, and a batch not confirmed by 00:30 raises an alert. Pickers scan the carton, not the shelf label, and lookalikes never sit side by side.

*[Click 2: safety]*

And safety comes first: no climbing, and no counting in live aisles during release waves.

## Slide 5: At 06:00, A-1187 is flagged 11 days early (55 s, 2:20 to 3:15)

*[Slide opens]*

This is TALAFI, our working product. It checks the ERP against the WMS every morning at six. Here it is replayed on FLOW's own log.

*[Click 1: three mornings]*

Thursday the 5th: the ERP is 48 ahead, flagged as a suspected duplicate, eleven days before the short pick. Still open on the 10th, so it goes to the supervisor. On the 16th the gap is 56, and the article is on hold before the 07:40 order. It cannot see the shelf; the floor rules and blind counts cover that.

*[Click 2: the first hour]*

Every alert has an owner for its first hour. The inventory controller acknowledges within 15 minutes. The client's key user holds the article's available-to-promise. A floor operator counts blind, never seeing the expected number. A supervisor tags the cause and approves; whoever proposed the fix cannot approve it. These are TALAFI's own screens, on synthetic data.

## Slide 6: Same labour, fewer short orders (35 s, 3:15 to 3:50)

*[Click 1: the count list]*

Which items do we count? A list rebuilt every Monday: fast movers weekly, any open exception or claim within 24 hours, lookalike pairs together, and every location touched by damage or returns.

*[Click 2: the baselines]*

Then the counts go where the open orders are. We tested that in a simulator, every policy with the same 90 counting minutes a day.

*[Click 3: TALAFI]*

Against ABC cycle counting, 20 percent fewer short order lines, with the whole confidence interval below zero. Synthetic evidence, not FLOW results.

## Slide 7: Easy to prove, and safe to start (45 s, 3:50 to 4:35)

*[Click 1: the proof]*

How does the client know it worked? We measure accuracy FLOW's way, on a random blind sample, in a pilot zone against a control zone, and the client sees every approved correction.

*[Click 2: the targets]*

Each of FLOW's four targets has a lever: the report and the interface fix for oversold lines, same-day damage booking for adjustment value, a named first-hour owner for time to resolve.

*[Click 3: the ask]*

Our ask: four to six weeks in one zone, in shadow mode, read-only. New joiners get a one-page card at each station, and at peak the 06:00 report never stops. TALAFI never writes to your systems, and nothing changes stock without a second person's approval.

## Slide 8: Thank you (15 s, 4:35 to 4:50)

*[Slide opens]*

Protect the next shipment, not just the inventory record. TALAFI: predict, prioritize, prevent. The live demo is behind this code. Thank you. Then move to the next slide, Q&A / Judging.

## Rehearsal notes

- Run `npm run demo:reset` within the hour before presenting if you plan to show the live product; the product screens are already in the deck, so the pitch does not depend on the app, the network or any external API.
- Slide 5 is the longest, at 55 seconds. If you run long, drop the last sentence of the first-hour beat.
- Slide 6: say "synthetic" out loud. Judges will ask; it is better that they heard it first.
- Say "if the returns pass inspection" on slide 2 and "to agree with the client" for the first hour: both are assumptions, not facts from the brief.
- If the projector cannot play animations, use the PDF: every slide is complete without builds.
