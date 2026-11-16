"""Tests for cross-source catalogue reconciliation and matching."""

import pandas as pd
import pytest

from tremorlens.reconcile import compute_match_stats, haversine, reconcile


def test_haversine_known_distance():
    # London (51.5, -0.1) to Paris (48.85, 2.35) is ~340 km
    dist = haversine(51.5, -0.1, 48.85, 2.35)
    assert 335 <= dist <= 345


def test_perfect_match(sample_usgs_df, sample_emsc_df):
    result = reconcile(sample_usgs_df, sample_emsc_df, time_tol_s=60, dist_tol_km=100, mag_tol=0.5)
    assert (result["source_label"] == "both").sum() == 5
    assert (result["source_label"] == "usgs_only").sum() == 0
    assert (result["source_label"] == "emsc_only").sum() == 0


def test_no_match_time_far_apart():
    usgs = pd.DataFrame(
        {
            "id": ["u1"],
            "time": pd.to_datetime(["2023-01-01 12:00:00"], utc=True),
            "latitude": [35.0],
            "longitude": [139.0],
            "depth": [10.0],
            "magnitude": [5.0],
        }
    )
    emsc = pd.DataFrame(
        {
            "id": ["e1"],
            "time": pd.to_datetime(["2023-01-01 14:00:00"], utc=True),  # 2 hours later
            "latitude": [35.01],
            "longitude": [139.01],
            "depth": [10.0],
            "magnitude": [5.0],
        }
    )
    result = reconcile(usgs, emsc, time_tol_s=60)
    assert (result["source_label"] == "both").sum() == 0
    assert len(result) == 2
    assert set(result["source_label"]) == {"usgs_only", "emsc_only"}


def test_no_match_distance_far():
    usgs = pd.DataFrame(
        {
            "id": ["u1"],
            "time": pd.to_datetime(["2023-01-01 12:00:00"], utc=True),
            "latitude": [35.0],
            "longitude": [139.0],
            "depth": [10.0],
            "magnitude": [5.0],
        }
    )
    emsc = pd.DataFrame(
        {
            "id": ["e1"],
            "time": pd.to_datetime(["2023-01-01 12:00:05"], utc=True),
            "latitude": [45.0],  # ~1100 km away
            "longitude": [139.0],
            "depth": [10.0],
            "magnitude": [5.0],
        }
    )
    result = reconcile(usgs, emsc, dist_tol_km=100)
    assert (result["source_label"] == "both").sum() == 0


def test_one_to_one_matching():
    # 2 USGS events close in time and space to 1 EMSC event
    usgs = pd.DataFrame(
        {
            "id": ["u1", "u2"],
            "time": pd.to_datetime(["2023-03-01 08:00:00", "2023-03-01 08:00:02"], utc=True),
            "latitude": [34.0, 34.001],
            "longitude": [140.0, 140.001],
            "depth": [10.0, 10.0],
            "magnitude": [4.8, 4.9],
        }
    )
    emsc = pd.DataFrame(
        {
            "id": ["e1"],
            "time": pd.to_datetime(["2023-03-01 08:00:01"], utc=True),
            "latitude": [34.0],
            "longitude": [140.0],
            "depth": [10.0],
            "magnitude": [4.85],
        }
    )
    result = reconcile(usgs, emsc)
    # Exactly one match
    assert (result["source_label"] == "both").sum() == 1
    # Total rows: 1 matched (both) + 1 unmatched USGS (usgs_only) = 2 rows
    assert len(result) == 2


def test_match_stats():
    df = pd.DataFrame(
        {
            "source_label": ["both", "both", "usgs_only", "emsc_only"],
            "time": pd.to_datetime(
                ["2023-01-01", "2023-02-01", "2023-03-01", "2023-04-01"], utc=True
            ),
            "magnitude": [5.0, 4.5, 5.2, 4.8],
        }
    )
    stats = compute_match_stats(df)
    assert "match_rate_pct" in stats
    assert stats["match_rate_pct"] == 50.0
    assert stats["total"] == 4
    assert stats["n_both"] == 2
    assert len(stats["per_year"]) == 1
    assert stats["per_year"][0]["year"] == 2023
