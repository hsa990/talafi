# Model card: talafi-predict-v1

**Model trained on synthetic data. It is not validated for FLOW.** The app shows this on `/predict`.

| | |
|---|---|
| Task | Binary: at a SKU-location, will a blind count differ from the recorded quantity by at least 1 unit? Predicted before the count (08:00 as-of in training) |
| Not predicted | Exact physical quantity, root cause, shortage probability, or whether an order will be lost or recovered |
| Algorithm | Logistic regression with standardisation, Platt-calibrated on validation. Candidate: CatBoost (not selected) |
| Selection rule | Higher validation PR-AUC (0.440 vs 0.415), decided before test |
| Feature contract | `talafi-features-v1`, 31 features, all computed strictly before the as-of time |
| Artifacts | `services/intelligence/models/talafi-predict-v1/`: JSON coefficients (no pickle), CatBoost `.cbm`, calibration, metrics, manifest with SHA-256 checksums verified at load |
| Data | `synthetic-world-v1`. Train and validation worlds 101–106; test worlds 201–203 (unseen positions) |
| Labels | Counts in the simulated world, compared with the record at count time. Test labels come **only from random audits**, so evaluation is not biased by where earlier policies chose to count |

## Features

- **Count history:** `days_since_last_count`, `never_counted`, `position_count_n`, `position_disc_rate` (Beta(1,9)-smoothed), `last_count_discrepant`, `sku_disc_rate`, `sku_count_n`.
- **Movement:** `picks_7d`, `picks_30d`, `pick_units_30d`, `receipts_30d`, `moves_30d`, `adjustments_90d`, `damages_90d`, `returns_30d`, `net_move_volatility_30d`.
- **Posting:** `mean_post_lag_h_30d`, `unposted_30d`, `sku_unposted_events`.
- **Records:** `erp_wms_gap_abs` with an `erp_missing` flag (the gap is not read as 0 when ERP is not comparable), `recorded_qty`.
- **Demand:** `demand_48h`, `demand_to_record_ratio`.
- **Location and SKU:** `level`, `is_upper_rack`, `is_live_aisle`, `is_bulk_zone`, `abc_a`, `abc_c`, `sku_positions`.

Excluded by design: later counts, corrections, dispatch outcomes, simulator truth, seed or position IDs. Records stamped after the as-of time are ignored and flagged (`POST_CUTOFF_RECORDS_IGNORED`). Test: `test_features_ignore_post_cutoff_records`.

A past count without a stored book quantity proves recency but has an unknown outcome. It counts for `days_since_last_count` and is excluded from discrepancy rates. Such positions are flagged `COUNT_HISTORY_WITHOUT_BOOK_QTY`. Test: `test_features_counts.py`.

## Performance (test, n = 4177, 746 positive, prevalence 17.9%)

- **PR-AUC:** 0.442 (95% cluster-bootstrap CI 0.403–0.492), against 0.292 for the transparent rules index. The difference is +0.120 to +0.183.
- **ROC-AUC:** 0.767.
- **Brier:** 0.1258, against 0.1491 for always predicting the prevalence.

At fixed audit budgets:

| Count the top | Positions | Hit rate | Share of all discrepancies found |
|---|---|---|---|
| 5% | 209 | 64.6% | 18.1% |
| 10% | 418 | 56.2% | 31.5% |
| 20% | 835 | 43.2% | 48.4% |

Subgroups (PR-AUC, n):
- **ABC class:** A 0.686 (825), B 0.377 (1316), C 0.239 (2036).
- **Safety class:** floor 0.477 (2663), upper rack 0.398 (1100), live aisle 0.370 (414).
- **Zone:** pick 0.475 (2461), bulk 0.398 (1716).

The model is clearly weaker on slow C-class SKUs.

## Calibration

The model is well calibrated below 0.3 and over-confident above 0.4. The 0.9–1.0 band (n = 32) differed only 56% of the time. The UI therefore shows each score's band and its observed test rate, and labels the score a ranking signal.

## Explanations

Each prediction stores its top contributions: coefficient × standardised value, in log-odds. These are the model's own arithmetic, not a post-hoc story. They describe association, not cause. Drivers with value 0 are hidden because they only restate the baseline.

## Use in TALAFI

- Optional. It only changes the uncertainty weight of **unverified** order lines in the planner (`ML_ENHANCED`). Confirmed shortages, safety and constraints dominate.
- In simulation it did not significantly reduce short order lines compared with the rules (−0.15, 95% CI [−0.31, 0.01], 20 seeds), so the rules are the default. See `docs/evaluation.md`.

## Deployment notes and limitations

- **Distribution shift in the demo tenant.** Imported demo history mostly lacks book quantities, and 11 positions were never counted. Those positions sit outside the training distribution and score high. The UI flags them.
- **Synthetic mechanisms are assumptions.** Real FLOW behaviour, including the mix of causes, posting habits and counting error, is unknown.
- **Data needed for real use.** Retraining needs FLOW counts with the book quantity at count time, plus an ongoing random-audit stream for unbiased evaluation.
- **No online learning.** Retraining needs new independent labels, drift and missingness checks, recalibration and approval before promotion.
