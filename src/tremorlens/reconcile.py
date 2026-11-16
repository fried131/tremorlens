"""Earthquake catalogue reconciliation utilities for TremorLens.

Provides:
  - haversine(): Great-circle distance in km (vectorised NumPy).
  - reconcile(): One-to-one matching of USGS vs EMSC catalogues.
  - compute_match_stats(): Summary statistics over a reconciled DataFrame.
"""

from __future__ import annotations

import logging
from typing import Any

import numpy as np
import pandas as pd

logger = logging.getLogger(__name__)

_EARTH_RADIUS_KM: float = 6371.0


def haversine(
    lat1: float | np.ndarray,
    lon1: float | np.ndarray,
    lat2: float | np.ndarray,
    lon2: float | np.ndarray,
) -> float | np.ndarray:
    """Return great-circle distance in kilometres between two points in decimal degrees."""
    lat1_r = np.radians(np.asarray(lat1, dtype=np.float64))
    lon1_r = np.radians(np.asarray(lon1, dtype=np.float64))
    lat2_r = np.radians(np.asarray(lat2, dtype=np.float64))
    lon2_r = np.radians(np.asarray(lon2, dtype=np.float64))

    dlat = lat2_r - lat1_r
    dlon = lon2_r - lon1_r

    a = np.sin(dlat / 2.0) ** 2 + np.cos(lat1_r) * np.cos(lat2_r) * np.sin(dlon / 2.0) ** 2
    c = 2.0 * np.arcsin(np.clip(np.sqrt(a), 0.0, 1.0))
    return _EARTH_RADIUS_KM * c


def _to_epoch_seconds(time_series: pd.Series) -> pd.Series:
    """Convert datetime series to seconds since epoch as float."""
    ts = pd.to_datetime(time_series, utc=True)
    return ts.map(lambda x: x.timestamp() if pd.notnull(x) else np.nan)


