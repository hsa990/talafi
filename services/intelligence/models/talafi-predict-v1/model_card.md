# Model card — talafi-predict-v1

**Model trained on synthetic data — not validated for FLOW.**

- Task: binary classification of a material physical-vs-record discrepancy (|observed - recorded| >= 1 unit at the SKU-location at count time) at a SKU-location, predicted at 08:00 before the count.
- Selected algorithm: logistic_regression (chosen on validation PR-AUC; Platt-calibrated on validation; frozen before test).
- Feature contract: talafi-features-v1 (31 features, as-of only).
- Data: synthetic-world-v1; train/val worlds [101, 102, 103, 104, 105, 106], test worlds [201, 202, 203] (unseen positions, random-audit labels).
- Test n=4177, positives=746, prevalence=0.179.
- Test PR-AUC 0.442 (95% cluster-bootstrap CI 0.403–0.492); ROC-AUC 0.767; Brier 0.1258 vs prevalence baseline 0.1491.
- Deterministic rules baseline PR-AUC 0.292; paired difference CI +0.120 to +0.183.

## Intended use
Rank uncertain positions for verification inside TALAFI Priority. Scores are association with past discrepancy patterns, not causes, not shortage probability, not recovery probability.

## Limitations
- Synthetic world mechanisms (miscounts, misplacement, unrecorded damage, posting lag) are assumptions; real FLOW behaviour is unknown.
- Labels exist only for counted positions; real deployment needs an independent random audit stream to evaluate.
- No online learning. Retraining requires new independent labels, drift checks and approval.
- Calibration is valid only for the synthetic distribution it was fitted on.
