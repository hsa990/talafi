# TALAFI: judge Q&A (English)

There are two minutes for questions. Each answer below takes 15 to 25 seconds to say: lead with the first sentence and stop there unless asked for more. The **Show** line names the pitch slide to go back to, when one helps. There are no backup slides, so the rest is said, not shown. Every figure comes from `PRESENTATION_FACTS.md`, `docs/evaluation.md`, `docs/security.md` or FLOW's Challenge 3 brief. TALAFI results are synthetic, so say so; the A-1187 case, the monthly tables and the KPI targets are FLOW's own.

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

Treat the results as evidence that the method works, not as a forecast. The software is real and tested. The world it runs on is simulated, and every figure says so. That is why we ask for a shadow pilot. It needs read-only exports for one zone over 4 to 6 weeks, with counts recorded against the book quantity. It measures FLOW's own four targets from a shadow-mode baseline: accuracy from 96.8% to at least 99.5%, oversold lines from 149 a month to under 40, the adjustment index from 118 to under 50, and time to resolve from 6.5 days to 2 or less. We do not claim we will hit them; the pilot will show how far we get.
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

We ran a self-assessment on the synthetic tenant: 41 of 41 live probes passed after we fixed 9 findings, 1 of them high. There are 76 unit and integration tests, 13 Python tests and 78 browser tests. Still open, and disclosed: 4 high npm advisories in the Prisma build-time chain, which are not in the server bundle. The probes date from 11 December; routes added since are covered by the browser role and same-origin tests, and the probes were not re-run. This is not a penetration test or a certification. An independent test comes before real data.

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

**Why should we trust a count over the record?** We do not trust it blindly. The count is blind, the case checks seven possible causes, covering all six of FLOW's root-cause categories, and lists the evidence for each, and an unexplained gap stays "unexplained". A different person approves before anything is sent.

**What about missing or stale data?** It is shown as unknown, not comparable or not counted, never as zero. For example, SKU-70085 is missing in ERP and shows "Not comparable".

**How did you get 42 against 19?** The same 50 open lines, the same workers and the same 180 minutes. CP-SAT chooses counts to cover whole order lines before their pick time. "Largest record gap first" counts the biggest differences, regardless of orders.

**Is the shift agent autonomous?** No. It re-plans after a disruption (38, 39 or 41 of 52 lines across three options, with all 3 urgent lines included), and a supervisor approves. It has no tool to approve, count, correct, export or adjust inventory.

**What does it cost?** It runs on one laptop, makes no paid API calls and uses no language model. We have not priced a deployment. Hosting, monitoring and a penetration test are listed costs to plan in the pilot.

**Is the Arabic real?** Yes. The interface, the decks and these answers have real Arabic translations, with right-to-left layouts. Codes and numbers stay left to right.

**Is the warehouse on slide 2 FLOW's DC 407?** No. It is a conceptual drawing, labelled on the slide. The five events pinned on it, with their quantities and dates, are from the A-1187 history in FLOW's brief.

**Is the A-1187 case real data?** It is FLOW's case from the Challenge 3 brief. We rebuilt it line by line (below). The demo tenant is separate and synthetic; its scenario A (SKU-70015: ERP 15, WMS 12, shelf 10) follows the example in FLOW's earlier one-page brief.

**Why does the product say "seven causes" when the brief has six?** We split two of FLOW's categories to point at different evidence: posting delay is either pending or overdue, and picking error is either a wrong location or a wrong quantity. Every hypothesis maps to exactly one of FLOW's six categories (`FLOW_CATEGORY` in `apps/web/lib/domain/hypotheses.ts`).

## FLOW's case: article A-1187, rebuilt

Use this when a judge asks about the item history. Quantities and dates are from the brief.

**Where the three records split**

