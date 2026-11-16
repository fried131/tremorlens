"""Tests for data transformation and feature enrichment."""

from datetime import datetime, timezone
import pandas as pd
import pytest

from tremorlens.models import RawUSGSEvent
from tremorlens.transform import (
    add_region_column,
    emsc_to_dataframe,
    flag_default_depth,
    usgs_to_dataframe,
)


def test_usgs_to_dataframe_columns():
    events = [
        RawUSGSEvent(
            event_id="us1",
            time=datetime(2023, 1, 1, 12, 0, 0, tzinfo=timezone.utc),
            latitude=35.0,
            longitude=70.0,
            depth=10.0,
            magnitude=5.0,
            magnitude_type="mb",
            place="Hindu Kush",
            status="reviewed",
            net="us",
        ),
        RawUSGSEvent(
            event_id="us2",
            time=datetime(2023, 1, 2, 12, 0, 0, tzinfo=timezone.utc),
            latitude=36.0,
            longitude=71.0,
            depth=20.0,
            magnitude=5.5,
            magnitude_type="mww",
            place="Afghanistan",
            status="reviewed",
            net="us",
        ),
    ]
    df = usgs_to_dataframe(events)
    assert len(df) == 2
    assert "event_id" in df.columns
    assert "magnitude" in df.columns
    assert "depth" in df.columns
    assert df["time"].iloc[0] < df["time"].iloc[1]


def test_add_region_column():
    df = pd.DataFrame(
        {
            "latitude": [35.0, -15.0, 40.0],
            "longitude": [70.0, -75.0, -100.0],
        }
    )
    res = add_region_column(df)
    assert res["region"].iloc[0] == "Central Asia & Hindu Kush"
    assert res["region"].iloc[1] == "South America"
    assert res["region"].iloc[2] == "North America"


def test_add_region_fallback():
    df = pd.DataFrame(
        {
            "latitude": [0.0],
            "longitude": [0.0],
        }
    )
    res = add_region_column(df)
    assert "region" in res.columns
    assert isinstance(res["region"].iloc[0], str)


def test_flag_default_depth():
    df = pd.DataFrame({"depth": [10.0, 15.0, 10.0, 33.0]})
    res = flag_default_depth(df, default_depth=10.0)
    assert list(res["is_default_depth"]) == [True, False, True, False]
    assert list(res["depth_reliable"]) == [False, True, False, True]


def test_sorted_by_time():
    events = [
        RawUSGSEvent(
            event_id="us_late",
            time=datetime(2023, 5, 1, tzinfo=timezone.utc),
            latitude=10.0,
            longitude=20.0,
            depth=10.0,
            magnitude=5.0,
        ),
        RawUSGSEvent(
            event_id="us_early",
            time=datetime(2023, 1, 1, tzinfo=timezone.utc),
            latitude=10.0,
            longitude=20.0,
            depth=10.0,
            magnitude=5.0,
        ),
    ]
    df = usgs_to_dataframe(events)
    assert df.iloc[0]["event_id"] == "us_early"
    assert df.iloc[1]["event_id"] == "us_late"