def reconcile(
    usgs_df: pd.DataFrame,
    emsc_df: pd.DataFrame,
    time_tol_s: float = 60.0,
    dist_tol_km: float = 100.0,
    mag_tol: float = 0.5,
) -> pd.DataFrame:
    """Match USGS events to EMSC events using one-to-one greedy matching.

    Criteria:
      - Origin time difference <= time_tol_s (default 60s)
      - Epicentre distance <= dist_tol_km (default 100km)
      - Magnitude difference <= mag_tol (default 0.5)

    Labels:
      - 'both' : Matched event
      - 'usgs_only' : USGS event without match
      - 'emsc_only' : EMSC event without match
    """
    output_cols = [
        "usgs_id",
        "emsc_id",
        "time",
        "latitude",
        "longitude",
        "depth",
        "magnitude",
        "source_label",
        "time_diff_s",
        "dist_km",
        "mag_diff",
    ]

    if usgs_df.empty and emsc_df.empty:
        return pd.DataFrame(columns=output_cols)

    # Make defensive copies and normalize column aliases
    usgs = usgs_df.copy()
    emsc = emsc_df.copy()

    for df, prefix in [(usgs, "usgs"), (emsc, "emsc")]:
        if "id" not in df.columns and "event_id" in df.columns:
            df["id"] = df["event_id"]
        elif "id" not in df.columns:
            df["id"] = [f"{prefix}_{i}" for i in range(len(df))]
        if "magnitude" not in df.columns and "mag" in df.columns:
            df["magnitude"] = df["mag"]
        if "depth" not in df.columns:
            df["depth"] = 10.0

    if usgs.empty:
        emsc_rows = [
            {
                "usgs_id": None,
                "emsc_id": row["id"],
                "time": row["time"],
                "latitude": row["latitude"],
                "longitude": row["longitude"],
                "depth": row["depth"],
                "magnitude": row["magnitude"],
                "source_label": "emsc_only",
                "time_diff_s": None,
                "dist_km": None,
                "mag_diff": None,
            }
            for _, row in emsc.iterrows()
        ]
        res = pd.DataFrame(emsc_rows, columns=output_cols)
        res["time"] = pd.to_datetime(res["time"], utc=True)
        return res.sort_values("time").reset_index(drop=True)

    if emsc.empty:
        usgs_rows = [
            {
                "usgs_id": row["id"],
                "emsc_id": None,
                "time": row["time"],
                "latitude": row["latitude"],
                "longitude": row["longitude"],
                "depth": row["depth"],
                "magnitude": row["magnitude"],
                "source_label": "usgs_only",
                "time_diff_s": None,
                "dist_km": None,
                "mag_diff": None,
            }
            for _, row in usgs.iterrows()
        ]
        res = pd.DataFrame(usgs_rows, columns=output_cols)
        res["time"] = pd.to_datetime(res["time"], utc=True)
        return res.sort_values("time").reset_index(drop=True)

    usgs = usgs.sort_values("time").reset_index(drop=True)
    emsc = emsc.sort_values("time").reset_index(drop=True)

    usgs_ts = _to_epoch_seconds(usgs["time"]).values
    emsc_ts = _to_epoch_seconds(emsc["time"]).values

    emsc_used: set[int] = set()
    matched_rows: list[dict[str, Any]] = []

    for u_idx, u_row in usgs.iterrows():
        u_time = usgs_ts[u_idx]
        u_lat = float(u_row["latitude"])
        u_lon = float(u_row["longitude"])
        u_mag = float(u_row["magnitude"])

        # Candidate indices within time tolerance
        lo = np.searchsorted(emsc_ts, u_time - time_tol_s, side="left")
        hi = np.searchsorted(emsc_ts, u_time + time_tol_s, side="right")

        cand_indices = [i for i in range(lo, hi) if i not in emsc_used]

        if not cand_indices:
            matched_rows.append(
                {
                    "usgs_id": u_row["id"],
                    "emsc_id": None,
                    "time": u_row["time"],
                    "latitude": u_lat,
                    "longitude": u_lon,
                    "depth": u_row["depth"],
                    "magnitude": u_mag,
                    "source_label": "usgs_only",
                    "time_diff_s": None,
                    "dist_km": None,
                    "mag_diff": None,
                }
            )
            continue

        cand_emsc = emsc.iloc[cand_indices]
        c_lats = cand_emsc["latitude"].values.astype(float)
        c_lons = cand_emsc["longitude"].values.astype(float)
        c_mags = cand_emsc["magnitude"].values.astype(float)
        c_ts = emsc_ts[cand_indices]

        dists = haversine(u_lat, u_lon, c_lats, c_lons)
        mag_diffs = np.abs(c_mags - u_mag)
        time_diffs = np.abs(c_ts - u_time)

        valid_mask = (dists <= dist_tol_km) & (mag_diffs <= mag_tol)
        valid_pos = np.where(valid_mask)[0]

        if valid_pos.size == 0:
            matched_rows.append(
                {
                    "usgs_id": u_row["id"],
                    "emsc_id": None,
                    "time": u_row["time"],
                    "latitude": u_lat,
                    "longitude": u_lon,
                    "depth": u_row["depth"],
                    "magnitude": u_mag,
                    "source_label": "usgs_only",
                    "time_diff_s": None,
                    "dist_km": None,
                    "mag_diff": None,
                }
            )
            continue

        best_sub_idx = valid_pos[np.argmin(time_diffs[valid_pos])]
        best_emsc_idx = cand_indices[best_sub_idx]
        best_emsc_row = emsc.iloc[best_emsc_idx]

        emsc_used.add(best_emsc_idx)

        matched_rows.append(
            {
                "usgs_id": u_row["id"],
                "emsc_id": best_emsc_row["id"],
                "time": u_row["time"],
                "latitude": u_lat,
                "longitude": u_lon,
                "depth": u_row["depth"],
                "magnitude": u_mag,
                "source_label": "both",
                "time_diff_s": round(float(time_diffs[best_sub_idx]), 2),
                "dist_km": round(float(dists[best_sub_idx]), 2),
                "mag_diff": round(float(u_mag - c_mags[best_sub_idx]), 2),
            }
        )

    # Append unmatched EMSC rows
    for e_idx, e_row in emsc.iterrows():
        if e_idx not in emsc_used:
            matched_rows.append(
                {
                    "usgs_id": None,
                    "emsc_id": e_row["id"],
                    "time": e_row["time"],
                    "latitude": float(e_row["latitude"]),
                    "longitude": float(e_row["longitude"]),
                    "depth": e_row["depth"],
                    "magnitude": float(e_row["magnitude"]),
                    "source_label": "emsc_only",
                    "time_diff_s": None,
                    "dist_km": None,
                    "mag_diff": None,
                }
            )

    result = pd.DataFrame(matched_rows, columns=output_cols)
    result["time"] = pd.to_datetime(result["time"], utc=True)
    result = result.sort_values("time").reset_index(drop=True)
    return result


def compute_match_stats(reconciled_df: pd.DataFrame) -> dict[str, Any]:
    """Compute summary statistics over a reconciled DataFrame."""
    if reconciled_df.empty:
        return {
            "total": 0,
            "n_both": 0,
            "n_usgs_only": 0,
            "n_emsc_only": 0,
            "match_rate_pct": 0.0,
            "per_year": [],
        }

    df = reconciled_df.copy()
    df["time"] = pd.to_datetime(df["time"], utc=True, errors="coerce")
    df["_year"] = df["time"].dt.year

    total = len(df)
    n_both = int((df["source_label"] == "both").sum())
    n_usgs_only = int((df["source_label"] == "usgs_only").sum())
    n_emsc_only = int((df["source_label"] == "emsc_only").sum())
    match_rate = round(100.0 * n_both / total, 2) if total > 0 else 0.0

    per_year: list[dict[str, Any]] = []
    for year, group in df.groupby("_year", sort=True):
        y_tot = len(group)
        y_both = int((group["source_label"] == "both").sum())
        y_usgs = int((group["source_label"] == "usgs_only").sum())
        y_emsc = int((group["source_label"] == "emsc_only").sum())
        y_rate = round(100.0 * y_both / y_tot, 2) if y_tot > 0 else 0.0
        per_year.append(
            {
                "year": int(year),
                "total": y_tot,
                "n_both": y_both,
                "n_usgs_only": y_usgs,
                "n_emsc_only": y_emsc,
                "match_rate_pct": y_rate,
            }
        )

    return {
        "total": total,
        "n_both": n_both,
        "n_usgs_only": n_usgs_only,
        "n_emsc_only": n_emsc_only,
        "match_rate_pct": match_rate,
        "per_year": per_year,
    }
