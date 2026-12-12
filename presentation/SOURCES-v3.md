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

| Slide | Figure | Kind | Source |
| --- | --- | --- | --- |
| 1 | A-1187 at DC 407, Mon 16 Nov: ERP 120, WMS 64, shelf 18 at 07-14-B; an order for 40 ships 22 short | Brief | `PRODUCT.md` (Operating Context); `PRESENTATION_FACTS.md` (FLOW's case) |
| 2 | 48-hour order-to-dispatch commitment, including peaks | Brief | `PRODUCT.md` |
| 2 | Five A-1187 events: double posting +48 (4 Nov), unrecorded damage −30 (9 Nov), picking error −16 (12 Nov), 12 returns not booked (14 Nov), posting delay −8 (15 Nov); 46 = 30 + 16, 56 = 48 + 8; found 12 days after the first split; five of six root causes | Brief | `PRODUCT.md`; `presentation/Judge_QA_EN.md` (case rebuilt) |
| 2 | Warehouse drawing | Original vector art, conceptual | `presentation/build-v3/art.mjs`; labelled "not DC 407" on the slide |
| 3 | Three mechanisms; never writes to source systems | Product design | `PRODUCT.md`, `docs/architecture.md`, `docs/domain-rules.md` |
| 4 | Seven possible causes checked (covering FLOW's six categories) | Product | `apps/web/lib/server/services/recon.ts` (checks), `apps/web/lib/domain/hypotheses.ts` |
| 4 | Risk rank 12 of 86; 18 of 20 units exposed; plan 42 of 50; shelf 17 vs 20; correction −3; 2 of 3 orders protected | Demo | Screenshots of the demo tenant (seeded scenario, 11 Dec), `presentation/assets/v3/s4-*.png`; order lines SO-10020, SO-10021, SO-10022 for SKU-70022 in the demo database |
| 5 | Short lines: none 4.90, random 4.65, largest gap 4.85, ABC 4.00, rules 3.20, rules+model 3.05 | Synthetic | `artifacts/lab/saved-run-v1.json`; `docs/evaluation.md`; `PRESENTATION_FACTS.md` |
| 5 | −1.65 [−2.32, −0.98] vs largest gap; −0.80 [−1.28, −0.32] vs ABC; model −0.15 [−0.31, 0.01] | Synthetic | same |
| 5 | Accuracy: ABC 90.8%, rules 84.9% | Synthetic | same |
| 5 | Accuracy 96.8% → 99.5%+; oversold lines 149 → under 40 a month; adjustment index 118 → under 50; time to resolve 6.5 → 2 days or less | Brief (baselines illustrative), target | `PRODUCT.md`; `PRESENTATION_FACTS.md` (FLOW's case and targets) |
| 5 | Short lines −35% (4.90 → 3.20) | Synthetic | derived from the bars above |
| 6 | 4 to 6 weeks, one zone, read-only exports, shadow mode | Proposal | `PRESENTATION_FACTS.md` (pilot ask) |
| 6 | Reconciliation and exception screens | Demo | Screenshots, `presentation/assets/v3/ev-*.png` |
| 7 | No figures | | |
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

- No real FLOW, DC 407 or IKEA outcome. KPI targets are FLOW's, not TALAFI results.
- No integration with FLOW's WMS or the client's ERP. The demo reads CSV exports, and the source-system acknowledgement is simulated and labelled as such.
- No full-site scale figure, no deployment price, no penetration test and no certification.
- Morph transitions are written into the file but have not been checked in PowerPoint. See `VISUAL-QA.md`.

## Superseded figure

`PRESENTATION_FACTS.md` still lists the older test counts (61 / 13 / 47). The decks use the newer counts from `docs/readiness-report.md`.