| # | Date | Event | Shelf | WMS | ERP | Split | Root cause |
|---|---|---|---|---|---|---|---|
| 6 | Wed 4 Nov 10:15 | GR 90413 resent after a timeout; ERP posts it twice | 106 | 106 | 154 | **ERP leaves WMS (+48)** | Double posting |
| 9 | Mon 9 Nov 15:10 | Forklift damages 30 units; moved to Recovery, no WMS transaction | 58 | 88 | 136 | **Shelf leaves WMS (−30)** | Unrecorded damage |
| 12 | Thu 12 Nov 09:30 | Picker scans 07-14-C (A-1178, white) but takes 16 grey boxes from 07-14-B | 26 | 72 | 120 | **Shelf falls further (−16)** | Picking error |
| 14 | Sat 14 Nov 12:30 | 12 units returned from Store 198, left in the returns area, not booked | 26 | 72 | 120 | Stock in the building, in no record | Returns not booked same day |
| 16 | Sun 15 Nov 23:00 | Nightly batch fails; SO 32105 (−8) never reaches the ERP; no alert | 18 | 64 | 120 | **ERP misses −8** | Posting delay |

- **Shelf vs WMS, 46 units** = 30 unrecorded damage + 16 picking error.
- **WMS vs ERP, 56 units** = 48 double posting + 8 posting delay. ERP vs shelf is 102 = 46 + 56.
- The receipt itself was right (ASN 96 = 2 × 48 received), so there is no receiving discrepancy in this history.

**Stock still in the building, and how to book it**
- **30 damaged units in Recovery:** move them in the WMS from 07-14-B to a damaged or Recovery status (not sellable), then decide scrap, repair or return to vendor; the ERP follows through the interface.
- **12 returned units (RET 4410):** book the return receipt, inspect, and put away to 07-14-B if sellable. Until then they are in no record.
- **Also:** 07-14-C (A-1178) now holds 16 more white boxes than its WMS shows, and Store 214 has 16 grey boxes it did not order. Link claim CLM 7781 to both locations and correct A-1178's WMS balance.
- **ERP fixes:** reverse the duplicate GR 90413 (−48) and re-send SO 32105 (−8). After all of the above the records agree.

**Earliest point each gap could have been caught**

| Gap | Earliest catch | Check or alert | In TALAFI today |
|---|---|---|---|
| Double posting, 4 Nov | At posting, 10:15 | Reject a second posting of the same GR reference; otherwise the next daily WMS-vs-ERP reconciliation (ERP 154 vs WMS 106) | Daily reconciliation flags it as a suspected duplicate |
| Unrecorded damage, 9 Nov | Same shift, 15:10 | Damage must be booked before the shift ends; daily Recovery-area count against booked damaged stock | Floor damage report stays unacknowledged until the source books it |
| Picking error, 12 Nov | At the pick, 09:30 | Scan the product barcode, not only the location label; next chance 13 Nov 16:05, when the claim triggers counts at 07-14-B and 07-14-C | A blind count at 07-14-B shows the gap; the case suggests a wrong location when one position is short and another long |
| Return not booked, 14 Nov | Same day | Returns area ageing alert at 24 hours | Floor return report stays unbooked until acknowledged (added for this brief) |
| Posting delay, 15 Nov | 23:00 that night | Interface alert on a failed batch; at the latest the 06:00 daily reconciliation, before the 07:40 order | Pending and overdue postings are flagged after a grace window |

The cycle count rule (every 30 days, last on 2 Nov) would not have counted 07-14-B again until 2 December.

## The brief's five guiding questions

### Which two root causes would you fix first, and why?

**Unrecorded damage and picking error.** Over six months they caused 332 of the 632 adjustments (53%), and both are rising (damage from 28 to 38 discrepancies a month, picking from 35 to 44). They are physical errors, so no system-to-system check finds them; only the floor or a count does. Posting delay has the most discrepancies (278), but three quarters correct themselves when the late posting arrives (69 adjustments). The interface causes (posting delay and double posting, 359 discrepancies, 35%) are fixed in parallel by IT, with no floor labour: the ERP rejects a repeated reference, and a batch not confirmed by 00:30 raises an alert. That is slide 3.

### How early could each gap be detected?

At the posting: double postings, if the interface rejects a repeated reference. At the daily check: posting delays, failed batches, and damage or returns that were reported on the floor but not booked. Only at picking or by a count: picking errors and damage nobody reported. TALAFI moves the last group earlier by counting the risky positions before the order is picked. In A-1187, every slip was catchable before the 16 Nov order; the last one, the failed batch, at 23:00 the night before.

