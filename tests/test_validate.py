"""Tests for data validation and rejection tracking."""

import pytest
from tremorlens.extract import parse_emsc_feature, parse_usgs_feature
from tremorlens.models import RejectedRecord
from tremorlens.validate import summarise_rejections, validate_emsc_events, validate_usgs_events


def test_validate_usgs_all_valid(sample_usgs_feature):
    features = [
        dict(sample_usgs_feature, id=f"us_{i}")
        for i in range(3)
    ]
    valid, rejected = validate_usgs_events(features)
    assert len(valid) == 3
    assert len(rejected) == 0
    assert valid[0].event_id == "us_0"


def test_validate_usgs_one_invalid(sample_usgs_feature, invalid_usgs_feature):
    features = [
        sample_usgs_feature,
        invalid_usgs_feature,
        dict(sample_usgs_feature, id="us_valid_2"),
    ]
    valid, rejected = validate_usgs_events(features)
    assert len(valid) == 2
    assert len(rejected) == 1
    assert rejected[0].source == "usgs"
    assert "latitude" in rejected[0].error_message.lower()


def test_validate_emsc_sign_fix(sample_emsc_feature):
    # The fixture has coordinates [-117.48, 35.61, -12.5]
    event = parse_emsc_feature(sample_emsc_feature)
    assert event.depth == 12.5  # sign corrected to positive
    assert event.magnitude == 5.1


def test_summarise_rejections():
    rejections = [
        RejectedRecord(source="usgs", error_message="latitude: out of range", raw_payload={}),
        RejectedRecord(source="usgs", error_message="latitude: out of range", raw_payload={}),
        RejectedRecord(source="emsc", error_message="magnitude: must be provided", raw_payload={}),
    ]
    summary = summarise_rejections(rejections)
    assert summary["latitude: out of range"] == 2
    assert summary["magnitude: must be provided"] == 1
