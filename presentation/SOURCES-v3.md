# Sources and evidence: v3 pitch decks

This file lists every figure in `TALAFI_Pitch_EN.pptx` and `TALAFI_Pitch_AR.pptx`, the file it comes from, and what kind of figure it is. Paths are relative to the repository root.

## Kinds of figure

- **Brief:** stated in FLOW's challenge brief, as restated in `TALAFI_MASTER_IMPLEMENTATION.md` section 1.
- **Demo:** read from the seeded synthetic demo tenant (`fixtures/demo/`), shown in real product screenshots.
- **Synthetic:** produced by the policy simulation or the model evaluation on synthetic worlds.
- **Measured:** measured on this laptop against the synthetic demo.
- **Target:** a pilot hypothesis. Not a result.

No figure comes from real FLOW data, because none was used.

## Primary slides

| Slide | Figure | Kind | Source |
| --- | --- | --- | --- |
| 1 | ERP 15, WMS 12, shelf 10; 5 units cannot ship | Brief, illustrative | `TALAFI_MASTER_IMPLEMENTATION.md` §1 ("illustrative, not actual warehouse measurements"); `PRESENTATION_FACTS.md` |
| 2 | 48-hour order-to-dispatch commitment, including peaks | Brief | `TALAFI_MASTER_IMPLEMENTATION.md` §1 |
| 2 | Four causes: posting delay, duplicate, unrecorded damage, picking error | Brief | `TALAFI_MASTER_IMPLEMENTATION.md` §1 |
| 2 | Warehouse drawing | Original vector art, conceptual | `presentation/build-v3/art.mjs`; labelled "not DC 407" on the slide |
| 3 | Three mechanisms; never writes to source systems | Product design | `PRODUCT.md`, `docs/architecture.md`, `docs/domain-rules.md` |
| 4 | Risk rank 12 of 86; 18 of 20 units exposed; plan 42 of 50; shelf 17 vs 20; correction −3; 2 of 3 orders protected | Demo | Screenshots of the demo tenant (seeded scenario, 11 Dec), `presentation/assets/v3/s4-*.png`; order lines SO-10020, SO-10021, SO-10022 for SKU-70022 in the demo database |
| 5 | Short lines: none 4.90, random 4.65, largest gap 4.85, ABC 4.00, rules 3.20, rules+model 3.05 | Synthetic | `artifacts/lab/saved-run-v1.json`; `docs/evaluation.md`; `PRESENTATION_FACTS.md` |
| 5 | −1.65 [−2.32, −0.98] vs largest gap; −0.80 [−1.28, −0.32] vs ABC; model −0.15 [−0.31, 0.01] | Synthetic | same |
| 5 | Accuracy: ABC 90.8%, rules 84.9% | Synthetic | same |
| 5 | +2 pp, −15%, −30% (the Q&A adds −25% oversold lines) | Target | `PRESENTATION_FACTS.md` (pilot hypotheses) |
| 6 | 4 to 6 weeks, one zone, read-only exports, shadow mode | Proposal | `PRESENTATION_FACTS.md` (pilot ask) |
| 6 | Reconciliation and exception screens | Demo | Screenshots, `presentation/assets/v3/ev-*.png` |
| 7 | No figures | | |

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
| Tests | Tests 70 / 13 / 78 | Measured | `docs/readiness-report.md` (2026-12-12) |
| Unknown data | SKU-70085 missing in ERP, shown as "Not comparable" | Demo | `fixtures/demo/manifest.json`; screenshot |
| Pilot needs | Data and decisions a pilot needs; PDPL and NCA review | Proposal | `docs/status.md`, `docs/security.md` |
| Footprint | 8 GB laptop; 262 KB client JavaScript; pages 13 to 60 ms; plan under 0.01 s; agent about 0.29 s; zero AI cost | Measured | `PRESENTATION_FACTS.md` (footprint, measured 2026-12-11) |

## Things the decks deliberately do not claim

- No real FLOW, DC 407 or IKEA outcome. Pilot figures are targets.
- No integration with FLOW's WMS or the client's ERP. The demo reads CSV exports, and the source-system acknowledgement is simulated and labelled as such.
- No full-site scale figure, no deployment price, no penetration test and no certification.
- Morph transitions are written into the file but have not been checked in PowerPoint. See `VISUAL-QA.md`.

## Superseded figure

`PRESENTATION_FACTS.md` still lists the older test counts (61 / 13 / 47). The decks use the newer counts from `docs/readiness-report.md`.
