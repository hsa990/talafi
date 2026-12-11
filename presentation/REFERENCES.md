# References and evidence map

Every figure in the TALAFI decks falls into one of four classes. The class decides how it may be said on stage.

| Class | Meaning | How to say it |
| --- | --- | --- |
| **Measured (synthetic)** | Measured by running this repository on 2026-12-11, in the synthetic demo warehouse | "In our demo warehouse…" Say once that all data is synthetic |
| **Simulated** | Output of the policy-lab simulator with hidden true stock, 20 runs, 95 % intervals | "In simulation, with equal labour…" Never "at FLOW" or "in practice" |
| **External** | Published by a named outside source, with its caveat | Name the source. Repeat the caveat if asked |
| **Hypothesis** | A pilot target we want to test | "A hypothesis to test", never "we will" or "we deliver" |

There are no partnerships, customer results, market-size figures or integrations claimed anywhere in the decks. Where a number is missing (price, market size, hosting cost), the decks say it is not claimed.

## External sources

1. **DeHoratius, N. and Raman, A. (2008).** Inventory Record Inaccuracy: An Empirical Analysis. *Management Science* 54(4), 627–641. doi:10.1287/mnsc.1070.0789.
   - Used on slide 2: "65 % of nearly 370,000 inventory records were inaccurate, across 37 stores of one retailer."
   - Verified against the published abstract (IDEAS/RePEc listing of the article). The figure describes one retailer's stores, not warehouses or 3PLs, and is presented that way.

2. **IHL Group (2025), inventory distortion study, as published by Board.**
   - Used only on the sources slide (22); dropped from the 7-scene pitch. Earlier decks quoted: "$1.73 trillion lost a year in retail to out-of-stocks and overstocks, 6.5 % of global retail sales."
   - Source read: Board, "The $1.73 trillion wake-up call" (board.com/resources/the-1-73-trillion-wake-up-call), which gives $1.73 trillion, 6.5 % of global retail sales, $1.157 trillion in out-of-stocks and $572 billion in overstocks.
   - A related Board article on the BRC site (6 October 2025) rounds this to "$1.7 trillion" and gives a different empty-shelf figure ($690.9 billion), so the decks quote only the headline and the share, not the split.
   - **Caveat:** the primary IHL report could not be retrieved (access refused). The slide and the sources slide say "as summarised by Board" and "we have not read the primary IHL report".

3. **FLOW Hackathon 2026, Challenge 3 brief.**
   - Used on slides 1, 2, 6, 13 and 14: the "one stock, three truths" example (ERP 15, WMS 12, shelf 10, so 5 units oversold), the four KPIs (inventory accuracy, oversold lines per month, value of adjustments, time to resolve), and the test "safe to do, quick to do, hard to do wrong".
   - The brief itself is confidential and is not included in this repository or in the decks; only the public challenge example and the KPI names are used.

**Checked and not used:** an 8.3 % retail out-of-stock rate often attributed to Gruen and Corsten. The original wording and year could not be confirmed, so it was left out.

## Measured in the repository (synthetic)

All from [`PRESENTATION_FACTS.md`](../PRESENTATION_FACTS.md) unless noted. Measured on 2026-12-11.

