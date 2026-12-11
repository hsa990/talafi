# TALAFI pitch: timed script and presenter notes

- Format: 5 minutes, then 2 minutes of questions. The pitch is 290 seconds over 7 slides, one per Presentation Mode scene (/presentation); slides 8 to 22 are backup for questions or a failed demo.
- Generated from `presentation/build/content.js`, the same source as the decks. Edit there and run `node make-scripts.js`.
- Rules while speaking: every figure is from the synthetic demo warehouse or the simulation unless the slide cites an outside source. Pilot targets are hypotheses, never results.

## Timed run sheet

| Time | Slide | What must land |
| --- | --- | --- |
| 0:00 to 0:20 | 1. An order for 15 is confirmed. Which number do you trust? | This morning an order for fifteen units is confirmed. The ERP says fifteen. The WMS says twelve. The shelf holds ten. |
| 0:20 to 0:55 | 2. Small slips at every handover pull the three truths apart | Stock moves through receiving, put-away, storage, damage and recovery, picking and dispatch. At every handover a record can slip: a posting arrives late, a transaction is posted twice, damage is set aside but never recorded, a picker takes six instead of five. |
| 0:55 to 1:35 | 3. An assurance layer above ERP and WMS | TALAFI is an assurance layer above the ERP and the WMS. It is not a fourth ledger and it never posts stock. It reads the exports FLOW already has, reconciles them, and answers three questions. |
| 1:35 to 2:50 | 4. Live: one SKU from hidden risk to protected orders | LIVE: Presentation Mode scene 4 (press → for each step). |
| 2:50 to 3:35 | 5. Does it work? Same minutes, more orders protected | Does it work? With the same 180 minutes, the order-aware plan protects 42 lines; counting the biggest gaps first protects 19. |
| 3:35 to 4:20 | 6. Start in shadow mode, earn every next step | How FLOW starts. Stage one: authorised exports and data checks. Stage two: daily reconciliation in shadow mode, changing nothing. Stage three: a one-zone pilot. Stage four: evaluation and calibration. Stage five: API integration, only if the pilot earns it. |
| 4:20 to 4:50 | 7. Protect the next shipment, not just the inventory record. | Three records will always disagree somewhere. TALAFI does not add a fourth. It turns the disagreement into one decision: what to check, in what order, and what to tell the customer. |

## Slide-by-slide notes

### Pitch

#### Slide 1: An order for 15 is confirmed. Which number do you trust?

**Time:** 0:00 to 0:20

**Say:**

> This morning an order for fifteen units is confirmed. The ERP says fifteen. The WMS says twelve. The shelf holds ten.
> If all fifteen are promised and there is no other stock, five units fail at the pick face, in front of the customer.
> These are the illustrative figures from FLOW's case.

#### Slide 2: Small slips at every handover pull the three truths apart

**Time:** 0:20 to 0:55

**Say:**

> Stock moves through receiving, put-away, storage, damage and recovery, picking and dispatch. At every handover a record can slip: a posting arrives late, a transaction is posted twice, damage is set aside but never recorded, a picker takes six instead of five.
> Each error is small. Together they pull the three truths apart.
> The real problem is timing. Under FLOW's 48-hour dispatch commitment, a gap found at the pick face is already a customer problem. And when ERP and WMS agree, that still proves nothing about the shelf.

#### Slide 3: An assurance layer above ERP and WMS

**Time:** 0:55 to 1:35

**Say:**

> TALAFI is an assurance layer above the ERP and the WMS. It is not a fourth ledger and it never posts stock. It reads the exports FLOW already has, reconciles them, and answers three questions.
> Where is a record most likely wrong? Predictive intelligence estimates discrepancy risk. Which checks protect the most orders today? Optimisation chooses feasible counts within the labour on shift. Is the fix proven? A blind count and a supervisor's approval come before anything changes.
> Predict. Prioritize. Prevent.

#### Slide 4: Live: one SKU from hidden risk to protected orders

**Time:** 1:35 to 2:50

**On the slide:** Synthetic tenant. Backup slides 8 to 10 show the same screens.

**Say:**

