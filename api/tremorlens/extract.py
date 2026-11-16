"""TremorLens data extraction layer.

Handles fetching raw earthquake event data from USGS and EMSC FDSN APIs
in monthly windows with tenacity retry and backoff.
"""

from __future__ import annotations

import calendar
import logging
from datetime import datetime, timezone
from typing import Any, Iterator

import requests
from tenacity import retry, retry_if_exception, stop_after_attempt, wait_exponential

from .models import RawEMSCEvent, RawUSGSEvent

logger = logging.getLogger(__name__)

USGS_DEFAULT_URL = "https://earthquake.usgs.gov/fdsnws/event/1/query"
EMSC_DEFAULT_URL = "https://www.seismicportal.eu/fdsnws/event/1/query"


def _is_retryable(exc: BaseException) -> bool:
    """Return True for network errors or transient HTTP status codes."""
    if isinstance(exc, (requests.ConnectionError, requests.Timeout)):
        return True
    if isinstance(exc, requests.HTTPError):
        retryable_codes = {429, 500, 502, 503, 504}
        return exc.response is not None and exc.response.status_code in retryable_codes
    return False


def _make_session(max_retries: int = 5, backoff_factor: float = 2.0) -> requests.Session:
    """Build a requests.Session with headers."""
    session = requests.Session()
    session.headers.update(
        {
            "Accept": "application/json",
            "User-Agent": "TremorLens/1.0 (Earthquake data pipeline)",
        }
    )
    return session


def _iter_monthly_windows(start_year: int, end_year: int) -> Iterator[tuple[str, str]]:
    """Yield (starttime, endtime) ISO strings for each month between start_year and end_year inclusive."""
    for year in range(start_year, end_year + 1):
        for month in range(1, 13):
            last_day = calendar.monthrange(year, month)[1]
            start_iso = f"{year:04d}-{month:02d}-01T00:00:00"
            end_iso = f"{year:04d}-{month:02d}-{last_day:02d}T23:59:59"
            yield start_iso, end_iso


def parse_usgs_feature(feature: dict) -> RawUSGSEvent:
    """Parse a single USGS GeoJSON feature dict into a RawUSGSEvent.

    Raises ValidationError if the record is malformed or out of bounds.
    """
    props = feature.get("properties") or {}
    geom = feature.get("geometry") or {}
    coords = geom.get("coordinates") or [None, None, None]

    event_id = str(feature.get("id") or props.get("code") or "")
    raw_time = props.get("time")

    lon = float(coords[0]) if coords[0] is not None else float("nan")
    lat = float(coords[1]) if coords[1] is not None else float("nan")
    depth = float(coords[2]) if coords[2] is not None else float("nan")
    mag = float(props.get("mag")) if props.get("mag") is not None else float("nan")

    return RawUSGSEvent(
        event_id=event_id,
        time=raw_time,
        latitude=lat,
        longitude=lon,
        depth=depth,
        magnitude=mag,
        magnitude_type=props.get("magType"),
        place=props.get("place"),
        status=props.get("status"),
        net=props.get("net"),
        raw_payload=feature,
    )


def parse_emsc_feature(feature: dict) -> RawEMSCEvent:
    """Parse a single EMSC GeoJSON feature dict into a RawEMSCEvent.

    Normalises depth to positive-downward via abs(coords[2]).
    Raises ValidationError if malformed or out of bounds.
    """
    props = feature.get("properties") or {}
    geom = feature.get("geometry") or {}
    coords = geom.get("coordinates") or [None, None, None]

    event_id = str(feature.get("id") or props.get("unid") or "")
    raw_time = props.get("time")

    lon = float(coords[0]) if coords[0] is not None else float("nan")
    lat = float(coords[1]) if coords[1] is not None else float("nan")

    # EMSC reports depth as negative z in some feeds, normalise with abs()
    raw_depth = coords[2]
    if raw_depth is not None:
        depth = abs(float(raw_depth))
    else:
        depth = float("nan")

    mag = float(props.get("mag")) if props.get("mag") is not None else float("nan")

    return RawEMSCEvent(
        event_id=event_id,
        time=raw_time,
        latitude=lat,
        longitude=lon,
        depth=depth,
        magnitude=mag,
        magnitude_type=props.get("magtype") or props.get("magType"),
        author=props.get("auth") or props.get("author") or props.get("source_catalog"),
        raw_payload=feature,
    )


