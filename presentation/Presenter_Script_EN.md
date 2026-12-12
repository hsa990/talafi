# TALAFI pitch: presenter script (English)

Seven primary slides, 290 seconds (4:50), inside the 5-minute slot with 10 seconds spare. Slide 8 says thank you and carries the logo and a QR code for the live demo. Then move to slide 9, Q&A / Judging, for the 2 minutes of questions, and finish on slide 10, Up Next: Team (3), as the organisers require. There are no backup slides: the answers are in Judge_QA_EN.md.

Bracketed lines are cues: what to click and what appears. No slide advances by itself. Three builds start on their own once their slide is showing (the wordmark on slide 3, step 1 on slide 4, the rails on slide 7), so you never wait for them.

Every figure below is in `PRESENTATION_FACTS.md`, `docs/evaluation.md`, `docs/security.md` or the demo database. Do not add figures on stage.

| Slide | Time | Starts at | Clicks |
| --- | --- | --- | --- |
| 1. The system says yes. The shelf says no. | 20 s | 0:00 | 3 |
| 2. The problem is discovered too late | 40 s | 0:20 | 2 |
| 3. Predict. Prioritize. Prevent. | 35 s | 1:00 | 3 |
| 4. From hidden risk to an approved fix | 75 s | 1:35 | 5 |
| 5. Same labour, fewer short orders | 45 s | 2:50 | 3 |
| 6. Start without replacing existing systems | 45 s | 3:35 | 2 |
| 7. Protect the next shipment | 30 s | 4:20 | 1 |

## Slide 1: The system says yes. The shelf says no. (20 s, 0:00 to 0:20)

*[Slide opens on the empty rails]*

Monday, 07:40, at DC 407. One grey storage box, article A-1187. Three records.

*[Click 1: ERP and WMS]*

The client's ERP says 120. FLOW's warehouse system says 64.

*[Click 2: the shelf]*

The shelf has 18.

*[Click 3: the consequence]*

The ERP accepted an order for 40, so it ships 22 short. The system says yes; the shelf says no. This is FLOW's own case.

## Slide 2: The problem is discovered too late (40 s, 0:20 to 1:00)

*[Slide opens]*

We rebuilt the history of that box, line by line. In two weeks, five of the six root causes in the brief hit it.

*[Click 1: the five slips]*

A receipt was posted twice: 48 phantom units in the ERP. 30 damaged units were never booked out. 16 were picked from the wrong location. 12 returns sat unbooked. And a failed nightly batch kept 8 picks out of the ERP.

*[Click 2: where it is found]*

That explains every unit: 46 between shelf and WMS, 56 between WMS and ERP. Yet it was found at the pick face, twelve days after the first split, inside a 48-hour dispatch promise.

## Slide 3: Predict. Prioritize. Prevent. (35 s, 1:00 to 1:35)

*[Wordmark appears by itself]*

This is TALAFI: in Arabic, heading off a problem before it lands. It sits beside the ERP and the WMS and reads their exports.

*[Click 1: Predict]*

Predict: a model ranks the shelf positions most likely to be wrong, even where both systems agree.

*[Click 2: Prioritize]*

Prioritize: an optimiser picks the few blind counts that protect the most order lines with the labour actually on shift.

*[Click 3: Prevent and the guardrail]*

Prevent: one person reviews the evidence, a different person approves it, and the correction goes to the system owner as an instruction. TALAFI is not a WMS and not a fourth stock record. It never writes to your systems.

## Slide 4: From hidden risk to an approved fix (75 s, 1:35 to 2:50)

*[Step 1 appears by itself]*

One real path through the product, on our synthetic demo tenant. Armchair SKU-70022 at M-06-01. ERP says 20, WMS says 20, so a record check sees nothing. The model still ranks it 12th of 86: the shelf has not been counted for 42 days.

*[Click 1: the orders]*

Three order lines due for picking need 18 of those 20 units. Three missing units and a customer is short.

*[Click 2: the plan]*

The planner has 180 counting minutes. It picks 25 blind counts that cover 42 of 50 open lines. Counting the biggest record gaps first covers 19. A supervisor approves before anyone is sent.

*[Click 3: the blind count]*

Omar counts 17. His screen never showed the expected number. TALAFI checks seven possible causes, none explains the gap, so it says unexplained instead of guessing.

*[Click 4: the approval]*

Noura proposes minus three in the WMS. Khalid approves it; Noura cannot approve her own proposal. TALAFI sends the instruction and writes nothing itself.

*[Click 5: the outcome]*

Two orders are protected. SO-10022 is still one unit short, and the client hears about it now, from the planning desk, not at the dock.

## Slide 5: Same labour, fewer short orders (45 s, 2:50 to 3:35)

*[Slide opens]*

Does it hold beyond one example? We built a warehouse simulator and gave every policy the same 90 counting minutes a day, over 20 runs of 14 days.

*[Click 1: the baselines]*

Without counting: 4.9 short order lines per fortnight. Random counts, ABC cycle counting and largest gap first land between 4 and 4.9.

*[Click 2: TALAFI]*

TALAFI's order-aware rules: 3.2. That is 1.65 fewer than largest gap first, and the whole confidence interval is below zero. The model on top helps a little but not significantly, so the rules stay the default.

*[Click 3: the four FLOW KPIs]*

FLOW's targets: accuracy from 96.8 to 99.5 percent, oversold lines from 149 a month to under 40. Our evidence is synthetic: 35 percent fewer short lines, while ABC still keeps records more accurate, so we run beside it. The other two we have not simulated. No FLOW outcomes yet.

## Slide 6: Start without replacing existing systems (45 s, 3:35 to 4:20)

*[Slide opens]*

Adoption starts without touching your systems.

*[Click 1: the five stages]*

First, authorised read-only exports for one zone. Then four to six weeks in shadow mode, recording every count against the book quantity. Then a controlled pilot with a fixed random-audit share, recalibration on your own history against your four KPI targets, and only after sign-off, an authorised integration.

*[Click 2: product evidence and guardrails]*

What you get on day one is already built: the daily reconciliation and the exception queue grouped by likely cause. The guardrails hold throughout: read-only, blind counts, four-eyes approval, a full audit trail, and a core that keeps working with the AI offline.

## Slide 7: Protect the next shipment (30 s, 4:20 to 4:50)

*[Rails join by themselves]*

TALAFI does not replace the ERP, the WMS or the people on the floor. It joins three records into one verified decision, made by a person, before the order is picked.

*[Click 1: the close]*

Protect the next shipment, not just the inventory record. TALAFI. Predict. Prioritize. Prevent. Thank you.

## Rehearsal notes

- Run `npm run demo:reset` within the hour before presenting if you plan to show the live product; the slide 4 screens are already in the deck, so the pitch does not depend on the app, the network or any external API.
- Slide 4 is 75 seconds for six steps: about 12 seconds a step. If you run long, drop the second sentence of steps 3 and 4.
- Slide 5: say "synthetic" out loud. Judges will ask; it is better that they heard it first.
- If the projector cannot play animations, use the PDF: every slide is complete without builds, and slide 4 shows all six steps at once.
