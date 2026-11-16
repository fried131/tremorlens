"""Tests for Pydantic models in tremorlens.models."""

from datetime import datetime, timezone
import pytest
from pydantic import ValidationError

from tremorlens.models import RawUSGSEvent, RawEMSCEvent, MatchedEvent, RejectedRecord


# ---------------------------------------------------------------------------
# Fixtures / Defaults
# ---------------------------------------------------------------------------

def _usgs_defaults(**overrides):
    defaults = dict(
        event_id="us7000abcd",
        time=datetime(2024, 1, 15, 10, 30, 0, tzinfo=timezone.utc),
        latitude=37.7749,
        longitude=-122.4194,
        depth=10.0,
        magnitude=4.5,
        magnitude_type="mw",
        place="10km NW of San Francisco, CA",
        status="reviewed",
        net="us",
        raw_payload={"id": "us7000abcd", "properties": {"mag": 4.5}},
    )
    defaults.update(overrides)
    return defaults


def _emsc_defaults(**overrides):
    defaults = dict(
        event_id="20240115_0000001",
        time=datetime(2024, 1, 15, 10, 30, 0, tzinfo=timezone.utc),
        latitude=37.7749,
        longitude=-122.4194,
        depth=15.0,
        magnitude=4.5,
        magnitude_type="Mw",
        author="NEIC",
        raw_payload={"id": "20240115_0000001", "properties": {"mag": 4.5}},
    )
    defaults.update(overrides)
    return defaults


# ---------------------------------------------------------------------------
# RawUSGSEvent tests
# ---------------------------------------------------------------------------

def test_valid_usgs_event():
    event = RawUSGSEvent(**_usgs_defaults())
    assert event.event_id == "us7000abcd"
    assert event.magnitude == 4.5
    assert event.depth == 10.0


def test_usgs_latitude_out_of_range():
    with pytest.raises(ValidationError):
        RawUSGSEvent(**_usgs_defaults(latitude=999))


def test_usgs_longitude_out_of_range():
    with pytest.raises(ValidationError):
        RawUSGSEvent(**_usgs_defaults(longitude=200))


def test_usgs_depth_negative():
    with pytest.raises(ValidationError):
        RawUSGSEvent(**_usgs_defaults(depth=-5))


def test_usgs_depth_too_deep():
    with pytest.raises(ValidationError):
        RawUSGSEvent(**_usgs_defaults(depth=900))


def test_usgs_magnitude_none():
    with pytest.raises(ValidationError):
        RawUSGSEvent(**_usgs_defaults(magnitude=None))


# ---------------------------------------------------------------------------
# RawEMSCEvent tests
# ---------------------------------------------------------------------------

def test_valid_emsc_event():
    event = RawEMSCEvent(**_emsc_defaults())
    assert event.event_id == "20240115_0000001"
    assert event.depth == 15.0


def test_emsc_negative_depth_rejected():
    with pytest.raises(ValidationError):
        RawEMSCEvent(**_emsc_defaults(depth=-5))


# ---------------------------------------------------------------------------
# MatchedEvent tests
# ---------------------------------------------------------------------------

def test_matched_event_both():
    event = MatchedEvent(
        usgs_id="us7000abcd",
        emsc_id="20240115_0000001",
        time_usgs=datetime(2024, 1, 15, 10, 30, 0, tzinfo=timezone.utc),
        time_emsc=datetime(2024, 1, 15, 10, 30, 2, tzinfo=timezone.utc),
        latitude=37.7749,
        longitude=-122.4194,
        depth=10.0,
        magnitude=4.5,
        source_label="both",
        time_diff_s=2.0,
        dist_km=0.5,
        mag_diff=0.0,
    )
    assert event.source_label == "both"
    assert event.usgs_id == "us7000abcd"


# ---------------------------------------------------------------------------
# RejectedRecord tests
# ---------------------------------------------------------------------------

def test_rejected_record():
    record = RejectedRecord(
        source="usgs",
        raw_payload={"event_id": "bad-001", "latitude": 999},
        error_message="latitude out of range [-90, 90]",
    )
    assert record.source == "usgs"
    assert record.rejected_at is not None
    assert isinstance(record.rejected_at, datetime)
