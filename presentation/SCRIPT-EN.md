# TALAFI pitch: timed script and presenter notes

- Format: 5 minutes of pitch, then 2 minutes of questions. Slides 1 to 10 are the pitch; slides 11 to 22 are backup for questions or a failed demo.
- Generated from `presentation/build/content.js`, the same source as the decks. Edit there and run `node make-scripts.js`.
- Rules while speaking: every figure is from the synthetic demo warehouse or the simulation unless the slide cites an outside source. Pilot targets are hypotheses, never results.

## Timed run sheet

| Time | Slide | What must land |
| --- | --- | --- |
| 0:00 to 0:20 | 1. 30 of 57 order lines go to pick on stock nobody has verified. | Eight o'clock at a distribution centre. Thirty of fifty-seven open order lines are about to be picked against stock nobody has looked at, and nine units are already known to be short. |
| 0:20 to 0:50 | 2. One stock, three truths, five units oversold | This is your challenge in one picture. Same SKU: the ERP says 15, the WMS says 12, the shelf has 10. Orders are booked against the larger number, so five units are promised that do not exist. |
| 0:50 to 1:10 | 3. Counts chase gaps. Shorts hit orders. | Today the counting minutes go to the biggest record gaps, or to ABC classes. The short is found at dispatch and investigated afterwards, when the customer has already felt it. |
| 1:10 to 1:30 | 4. An assurance layer, not a fourth ledger | TALAFI is an assurance layer, not a fourth ledger. It reads the exports you already have, finds the exposed order lines, plans the counts, and runs each gap to an approved correction. |
| 1:30 to 3:30 | 5. Live: one shift at DC 407 (synthetic) | LIVE DEMO. Follow DEMO-SCRIPT.md. |
| 3:30 to 3:50 | 6. The shift changed. The plan follows. | What you just saw: carrying on protects 38 of 52 lines and none of the urgent ones. The re-plan protects 41, all three urgent lines included, and shows the one line it gives up. |
| 3:50 to 4:20 | 7. Same minutes, more order lines protected | With the same 180 minutes, the order-aware plan protects 42 lines; counting the largest gaps first protects 19. |
| 4:20 to 4:40 | 8. Safe to do, quick to do, hard to do wrong | Your own test for a fix: safe, quick, hard to do wrong? |
| 4:40 to 4:55 | 9. A pilot the site can start on Monday | The pilot: one zone, read-only exports, six weeks in shadow mode, measured against random audits on your four KPIs. |
| 4:55 to 5:00 | 10. Count where the orders are. | Count where the orders are. Our ask: one zone and six weeks. The live link is on screen. Thank you. |

## Slide-by-slide notes

### Pitch

#### Slide 1: 30 of 57 order lines go to pick on stock nobody has verified.

**Time:** 0:00 to 0:20

**On the slide:** TALAFI finds them at 08:00 and plans the few blind counts that protect the most of them, before the pick.

**Say:**

> Eight o'clock at a distribution centre. Thirty of fifty-seven open order lines are about to be picked against stock nobody has looked at, and nine units are already known to be short.
> We built TALAFI to find those lines before the pick, not after the customer calls.
> Say once: every figure today comes from our synthetic demo warehouse.

#### Slide 2: One stock, three truths, five units oversold

**Time:** 0:20 to 0:50

**On the slide:** The demo reproduces the challenge example as SKU-70015.

**Say:**

> This is your challenge in one picture. Same SKU: the ERP says 15, the WMS says 12, the shelf has 10. Orders are booked against the larger number, so five units are promised that do not exist.
> The causes are ordinary: posting delays, double postings, unrecorded damage, picking errors.
> And it is not rare. A study of nearly 370,000 records across 37 stores found 65 percent of them inaccurate.
> If asked about the $1.73 trillion: it is IHL Group's 2025 estimate as published by Board; we have not read the primary report.

#### Slide 3: Counts chase gaps. Shorts hit orders.

**Time:** 0:50 to 1:10

**On the slide:** With equal counting minutes, order-aware counting left 3.2 short lines per 14 days against 4.0 for ABC (simulation, slide 7).

**Say:**

> Today the counting minutes go to the biggest record gaps, or to ABC classes. The short is found at dispatch and investigated afterwards, when the customer has already felt it.
> TALAFI turns that around: reconcile at eight, see which order lines are exposed, and count those first.

#### Slide 4: An assurance layer, not a fourth ledger

**Time:** 1:10 to 1:30

**Say:**

> TALAFI is an assurance layer, not a fourth ledger. It reads the exports you already have, finds the exposed order lines, plans the counts, and runs each gap to an approved correction.
> It never writes back. Unknown is never zero. Whoever proposes cannot approve.