> LIVE: Presentation Mode scene 4 (press → for each step).
> This is the running product on synthetic data. SKU-70022: ERP and WMS both say 20, so reconciliation sees nothing wrong. The model ranks this position 12 of 86: it has not been counted for 42 days and it moves fast. Three orders need 18 units today.
> With 180 minutes and two operators, the optimiser covers 42 of 50 at-risk lines, against 19 for counting the biggest gaps first, and this position is in the plan.
> Omar counts blind and never sees the expected quantity. He finds 17. Now the gap is confirmed, not predicted. TALAFI checks five known causes; none matches, so it says unexplained and asks for event history instead of guessing.
> The controller proposes a WMS correction; the supervisor approves it as an instruction, not a write. Two orders are protected. SO-10022 is still one unit short, and we say so: fixing a record does not create stock.

#### Slide 5: Does it work? Same minutes, more orders protected

**Time:** 2:50 to 3:35

**On the slide:** Simulated warehouse with hidden true stock, equal labour and common random numbers. Not FLOW results.

**Say:**

> Does it work? With the same 180 minutes, the order-aware plan protects 42 lines; counting the biggest gaps first protects 19.
> In the simulated warehouse, 20 runs with equal labour and the same safety rules: periodic rotation leaves 4.65 short lines per fortnight, ABC 4.00, order-aware counting 3.20. The AI-enhanced plan reaches 3.05, but its gain over the rules is not statistically significant, so rules stay the default and the model is optional.
> Honesty cuts both ways: ABC ends with better record accuracy, because we spend minutes on orders, not on the book. These are synthetic results. FLOW's four KPIs are pilot targets, not achievements.

#### Slide 6: Start in shadow mode, earn every next step

**Time:** 3:35 to 4:20

**Say:**

> How FLOW starts. Stage one: authorised exports and data checks. Stage two: daily reconciliation in shadow mode, changing nothing. Stage three: a one-zone pilot. Stage four: evaluation and calibration. Stage five: API integration, only if the pilot earns it.
> TALAFI replaces neither the WMS nor the ERP. Counts are blind, in safe windows, by authorised people and equipment. Damage is quarantined, every decision is audited, and staff data follows Saudi data protection rules.
> The first deliverable is simple: a Monday-morning reconciliation report on one page, before the first wave. The four KPI targets are hypotheses for the pilot.

#### Slide 7: Protect the next shipment, not just the inventory record.

**Time:** 4:20 to 4:50

**On the slide:** Three records will always disagree somewhere. TALAFI turns the disagreement into one decision: what to check, in what order, and what to tell the customer.

**Say:**

> Three records will always disagree somewhere. TALAFI does not add a fourth. It turns the disagreement into one decision: what to check, in what order, and what to tell the customer.
> Protect the next shipment, not just the inventory record. TALAFI: Predict. Prioritize. Prevent. Thank you.
> For questions: press J in Presentation Mode for Judge Evidence Mode. Backup slides start at 8.

### Backup slides (use only when asked or when the demo fails)

#### Slide 8: Backup: control tower and reconciliation

**Say:**

> Use if the live demo fails at the first two stops. Point at the 30 of 57 summary, then the SKU-70015 row.

#### Slide 9: Backup: verification plan

**Say:**

> Use if the plan step fails live, or when a judge asks how coverage is defined.

#### Slide 10: Backup: floor app and cases

**Say:**

> Phone screens are 390 px wide, as on a floor device. The expected quantity is absent from the screen and from the API response.

#### Slide 11: Backup: one shift agent run

**Say:**

> Every step and number on this screen is read back from the database and audited.

#### Slide 12: Backup: The shift changed. The plan follows.

**Time:** Backup

**On the slide:** Scenario I, synthetic tenant, OR-Tools CP-SAT; identical on three clean resets. One scenario, not a statistical evaluation.

**Say:**

> What you just saw: carrying on protects 38 of 52 lines and none of the urgent ones. The re-plan protects 41, all three urgent lines included, and shows the one line it gives up.
> The agent cannot approve. A supervisor decides.

#### Slide 13: Backup: Safe to do, quick to do, hard to do wrong

**Time:** Backup

**Say:**

> Your own test for a fix: safe, quick, hard to do wrong?
> Blind counts never show the expected number. Segregation of duties is a database constraint. Live aisles are never scheduled without an access window.
> If Python or the internet fails, the core keeps working. 161 tests pass, and 41 of 41 security probes, a self-assessment.

#### Slide 14: Backup: A pilot the site can start on Monday

**Time:** Backup

**Say:**

> The pilot: one zone, read-only exports, six weeks in shadow mode, measured against random audits on your four KPIs.
> These targets are hypotheses we want to test with you, not results.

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

> Test counts from runs on 2026-12-12; the 41 security probes ran on 2026-12-11. Details and open items: docs/security.md and docs/test-report.md.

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