| Figure in the deck | Slides | Conditions | Evidence |
| --- | --- | --- | --- |
| 30 of 57 open order lines need evidence before pick; 9 units confirmed short | 4 (screenshot), 8 | Demo tenant after reset, business time 08:00 | `/control-tower`; screenshot 01 |
| SKU-70015: ERP 15, WMS 12, shelf 10; missing shown as "Not counted" | 1 (illustrative), 8 | Scenario A | `/reconciliation`; screenshot 02 |
| 42 of 50 lines in 180 min (CP-SAT, optimal) vs 19 for largest gap first | 4, 5, 9 | Business time 08:00; the baseline moves to 20 as deadlines approach | `npm run demo:check`; `docs/evaluation.md` §2 |
| 24 vs 7 lines in 60 min; 7 vs 3 in 12 min | 5 | Scenario C | `docs/evaluation.md` §2 |
| Live scene: SKU-70022 ERP 20 / WMS 20, model rank 12 of 86, 42 days since last count, 3 orders need 18 units; blind count 17 (−3); WMS −3 proposed and approved by two people; 2 orders protected, SO-10022 still 1 unit short | 4 | Walkthrough on a fresh demo tenant; replay captured 2026-12-11 21:15 UTC | `apps/web/lib/presentation/replay.json`; `/api/v1/demo/walkthrough` |
| Shift agent 38, 39, 41 of 52; 3 of 3 urgent lines; 1 line given up | 11, 12 | Scenario I, CP-SAT; identical on 3 clean resets; production build | `npm run demo:check`; `docs/agent.md` |
| Agent run about 0.29 s including two CP-SAT solves | 12 | This laptop | `PRESENTATION_FACTS.md`, headline numbers |
| Changes to assigned counts fell from 6 to 1 at equal coverage | 11 | Scenario I | `docs/agent.md` |
| Failure behaviour: fallback 42 of 50 (175 min), agent 32 to 37 of 51; hung service falls back in 1.6 s; database down returns 503 | 17 | Python stopped, hung, database stopped; also the Netlify demo on 3 clean resets | `PRESENTATION_FACTS.md`, failure table |
| 161 automated tests (70 unit and integration, 13 Python, 78 browser with axe and five viewports in EN and AR) | 13, 18 | All passing on 2026-12-12 (development server; production build compiles) | `docs/test-report.md` |
| 41/41 live security probes after fixes; 9 findings fixed, 1 high | 13, 18 | Self-assessment, not a penetration test | `docs/security.md` |
| 8 GB laptop; 262 KB client JavaScript (gzipped, all routes); pages in 13 to 60 ms | 13, 14, 20 | Production build | `PRESENTATION_FACTS.md`, product facts |

## Simulated (policy lab)

From [`docs/evaluation.md`](../docs/evaluation.md) and `artifacts/lab/saved-run-v1.json`. Normal regime, 20 runs, 14 days each after a 60-day warm-up, 90 counting minutes a day plus the same 20 minutes of random audit, common random numbers.

| Figure in the deck | Slides |
| --- | --- |
| Short order lines per 14 days: no targeted counts 4.90, random 4.65, ABC 4.00, largest gap 4.85, order-aware rules 3.20, rules plus risk model 3.05 | 5, 15 |
| Record accuracy at the end: ABC 90.8 % vs order-aware rules 84.9 % (ABC is better here, stated on the slide) | 5 |
| Order-aware vs largest gap −1.65 [−2.32, −0.98]; vs ABC −0.80 [−1.28, −0.32] (paired 95 % intervals) | 5 |
| Risk model: PR-AUC 0.442 vs 0.292 for the rules index (prevalence 0.179) on unseen random-audit counts | 5, 16 |
| Risk model vs rules on short lines: −0.15 [−0.31, 0.01], not significant | 5, 16 |
| Top calibration band 0.96 predicted vs 0.56 observed (n = 32) | 16 |
| Regime table (peak, damage, delayed posting, misplaced, low signal) | 16 |

Source: [`docs/model-card.md`](../docs/model-card.md) for the model (logistic regression, Platt calibration; CatBoost a candidate, not selected).

## Hypotheses (pilot targets, not results)

| Target | KPI | Slide |
| --- | --- | --- |
| +2 percentage points | Inventory accuracy | 6, 14 |
| −25 % | Oversold lines per month | 6, 14 |
| −15 % | Value of adjustments (normalised gross) | 6, 14 |
| −30 % | Median time to resolve a gap | 6, 14 |

Tested over a six-week shadow pilot in one zone, with every count recorded alongside the book quantity and a fixed random-audit share. `PRESENTATION_FACTS.md` allows 4 to 6 weeks; the decks ask for six.

## Proposals (not validated)

- Business model on slide 20: a per-site monthly subscription paid by the 3PL operator, priced after the pilot. Not tested with customers.
- Roadmap on slides 14 and 21: offline queue for floor phones, direct ERP and WMS connectors, production deployment and a penetration test. None of these is built.

## Screenshots

All screenshots in the decks come from `apps/web/scripts/screenshots.mjs`, run against the local build on 2026-12-11 at 2× scale (`presentation/assets/screens/`), then cropped by `presentation/build/prep_assets.py`. They show the synthetic tenant only.
