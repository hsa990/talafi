# TALAFI: judge Q&A (English)

There are two minutes for questions. Each answer below takes 15 to 25 seconds to say: lead with the first sentence and stop there unless asked for more. The **Show** line names the pitch slide to go back to, when one helps. There are no backup slides, so the rest is said, not shown. Every figure comes from `PRESENTATION_FACTS.md`, `docs/evaluation.md` or `docs/security.md`. All results are synthetic, so say so.

## The ten most likely questions

### 1. Why not use the WMS cycle count that FLOW already has?

Keep it. ABC cycle counting counts by item value and calendar. It does not know which order lines are due today. TALAFI decides which shelf to count by the orders that depend on it, within the minutes on shift. In our simulation, ABC kept records slightly more accurate (90.8% against 84.9%), but TALAFI's rules left fewer short order lines (3.20 against 4.00 per fortnight, difference −0.80, 95% CI −1.28 to −0.32). The two can run side by side.
**Show:** slide 5.

### 2. What is actually new here?

Three things working together. Each order line is mapped to the shelf evidence it depends on. An exact solver picks the counts that protect the most order lines within the labour and safety limits. A blind count and an approval by someone other than the proposer close the loop. Reconciliation reports compare records. TALAFI decides what to check next, and why.
**Show:** slide 3.

### 3. Why do you need AI at all?

Records that agree can still be wrong: SKU-70022 showed ERP 20 and WMS 20, and the shelf had 17. A record comparison misses that case. The model ranks such positions by risk (PR-AUC 0.442 against 0.292 for a rules index). We are honest about its limits. In the policy simulation it adds only −0.15 short lines over the rules, which is not significant, so the rules are the default and the model is an option. The optimiser is exact mathematics, not a language model. AI cost is zero.
**Show:** slide 4, step 1.

### 4. Your data is synthetic. Why should we believe any of it?

Treat the results as evidence that the method works, not as a forecast. The software is real and tested. The world it runs on is simulated, and every figure says so. That is why we ask for a shadow pilot. It needs read-only exports for one zone over 4 to 6 weeks, with counts recorded against the book quantity. It tests four hypotheses: +2 pp accuracy, −25% oversold lines, −15% adjustment value and −30% resolution time. None of these is a result yet.
**Show:** slides 5 and 6.

### 5. What are the model's limits?

There are four:
- It is overconfident at the top. The highest band predicts 0.96 but observed 0.56, on only 32 cases, so scores are a ranking, not a probability.
- It was trained on a single synthetic site with no real seasonality.
- CatBoost scored slightly higher on the test set (0.449), but we kept the model chosen on validation.
- It must be retrained and re-validated on FLOW history before any operational use.

**Show:** slide 5, the model line.

### 6. Could TALAFI make a wrong adjustment?

TALAFI makes no adjustment at all. It never writes to ERP or WMS. A correction is a proposal backed by a blind count, and the counter never sees the expected quantity. A different person must approve it: the proposer cannot, and neither can an admin. It then goes to the system owner as an instruction. Every step is in the audit trail.
**Show:** slide 4, steps 4 and 5.

### 7. How does it integrate with our systems?

It starts with files you already have: ERP and WMS snapshot and event exports, read-only. Nothing is installed in your systems. A scheduled feed comes only after evaluation and your sign-off, and even then TALAFI does not post adjustments. Acknowledgement from the source system is simulated in the demo and labelled as simulated.
**Show:** slide 6.

### 8. Is it secure?

We ran a self-assessment on the synthetic tenant: 41 of 41 live probes passed after we fixed 9 findings, 1 of them high. There are 70 unit and integration tests, 13 Python tests and 78 browser tests. Still open, and disclosed: 4 high npm advisories in the Prisma build-time chain, which are not in the server bundle. The probes date from 11 December; routes added since are covered by the browser role and same-origin tests, and the probes were not re-run. This is not a penetration test or a certification. An independent test comes before real data.

### 9. Will it scale to the whole DC?

Here is what we measured. It runs on one 8 GB laptop. Pages render in 13 to 60 ms. The 50-line plan solves in under 0.01 s, and the agent runs in about 0.29 s. We have not measured full-site scale, with many zones and real event volumes, and we do not claim a figure. The pilot will measure it. The planner works zone by zone, which bounds each solve.

### 10. Is this feasible for FLOW, and what do you need from us?

Yes, it starts small. We need:
- authorised read-only exports for one zone;
- count history with the book quantity at count time;
- pick times, count durations, safety classes and staff qualifications;
- a named proposer and approver.

Before real data: a data processing agreement, a PDPL review, and confirmation of which NCA controls apply.
**Show:** slide 6.

## Other questions

**What happens if the AI or the network fails?** The core keeps working. With the intelligence service down, the TypeScript fallback still plans 42 of 50 lines in 175 minutes. A hung service falls back in 1.6 s. With no language model, the copilot answers in evidence mode.

**What does the copilot do?** It answers questions from the same read-only tools as the screens: exposure, risk, cases, reconciliation, plan. It cannot change, approve or post anything. By default it runs in evidence mode with no language model and no external calls. An optional model provider can be switched on only with an approved key, and the demo runs without one.

**Why should we trust a count over the record?** We do not trust it blindly. The count is blind, the case lists five possible causes with their evidence, and an unexplained gap stays "unexplained". A different person approves before anything is sent.

**What about missing or stale data?** It is shown as unknown, not comparable or not counted, never as zero. For example, SKU-70085 is missing in ERP and shows "Not comparable".

**How did you get 42 against 19?** The same 50 open lines, the same workers and the same 180 minutes. CP-SAT chooses counts to cover whole order lines before their pick time. "Largest record gap first" counts the biggest differences, regardless of orders.

**Is the shift agent autonomous?** No. It re-plans after a disruption (38, 39 or 41 of 52 lines across three options, with all 3 urgent lines included), and a supervisor approves. It has no tool to approve, count, correct, export or adjust inventory.

**What does it cost?** It runs on one laptop, makes no paid API calls and uses no language model. We have not priced a deployment. Hosting, monitoring and a penetration test are listed costs to plan in the pilot.

**Is the Arabic real?** Yes. The interface, the decks and these answers have real Arabic translations, with right-to-left layouts. Codes and numbers stay left to right.

**Is the warehouse on slide 2 FLOW's DC 407?** No. It is a conceptual drawing, labelled on the slide. The four causes are the ones named in FLOW's challenge brief.

**Is the 15/12/10 example real?** It is the illustrative example from FLOW's brief, reproduced in our synthetic demo. It is not a DC 407 measurement.
