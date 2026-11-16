"""Validation layer for raw earthquake event data fetched from USGS and EMSC."""

from __future__ import annotations

import logging
from collections import Counter
from typing import Any

from pydantic import ValidationError

from .extract import parse_emsc_feature, parse_usgs_feature
from .models import RawEMSCEvent, RawUSGSEvent, RejectedRecord

logger = logging.getLogger(__name__)


def validate_usgs_events(
    features: list[dict[str, Any]],
) -> tuple[list[RawUSGSEvent], list[RejectedRecord]]:
    """Parse and validate raw USGS GeoJSON features.

    Invalid records are stored in rejected_records rather than dropped silently.
    """
    valid: list[RawUSGSEvent] = []
    rejected: list[RejectedRecord] = []

    for index, feature in enumerate(features):
        feature_id = str(feature.get("id") or f"usgs_idx_{index}")
        try:
            event = parse_usgs_feature(feature)
            valid.append(event)
        except ValidationError as exc:
            error_msg = "; ".join(f"{e['loc']}: {e['msg']}" for e in exc.errors())
            logger.warning("USGS feature %s failed validation: %s", feature_id, error_msg)
            rejected.append(
                RejectedRecord(
                    source="usgs",
                    record_id=feature_id,
                    raw_payload=feature,
                    error_message=error_msg,
                )
            )
        except Exception as exc:
            error_msg = f"{type(exc).__name__}: {exc}"
            logger.error("USGS feature %s error: %s", feature_id, error_msg)
            rejected.append(
                RejectedRecord(
                    source="usgs",
                    record_id=feature_id,
                    raw_payload=feature,
                    error_message=error_msg,
                )
            )

    return valid, rejected


def validate_emsc_events(
    features: list[dict[str, Any]],
) -> tuple[list[RawEMSCEvent], list[RejectedRecord]]:
    """Parse and validate raw EMSC GeoJSON features.

    Invalid records are stored in rejected_records rather than dropped silently.
    """
    valid: list[RawEMSCEvent] = []
    rejected: list[RejectedRecord] = []

    for index, feature in enumerate(features):
        props = feature.get("properties") or {}
        feature_id = str(feature.get("id") or props.get("unid") or f"emsc_idx_{index}")
        try:
            event = parse_emsc_feature(feature)
            valid.append(event)
        except ValidationError as exc:
            error_msg = "; ".join(f"{e['loc']}: {e['msg']}" for e in exc.errors())
            logger.warning("EMSC feature %s failed validation: %s", feature_id, error_msg)
            rejected.append(
                RejectedRecord(
                    source="emsc",
                    record_id=feature_id,
                    raw_payload=feature,
                    error_message=error_msg,
                )
            )
        except Exception as exc:
            error_msg = f"{type(exc).__name__}: {exc}"
            logger.error("EMSC feature %s error: %s", feature_id, error_msg)
            rejected.append(
                RejectedRecord(
                    source="emsc",
                    record_id=feature_id,
                    raw_payload=feature,
                    error_message=error_msg,
                )
            )

    return valid, rejected


def summarise_rejections(rejected: list[RejectedRecord]) -> dict[str, int]:
    """Return error_message -> count mapping."""
    return dict(Counter(r.error_message for r in rejected))