### Which items deserve more frequent counting, and how would you choose them every week?

Fast movers with orders due, plus anything with a warning sign. TALAFI's risk model already scores each position on signals like the ones in A-1187: recent damage, returns and unposted events, the ERP-WMS gap, ABC class, demand due in the next 48 hours, and days since the last count. Each day, the planner turns that ranking into counts that protect the most order lines within the minutes on shift. A fixed share of random audits keeps the ranking honest. From 4 Nov, A-1187 carried several of these signals: A class, a 48-unit ERP-WMS gap and orders due. The model is trained on synthetic data, so how high it would have ranked on real data is for the pilot to show.

### What should happen in the first hour after an exception alert, and who owns it?

The **inventory controller** owns the case from the moment it opens. This is slide 5; the owners are our proposal, to agree with the site and the client.
- **0 to 15 minutes, inventory controller:** acknowledges the case and checks the interface log, Recovery and the returns hold. No answer in 15 minutes: it goes to the supervisor.
- **15 to 30 minutes, client key user:** holds the article's available-to-promise until the count is in. This step is to agree with the client; TALAFI only flags it.
- **30 to 60 minutes, floor operator:** blind count of the location and its lookalike neighbour, at ground level only. The counter never sees the expected quantity.
- **At 60 minutes, supervisor:** tags one of FLOW's six causes and approves the correction; the proposer cannot approve their own. The instruction goes to the system owner: WMS staff for the WMS, the client for the ERP, IT for a failed interface. Order lines that will still be short go to customer service before the dock.

Every step is in the audit trail. Collecting the evidence first is how we aim to bring the 6.5 days down toward FLOW's 2-day target; we have not simulated resolution time.

### How would you prove to the client that accuracy has really improved?

- Measure FLOW's four KPIs exactly as the brief defines them, starting from a baseline taken in shadow mode before TALAFI chooses any counts.
- Report accuracy from the **random-audit** counts, not from the counts TALAFI picked. TALAFI's picks are biased toward errors and would understate accuracy.
- Compare the pilot zone with a similar zone that keeps the current process.
- Break oversold lines and adjustments down by FLOW's six root causes every week.
- Every correction carries its evidence and approver, so the client can audit any number.

## Questions about the pitch deck

### Slide 2 says the true stock was 30. How do you know?

We undo each split in FLOW's own log. Shelf 18 at 07-14-B plus the 12 returns from Store 198 lying unbooked in the returns area gives 30. That assumes the 12 returns pass inspection, and the slide says so. The 30 damaged units in Recovery are not sellable, and the 16 units shipped as A-1178 are at Store 214. So the honest promise on Monday is 30: the order for 40 ships 10 short, not 22, and the store is told before the dock.

### What about claim CLM 7781?

Store 214 reported the wrong article on 13 Nov (SO 32067), and the claim was logged without being linked to stock. Those are the 16 units of A-1187 that left as A-1178. If Store 214 sends them back and they pass inspection, 46 units become available, but not by Monday 07:40. Rule 5 on slide 4 is what links the claim to stock: a claim on an article triggers a count of the location and its lookalike neighbour.

### Why −20% and not −35%?

The fair comparison is with what FLOW does today, ABC cycle counting: 4.00 short lines per 14 days against 3.20 with TALAFI's order-aware rules, a 20% cut (95% CI −1.28 to −0.32 lines). Against no counting at all it is −35%, but nobody runs a DC with no counting. All of these are synthetic simulations (20 runs of 14 days, same 90 counting minutes a day), not FLOW results. The risk model adds a further −0.15, which is not significant, so the rules stay the default.

### Why are only two causes on the floor list?

The brief asks for two. Damage and picking error are 53% of adjustments, both rising, and only the floor can stop them. Posting delay and double posting are interface problems: IT fixes them in parallel without taking any floor labour, so they do not compete for the same people.

### Will the floor accept five new rules at peak?

Each rule is a scan step, not paperwork. A one-page card goes to each station and a buddy works the first shift. At peak the rules add seconds per carton; counting flexes to outside release waves, and the 06:00 report never stops, because it reads exports and needs nobody on the floor. Upper racks are counted with an order picker, never by climbing.
