# Sources and evidence: v3 pitch decks

This file lists every figure in `TALAFI_Pitch_EN.pptx` and `TALAFI_Pitch_AR.pptx`, the file it comes from, and what kind of figure it is. Paths are relative to the repository root.

## Kinds of figure

- **Brief:** stated in FLOW's Challenge 3 brief (the full student case brief with the A-1187 history, the monthly tables and the KPI targets), as restated in `PRODUCT.md` (Operating Context) and `PRESENTATION_FACTS.md`. The brief itself is not in the repository.
- **Demo:** read from the seeded synthetic demo tenant (`fixtures/demo/`), shown in real product screenshots.
- **Synthetic:** produced by the policy simulation or the model evaluation on synthetic worlds.
- **Measured:** measured on this laptop against the synthetic demo.
- **Target:** FLOW's KPI target from the brief. Not a result.

No TALAFI result comes from real FLOW data. The only FLOW figures are the brief's case, its anonymized monthly counts and its KPI baselines (illustrative) and targets.

## Primary slides

The deck merges v3 with the team's v4 draft; v4's slips are corrected (see the end of this file).

| Slide | Figure | Kind | Source |
| --- | --- | --- | --- |
| 1 | A-1187 at DC 407, Mon 16 Nov: ERP 120, WMS 64, shelf 18 at 07-14-B; an order for 40 ships 22 short | Brief | `PRODUCT.md` (Operating Context); `PRESENTATION_FACTS.md` (FLOW's case) |
| 2 | Five splits with event numbers and times: GR 90413 posted twice −48 ERP (event 6); SO 32105 not posted −8 (event 16); 30 damaged into Recovery −30/−30 (event 9); 16 shipped as A-1178 −16/−16 (event 12); 12 returns from Store 198 not booked +12/+12 (event 14); 46 = 30 + 16, 56 = 48 + 8 | Brief | A-1187 log in FLOW's brief, events 1 to 18; `Judge_QA_EN.md` (case rebuilt) |
| 2 | True stock 30 = shelf 18 + 12 returns; promise 30, 10 short, not 22 | Derived from the brief | Same log; assumes the 12 returns pass inspection (stated on the slide) |
| 2 | Earliest catch per split | Our analysis | Floor rules on slide 4 |
| 3 | Found / adjusted by cause, Jun to Nov: posting delay 278/69, picking error 231/158, damage 191/174, receiving 129/89, returns 105/73, double posting 81/69; damage and picking 332 of 632 (53%); interface 359 (35%); damage 91% adjusted, up 36%; picking 68% | Brief | FLOW's brief, Tables A to C; `PRESENTATION_FACTS.md` |
| 3 | Jun to Nov: discrepancies 150 → 200 (+33%), oversold lines 118 → 149 (+26%), returns not booked +47% | Brief | Same tables |
| 4 | Five floor rules, owners and their effect on A-1187 | Our proposal | Built from FLOW's six causes and the A-1187 log; owners to agree with the site |
| 5 | 06:00 runs: 5 Nov 154/106 +48; 10 Nov 136/88 +48; 16 Nov 120/64 +56 | Brief balances, replayed | A-1187 log; statuses use the app's labels (`apps/web/messages/en.json`, `ar.json`) |
| 5 | First-hour owners and times | Our proposal | To agree with the site and the client |
| 5 | Exceptions, order-risk, blind-count and approved-correction screens | Demo | `presentation/assets/v3/ev-exceptions-*.png`, `s4-6-after-*.png`, `s4-4-count-*.png`, `s4-5-approved-*.png` |
| 6 | Short lines: none 4.90, random 4.65, largest gap 4.85, ABC 4.00, rules 3.20, rules+model 3.05 | Synthetic | `artifacts/lab/saved-run-v1.json`; `docs/evaluation.md`; `PRESENTATION_FACTS.md` |
| 6 | −20% vs ABC (4.00 → 3.20), 95% CI −1.28 to −0.32; −35% vs no counting; model −0.15, not significant | Synthetic | Same |
| 6 | 25 blind counts cover 42 of 50 open lines in 180 min; largest gap first covers 19 | Demo | `docs/test-report.md`, `docs/evaluation.md` |
| 7 | Accuracy 96.8% → 99.5%+; oversold lines 149 → under 40 a month; adjustment index 118 → under 50; time to resolve 6.5 → 2 days or less | Brief (baselines illustrative), target | `PRODUCT.md`; `PRESENTATION_FACTS.md` (FLOW's case and targets) |
| 7 | Damage 91% adjusted | Brief | Table A |
| 7 | 4 to 6 weeks, one zone, read-only exports, shadow mode; week-6 comparison | Proposal | `PRESENTATION_FACTS.md` (pilot ask) |
| 8 | Live demo QR and URL | Demo | talafi-demo.netlify.app (synthetic data) |
| 9, 10 | "Q&A / Judging"; "Up Next: Team (3)" | Organisers' format | The judges' instruction to every team; Team 3 presents after us |

## Figures used only in the Q&A

There are no backup slides. These figures are spoken in answers (`Judge_QA_EN.md`, `Judge_QA_AR.md`), not shown.

| Topic | Figure | Kind | Source |
| --- | --- | --- | --- |
| Method | Pipeline; test worlds 201 to 203 never seen in training | Synthetic | `docs/evaluation.md`, `docs/model-card.md` |
| Model | PR-AUC 0.442 (CI 0.403 to 0.492) vs 0.292; ROC-AUC 0.767; Brier 0.1258 vs 0.1491; hit rate 56.2% vs 35.2%; prevalence 0.179; n 4,177 | Synthetic | `docs/evaluation.md` §1, `docs/model-card.md` |
| Model limits | Top band 0.96 predicted vs 0.56 observed (n 32); CatBoost 0.415 validation, 0.449 test | Synthetic | `docs/model-card.md` |
| Planner | 180 / 60 / 12 minutes: CP-SAT 42 / 24 / 7 vs largest gap 19 / 7 / 3 of 50 | Demo | `docs/test-report.md`, `docs/evaluation.md` |
| Shift agent | Shift agent 38 / 39 / 41 of 52, all 3 urgent lines | Demo | `docs/agent.md`, `PRESENTATION_FACTS.md` |
| Policy detail | Full normal-regime table; stress regimes (10 seeds); budget sensitivity 45 / 90 / 180 min | Synthetic | `artifacts/lab/saved-run-v1.json`, `docs/evaluation.md` |
| Architecture | Architecture | Design | `docs/architecture.md` |
| Failure handling | Fallback 42 of 50 in 175 min; agent from 32 to 37 of 51; hung service 1.6 s (was 12 s) | Measured | `PRESENTATION_FACTS.md` (failure table), `docs/security.md` (outage drills, 2026-12-11) |
| Security | 41/41 probes; 9 findings fixed, 1 high; open npm and Python advisories | Measured | `docs/security.md` (assessment 2026-12-11; not re-run after the last routes, per `docs/readiness-report.md`) |
| Tests | Tests 76 / 13 / 78 | Measured | `docs/readiness-report.md` (2026-12-12; unit and integration re-run after the root-cause update) |
| FLOW's data | Jun–Nov 2026: 1,015 discrepancies, 632 adjustments, 785 oversold lines; damage and picking error 332 of 632 adjustments (53%); posting delay 278 discrepancies but 69 adjustments; double posting 69 of 81 | Brief | `PRESENTATION_FACTS.md` (FLOW's case and targets) |
| Unknown data | SKU-70085 missing in ERP, shown as "Not comparable" | Demo | `fixtures/demo/manifest.json`; screenshot |
| Pilot needs | Data and decisions a pilot needs; PDPL and NCA review | Proposal | `docs/status.md`, `docs/security.md` |
| Footprint | 8 GB laptop; 262 KB client JavaScript; pages 13 to 60 ms; plan under 0.01 s; agent about 0.29 s; zero AI cost | Measured | `PRESENTATION_FACTS.md` (footprint, measured 2026-12-11) |

## Things the decks deliberately do not claim

- No real FLOW, DC 407 or client outcome. The client stays anonymous, as in the brief. KPI targets are FLOW's, not TALAFI results.
- No integration with FLOW's WMS or the client's ERP. The demo reads CSV exports, and the source-system acknowledgement is simulated and labelled as such.
- No full-site scale figure, no deployment price, no penetration test and no certification.
- Morph transitions are written into the file but have not been checked in PowerPoint. See `VISUAL-QA.md`.

## Superseded figure

`PRESENTATION_FACTS.md` still lists the older test counts (61 / 13 / 47). The decks use the newer counts from `docs/readiness-report.md`.

## Corrections made to the team's v4 draft

- Rule 2: the 30 damaged units were never booked. The slide says "booked on 9 Nov, not found on 16 Nov" as the rule's effect, not as what happened.
- The failed batch is flagged at 00:30 on 16 Nov, not 15 Nov.
- "Deliverable 1/2/3" labels and "agreed with the client" removed: the first-hour owners are our proposal, to agree with the client.
- The client is not named; the brief anonymizes it.
- TALAFI reads the exports and writes to neither system. It does not "run" the floor rules; people do.
- Two root causes, as the brief asks, with the interface fixed in parallel.
- The headline saving is −20% against ABC, not −35% against no counting.
- The true stock of 30 states its assumption on the slide: the 12 returns pass inspection.
