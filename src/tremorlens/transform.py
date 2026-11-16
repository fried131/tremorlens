"""Data transformation utilities for TremorLens.

Normalises events into pandas DataFrames, enriches with region classifications,
and flags standard default depths.
"""

from __future__ import annotations

import numpy as np
import pandas as pd

from .models import RawEMSCEvent, RawUSGSEvent


def usgs_to_dataframe(events: list[RawUSGSEvent]) -> pd.DataFrame:
    """Convert a list of RawUSGSEvent models to a normalised DataFrame."""
    if not events:
        return pd.DataFrame(
            columns=[
                "id",
                "event_id",
                "time",
                "latitude",
                "longitude",
                "depth",
                "magnitude",
                "magnitude_type",
                "place",
                "status",
                "net",
            ]
        )

    rows = [
        {
            "id": ev.event_id,
            "event_id": ev.event_id,
            "time": ev.time,
            "latitude": float(ev.latitude),
            "longitude": float(ev.longitude),
            "depth": float(ev.depth),
            "magnitude": float(ev.magnitude),
            "magnitude_type": ev.magnitude_type,
            "place": ev.place,
            "status": ev.status,
            "net": ev.net,
        }
        for ev in events
    ]
    df = pd.DataFrame(rows)
    df["time"] = pd.to_datetime(df["time"], utc=True)
    df = df.sort_values("time").reset_index(drop=True)
    return df


def emsc_to_dataframe(events: list[RawEMSCEvent]) -> pd.DataFrame:
    """Convert a list of RawEMSCEvent models to a normalised DataFrame."""
    if not events:
        return pd.DataFrame(
            columns=[
                "id",
                "event_id",
                "time",
                "latitude",
                "longitude",
                "depth",
                "magnitude",
                "magnitude_type",
                "author",
            ]
        )

    rows = [
        {
            "id": ev.event_id,
            "event_id": ev.event_id,
            "time": ev.time,
            "latitude": float(ev.latitude),
            "longitude": float(ev.longitude),
            "depth": float(ev.depth),
            "magnitude": float(ev.magnitude),
            "magnitude_type": ev.magnitude_type,
            "author": ev.author,
        }
        for ev in events
    ]
    df = pd.DataFrame(rows)
    df["time"] = pd.to_datetime(df["time"], utc=True)
    df = df.sort_values("time").reset_index(drop=True)
    return df


def add_region_column(df: pd.DataFrame) -> pd.DataFrame:
    """Assign broad tectonic and geographical region based on latitude and longitude."""
    if df.empty or "latitude" not in df.columns or "longitude" not in df.columns:
        df["region"] = "Other"
        return df

    out = df.copy()
    lat = out["latitude"].values
    lon = out["longitude"].values

    # Region bounding conditions
    cond_hindu_kush = (lat >= 25.0) & (lat <= 50.0) & (lon >= 55.0) & (lon <= 90.0)
    cond_south_asia = (lat >= 5.0) & (lat < 25.0) & (lon >= 60.0) & (lon <= 100.0)
    cond_east_asia = (lat >= 20.0) & (lat <= 55.0) & (lon >= 100.0) & (lon <= 150.0)
    cond_se_asia = (lat >= -15.0) & (lat < 20.0) & (lon >= 90.0) & (lon <= 150.0)
    cond_oceania = (lat >= -55.0) & (lat < -15.0) & (lon >= 110.0) & (lon <= 180.0)
    cond_mediterranean = (lat >= 30.0) & (lat <= 50.0) & (lon >= -15.0) & (lon <= 45.0)
    cond_middle_east = (lat >= 12.0) & (lat <= 45.0) & (lon >= 35.0) & (lon <= 65.0)
    cond_north_america = (lat >= 15.0) & (lat <= 75.0) & (lon >= -170.0) & (lon <= -50.0)
    cond_south_america = (lat >= -60.0) & (lat < 15.0) & (lon >= -90.0) & (lon <= -30.0)
    cond_africa = (lat >= -40.0) & (lat <= 38.0) & (lon >= -20.0) & (lon <= 55.0)
    cond_polar = (lat > 75.0) | (lat < -60.0)

    conditions = [
        cond_hindu_kush,
        cond_south_asia,
        cond_east_asia,
        cond_se_asia,
        cond_oceania,
        cond_mediterranean,
        cond_middle_east,
        cond_north_america,
        cond_south_america,
        cond_africa,
        cond_polar,
    ]

    choices = [
        "Central Asia & Hindu Kush",
        "South Asia",
        "East Asia",
        "Southeast Asia",
        "Oceania & Pacific",
        "Europe & Mediterranean",
        "Middle East",
        "North America",
        "South America",
        "Africa",
        "Polar regions",
    ]

    out["region"] = np.select(conditions, choices, default="Other")
    return out


def flag_default_depth(df: pd.DataFrame, default_depth: float = 10.0) -> pd.DataFrame:
    """Flag records with depth == default_depth (commonly 10.0 km)."""
    out = df.copy()
    if "depth" in out.columns:
        out["is_default_depth"] = np.isclose(out["depth"].fillna(-999).astype(float), default_depth)
        out["depth_reliable"] = ~out["is_default_depth"]
    else:
        out["is_default_depth"] = False
        out["depth_reliable"] = True
    return out
