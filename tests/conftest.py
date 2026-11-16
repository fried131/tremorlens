"""Shared pytest fixtures for TremorLens test suite."""

from datetime import datetime, timezone
import pandas as pd
import pytest


@pytest.fixture
def sample_usgs_feature() -> dict:
    """Return a minimal valid USGS GeoJSON feature dict."""
    return {
        "type": "Feature",
        "id": "us7000sample",
        "properties": {
            "mag": 5.2,
            "place": "15km SE of Ridgecrest, CA",
            "time": 1593561600000,  # 2020-07-01 00:00:00 UTC in ms
            "updated": 1593565200000,
            "status": "reviewed",
            "net": "us",
            "magType": "mww",
        },
        "geometry": {
            "type": "Point",
            "coordinates": [-117.5, 35.6, 10.0],  # lon, lat, depth(km)
        },
    }


@pytest.fixture
def sample_emsc_feature() -> dict:
    """Return a minimal valid EMSC GeoJSON feature dict with negative depth."""
    return {
        "type": "Feature",
        "id": "20200701_0000001",
        "properties": {
            "mag": 5.1,
            "auth": "NEIC",
            "time": "2020-07-01T00:00:15Z",
            "magtype": "mb",
            "unid": "20200701_0000001",
        },
        "geometry": {
            "type": "Point",
            "coordinates": [-117.48, 35.61, -12.5],  # negative depth in EMSC
        },
    }


@pytest.fixture
def invalid_usgs_feature() -> dict:
    """Return a USGS feature with out-of-range latitude (999.0)."""
    return {
        "type": "Feature",
        "id": "us_invalid_lat",
        "properties": {
            "mag": 4.8,
            "place": "Invalid Latitude Region",
            "time": 1593561600000,
            "status": "reviewed",
            "net": "us",
        },
        "geometry": {
            "type": "Point",
            "coordinates": [-117.5, 999.0, 10.0],  # Lat = 999 is invalid
        },
    }


@pytest.fixture
def sample_usgs_df() -> pd.DataFrame:
    """Return a 5-row USGS DataFrame for matching tests."""
    return pd.DataFrame(
        {
            "id": ["u1", "u2", "u3", "u4", "u5"],
            "event_id": ["u1", "u2", "u3", "u4", "u5"],
            "time": pd.to_datetime(
                [
                    "2023-01-01 00:00:00",
                    "2023-01-02 06:00:00",
                    "2023-01-03 12:00:00",
                    "2023-01-04 18:00:00",
                    "2023-01-05 23:00:00",
                ],
                utc=True,
            ),
            "latitude": [35.0, 36.5, -12.0, 40.0, 0.0],
            "longitude": [70.0, 140.0, -75.0, 20.0, 10.0],
            "depth": [10.0, 35.0, 150.0, 10.0, 25.0],
            "magnitude": [5.0, 6.2, 4.7, 5.5, 4.9],
            "magnitude_type": ["mb", "mww", "mwr", "mb", "mb"],
            "place": ["Hindu Kush", "Japan", "Peru", "Greece", "Atlantic"],
            "status": ["reviewed"] * 5,
            "net": ["us"] * 5,
        }
    )


@pytest.fixture
def sample_emsc_df() -> pd.DataFrame:
    """Return a 5-row EMSC DataFrame matching sample_usgs_df within 30s and 50km."""
    return pd.DataFrame(
        {
            "id": ["e1", "e2", "e3", "e4", "e5"],
            "event_id": ["e1", "e2", "e3", "e4", "e5"],
            "time": pd.to_datetime(
                [
                    "2023-01-01 00:00:10",  # +10s diff
                    "2023-01-02 06:00:15",  # +15s diff
                    "2023-01-03 12:00:25",  # +25s diff
                    "2023-01-04 18:00:05",  # +5s diff
                    "2023-01-05 23:00:12",  # +12s diff
                ],
                utc=True,
            ),
            "latitude": [35.05, 36.52, -12.03, 40.02, 0.04],  # ~5 km diff
            "longitude": [70.05, 140.02, -75.02, 20.03, 10.03],
            "depth": [12.0, 33.0, 145.0, 10.0, 22.0],
            "magnitude": [5.1, 6.1, 4.8, 5.4, 4.9],  # <= 0.1 mag diff
            "magnitude_type": ["mb", "Mw", "mb", "ML", "mb"],
            "author": ["EMSC"] * 5,
        }
    )
