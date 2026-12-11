"""Regression: imported count history without a book quantity must still count as 'counted' (recency),
and must not be read as either discrepant or matching. Previously such counts were dropped, so every demo
position looked never-counted and scored ~99.9% (out of training distribution)."""
from app.features import DAY, HistCount, PositionHistory, compute, data_quality


def _h(counts):
    return PositionHistory(as_of=100 * DAY, level=0, safety_class="FLOOR", zone_kind="PICK", abc_class="B", recorded_qty=10, counts=counts)


def test_count_without_book_qty_proves_recency_only():
    f = compute(_h([HistCount(t=95 * DAY, discrepant=None)]))
    assert f["never_counted"] == 0.0
    assert abs(f["days_since_last_count"] - 5.0) < 1e-9
    assert f["position_count_n"] == 1.0
    # Unknown outcome is excluded from the rate: same as the prior with no evidence.
    assert f["position_disc_rate"] == (0 + 1.0) / (0 + 10.0)
    assert f["last_count_discrepant"] == 0.0
    assert "COUNT_HISTORY_WITHOUT_BOOK_QTY" in data_quality(_h([HistCount(t=95 * DAY, discrepant=None)]))["issues"]


def test_known_outcomes_still_drive_the_rate():
    f = compute(_h([HistCount(t=90 * DAY, discrepant=True), HistCount(t=95 * DAY, discrepant=None)]))
    assert f["position_disc_rate"] == (1 + 1.0) / (1 + 10.0)