#### Slide 5: Live: one shift at DC 407 (synthetic)

**Time:** 1:30 to 3:30

**On the slide:** If anything fails, backup slides 11 to 14 show the same screens.

**Say:**

> LIVE DEMO. Follow DEMO-SCRIPT.md.
> Switch to the browser now. Keep to five stops, about 20 to 40 seconds each.
> Fallback: if the laptop app fails, open talafi-demo.netlify.app/demo (fallback solver: quote 42 of 50 and 32 to 37 of 51 there). If everything fails, use backup slides 11 to 14.

#### Slide 6: The shift changed. The plan follows.

**Time:** 3:30 to 3:50

**On the slide:** Scenario I, synthetic tenant, OR-Tools CP-SAT; identical on three clean resets. One scenario, not a statistical evaluation.

**Say:**

> What you just saw: carrying on protects 38 of 52 lines and none of the urgent ones. The re-plan protects 41, all three urgent lines included, and shows the one line it gives up.
> The agent cannot approve. A supervisor decides.

#### Slide 7: Same minutes, more order lines protected

**Time:** 3:50 to 4:20

**On the slide:** Simulated warehouse with hidden true stock, equal labour and common random numbers. Not FLOW results.

**Say:**

> With the same 180 minutes, the order-aware plan protects 42 lines; counting the largest gaps first protects 19.
> In simulation over 20 runs with equal labour, short order lines fell from 4.9 to 3.2 per fortnight, significantly better than ABC.
> What did not work: the risk model ranks better but did not significantly cut short lines, so the transparent rules stay the default. The product's own lab page says so.

#### Slide 8: Safe to do, quick to do, hard to do wrong

**Time:** 4:20 to 4:40

**Say:**

> Your own test for a fix: safe, quick, hard to do wrong?
> Blind counts never show the expected number. Segregation of duties is a database constraint. Live aisles are never scheduled without an access window.
> If Python or the internet fails, the core keeps working. 121 tests pass, and 41 of 41 security probes, a self-assessment.

#### Slide 9: A pilot the site can start on Monday

**Time:** 4:40 to 4:55

**Say:**

> The pilot: one zone, read-only exports, six weeks in shadow mode, measured against random audits on your four KPIs.
> These targets are hypotheses we want to test with you, not results.

#### Slide 10: Count where the orders are.

**Time:** 4:55 to 5:00

**On the slide:** TALAFI finds the gap, sees the order line at risk and plans the count. People make every decision.

**Say:**

> Count where the orders are. Our ask: one zone and six weeks. The live link is on screen. Thank you.
> Leave this slide up during questions. Backup slides start at 11.

### Backup slides (use only when asked or when the demo fails)

#### Slide 11: Backup: control tower and reconciliation

**Say:**

> Use if the live demo fails at the first two stops. Point at the 30 of 57 summary, then the SKU-70015 row.

#### Slide 12: Backup: verification plan

**Say:**

> Use if the plan step fails live, or when a judge asks how coverage is defined.

#### Slide 13: Backup: floor app and cases

**Say:**

> Phone screens are 390 px wide, as on a floor device. The expected quantity is absent from the screen and from the API response.

#### Slide 14: Backup: one shift agent run

**Say:**

> Every step and number on this screen is read back from the database and audited.

#### Slide 15: Backup: policy lab method and results

**On the slide:** Normal regime, means per seed over 14 days; 955.6 order lines due per seed on average. Source: docs/evaluation.md.

**Say:**

> For the "did you compare with equal labour" question. Every policy had the same minutes, audits, seeds and warm-up.

#### Slide 16: Backup: the risk model, reported honestly

**Say:**

> For "the AI is decoration". Answer: the model is real and evaluated; it ranks better but does not cut shorts significantly, and we say so.

#### Slide 17: Backup: architecture under failure (measured)

**Say:**

> Measured on 2026-12-11. Never quote 38 to 41 when the fallback solver is running.

#### Slide 18: Backup: security and quality evidence

**Say:**

> All passing on 2026-12-11. Details and open items: docs/security.md and docs/test-report.md.

#### Slide 19: Backup: integration and data rules

**Say:**

> For "integration will take a year". A pilot starts read-only in shadow mode; nothing writes back.

#### Slide 20: Backup: business model and scale (proposal)

**Say:**

> Do not invent a price or a market size if asked. Say the pilot sets the price.

#### Slide 21: Backup: limits we state openly

**Say:**

> Say these before a judge has to drag them out.

#### Slide 22: Backup: sources

**Say:**

> Full evidence map, with measured versus estimated figures: presentation/REFERENCES.md.