def _fetch_window_with_retry(
    session: requests.Session,
    url: str,
    params: dict[str, Any],
    timeout: int,
    max_retries: int,
    backoff_factor: float,
) -> list[dict]:
    @retry(
        retry=retry_if_exception(_is_retryable),
        stop=stop_after_attempt(max_retries),
        wait=wait_exponential(multiplier=backoff_factor, min=1, max=30),
        reraise=True,
    )
    def _do_get():
        resp = session.get(url, params=params, timeout=timeout)
        resp.raise_for_status()
        return resp.json()

    data = _do_get()
    return data.get("features", [])


def fetch_usgs(
    start_year: int = 2000,
    end_year: int = 2026,
    min_mag: float = 4.5,
    base_url: str = USGS_DEFAULT_URL,
    timeout: int = 60,
    max_retries: int = 5,
    backoff_factor: float = 2.0,
    **kwargs: Any,
) -> tuple[list[dict], list[dict]]:
    """Fetch all USGS events meeting criteria in monthly windows.

    Returns (features, error_windows).
    """
    # Support passing settings object as first argument
    if hasattr(start_year, "USGS_START_YEAR"):
        cfg = start_year
        start_year = getattr(cfg, "USGS_START_YEAR", 2000)
        end_year = getattr(cfg, "USGS_END_YEAR", 2026)
        min_mag = getattr(cfg, "USGS_MIN_MAG", 4.5)
        base_url = getattr(cfg, "USGS_BASE_URL", USGS_DEFAULT_URL)
        timeout = getattr(cfg, "REQUEST_TIMEOUT_S", 60)
        max_retries = getattr(cfg, "REQUEST_MAX_RETRIES", 5)
        backoff_factor = getattr(cfg, "REQUEST_BACKOFF_FACTOR", 2.0)

    session = _make_session(max_retries, backoff_factor)
    all_features: list[dict] = []
    error_windows: list[dict] = []

    for start_iso, end_iso in _iter_monthly_windows(start_year, end_year):
        params = {
            "format": "geojson",
            "starttime": start_iso,
            "endtime": end_iso,
            "minmagnitude": min_mag,
            "orderby": "time-asc",
        }
        try:
            logger.info("USGS: fetching window %s to %s", start_iso, end_iso)
            features = _fetch_window_with_retry(
                session, base_url, params, timeout, max_retries, backoff_factor
            )
            all_features.extend(features)
            logger.info("USGS: window %s returned %d events (total: %d)", start_iso[:7], len(features), len(all_features))
        except Exception as exc:
            logger.error("USGS: failed window %s..%s: %s", start_iso, end_iso, exc)
            error_windows.append({"start": start_iso, "end": end_iso, "error": str(exc)})

    return all_features, error_windows


def fetch_emsc(
    start_year: int = 2000,
    end_year: int = 2026,
    min_mag: float = 4.5,
    base_url: str = EMSC_DEFAULT_URL,
    timeout: int = 60,
    max_retries: int = 5,
    backoff_factor: float = 2.0,
    **kwargs: Any,
) -> tuple[list[dict], list[dict]]:
    """Fetch all EMSC events meeting criteria in monthly windows.

    Returns (features, error_windows).
    """
    if hasattr(start_year, "EMSC_BASE_URL"):
        cfg = start_year
        start_year = getattr(cfg, "USGS_START_YEAR", 2000)
        end_year = getattr(cfg, "USGS_END_YEAR", 2026)
        min_mag = getattr(cfg, "EMSC_MIN_MAG", 4.5)
        base_url = getattr(cfg, "EMSC_BASE_URL", EMSC_DEFAULT_URL)
        timeout = getattr(cfg, "REQUEST_TIMEOUT_S", 60)
        max_retries = getattr(cfg, "REQUEST_MAX_RETRIES", 5)
        backoff_factor = getattr(cfg, "REQUEST_BACKOFF_FACTOR", 2.0)

    session = _make_session(max_retries, backoff_factor)
    all_features: list[dict] = []
    error_windows: list[dict] = []

    for start_iso, end_iso in _iter_monthly_windows(start_year, end_year):
        params = {
            "format": "json",
            "starttime": start_iso,
            "endtime": end_iso,
            "minmag": min_mag,
            "orderby": "time-asc",
        }
        try:
            logger.info("EMSC: fetching window %s to %s", start_iso, end_iso)
            features = _fetch_window_with_retry(
                session, base_url, params, timeout, max_retries, backoff_factor
            )
            all_features.extend(features)
            logger.info("EMSC: window %s returned %d events (total: %d)", start_iso[:7], len(features), len(all_features))
        except Exception as exc:
            logger.error("EMSC: failed window %s..%s: %s", start_iso, end_iso, exc)
            error_windows.append({"start": start_iso, "end": end_iso, "error": str(exc)})

    return all_features, error_windows
