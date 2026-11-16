"""Pydantic v2 data models for TremorLens."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Literal
from pydantic import BaseModel, Field, field_validator


def _parse_time(v: Any) -> datetime:
    if isinstance(v, datetime):
        if v.tzinfo is None:
            return v.replace(tzinfo=timezone.utc)
        return v
    if isinstance(v, (int, float)):
        # Epoch milliseconds or seconds
        if v > 1e11:  # milliseconds
            return datetime.fromtimestamp(v / 1000.0, tz=timezone.utc)
        return datetime.fromtimestamp(v, tz=timezone.utc)
    if isinstance(v, str):
        # ISO string, replace Z with +00:00
        clean_s = v.replace("Z", "+00:00")
        dt = datetime.fromisoformat(clean_s)
        if dt.tzinfo is None:
            return dt.replace(tzinfo=timezone.utc)
        return dt
    raise ValueError(f"Cannot parse {v} as datetime")


class RawUSGSEvent(BaseModel):
    """Validated representation of a raw USGS earthquake event."""

    event_id: str
    time: datetime
    latitude: float = Field(..., ge=-90.0, le=90.0)
    longitude: float = Field(..., ge=-180.0, le=180.0)
    depth: float = Field(..., ge=0.0, le=800.0)
    magnitude: float = Field(..., ge=0.0, le=10.0)
    magnitude_type: str | None = None
    place: str | None = None
    status: str | None = None
    net: str | None = None
    raw_payload: dict[str, Any] = Field(default_factory=dict)

    @field_validator("time", mode="before")
    @classmethod
    def validate_time(cls, v: Any) -> datetime:
        return _parse_time(v)

    model_config = {
        "frozen": False,
        "str_strip_whitespace": True,
        "populate_by_name": True,
    }


class RawEMSCEvent(BaseModel):
    """Validated representation of a raw EMSC earthquake event."""

    event_id: str
    time: datetime
    latitude: float = Field(..., ge=-90.0, le=90.0)
    longitude: float = Field(..., ge=-180.0, le=180.0)
    depth: float = Field(..., ge=0.0, le=800.0)
    magnitude: float = Field(..., ge=0.0, le=10.0)
    magnitude_type: str | None = None
    author: str | None = None
    raw_payload: dict[str, Any] = Field(default_factory=dict)

    @field_validator("time", mode="before")
    @classmethod
    def validate_time(cls, v: Any) -> datetime:
        return _parse_time(v)

    model_config = {
        "frozen": False,
        "str_strip_whitespace": True,
        "populate_by_name": True,
    }


class MatchedEvent(BaseModel):
    """Reconciled event from one or both sources."""

    usgs_id: str | None = None
    emsc_id: str | None = None
    time: datetime | None = None
    time_usgs: datetime | None = None
    time_emsc: datetime | None = None
    latitude: float = Field(..., ge=-90.0, le=90.0)
    longitude: float = Field(..., ge=-180.0, le=180.0)
    depth: float = Field(..., ge=0.0, le=800.0)
    magnitude: float = Field(..., ge=0.0, le=10.0)
    source_label: str  # 'both', 'usgs_only', 'emsc_only'
    time_diff_s: float | None = None
    dist_km: float | None = None
    mag_diff: float | None = None
    region: str | None = None
    is_default_depth: bool = False

    model_config = {
        "frozen": False,
        "populate_by_name": True,
    }


class RejectedRecord(BaseModel):
    """Audit record for a failed event."""

    source: str
    raw_payload: dict[str, Any] = Field(default_factory=dict)
    error_message: str
    rejected_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    record_id: str | None = None

    model_config = {
        "str_strip_whitespace": True,
    }
