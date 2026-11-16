"""TremorLens main ETL pipeline orchestrator."""

from __future__ import annotations

import datetime
import json
import logging
from typing import Any

from .db import (
    Base,
    get_engine,
    get_session_factory,
    insert_reconciled,
    insert_rejected,
    log_ingest_run,
    upsert_emsc_events,
    upsert_usgs_events,
)
from .extract import fetch_emsc, fetch_usgs
from .reconcile import compute_match_stats, reconcile
from .settings import settings as default_settings
from .transform import add_region_column, emsc_to_dataframe, flag_default_depth, usgs_to_dataframe
from .validate import validate_emsc_events, validate_usgs_events

logger = logging.getLogger("tremorlens.pipeline")


def _setup_logging(level: str = "INFO") -> None:
    numeric_level = getattr(logging, level.upper(), logging.INFO)
    logging.basicConfig(
        level=numeric_level,
        format="%(asctime)s  %(levelname)-8s  %(name)s  %(message)s",
        datefmt="%Y-%m-%d %H:%M:%S",
        force=True,
    )


def run_pipeline(settings: Any = None) -> dict[str, Any]:
    """Execute the full TremorLens ETL pipeline."""
    cfg = settings if settings is not None else default_settings
    _setup_logging(getattr(cfg, "LOG_LEVEL", "INFO"))
    logger.info("=== Starting TremorLens ETL Pipeline ===")

    started_at = datetime.datetime.now(datetime.timezone.utc)
    engine = get_engine(cfg)
    SessionFactory = get_session_factory(engine)

    logger.info("Ensuring database tables exist...")
    Base.metadata.create_all(engine)

    session = SessionFactory()

    summary: dict[str, Any] = {
        "ingest_run_id": None,
        "started_at": started_at.isoformat(),
        "finished_at": None,
        "status": "running",
        "usgs_fetched": 0,
        "emsc_fetched": 0,
        "usgs_valid": 0,
        "emsc_valid": 0,
        "usgs_rejected": 0,
        "emsc_rejected": 0,
        "usgs_loaded": 0,
        "emsc_loaded": 0,
        "reconciled": 0,
        "match_stats": {},
    }

    ingest_run = log_ingest_run(
        session,
        {
            "started_at": started_at,
            "status": "running",
        },
    )
    session.commit()
    summary["ingest_run_id"] = ingest_run.id
    logger.info("Created IngestRun ID: %d", ingest_run.id)

    try:
        # 1. EXTRACT
        logger.info("Extracting USGS data (min_mag=%.1f)...", cfg.USGS_MIN_MAG)
        usgs_raw, _ = fetch_usgs(
            start_year=cfg.USGS_START_YEAR,
            end_year=cfg.USGS_END_YEAR,
            min_mag=cfg.USGS_MIN_MAG,
            base_url=cfg.USGS_BASE_URL,
            timeout=cfg.REQUEST_TIMEOUT_S,
            max_retries=cfg.REQUEST_MAX_RETRIES,
            backoff_factor=cfg.REQUEST_BACKOFF_FACTOR,
        )
        summary["usgs_fetched"] = len(usgs_raw)
        logger.info("USGS: fetched %d raw events.", len(usgs_raw))

        logger.info("Extracting EMSC data (min_mag=%.1f)...", cfg.EMSC_MIN_MAG)
        emsc_raw, _ = fetch_emsc(
            start_year=cfg.USGS_START_YEAR,
            end_year=cfg.USGS_END_YEAR,
            min_mag=cfg.EMSC_MIN_MAG,
            base_url=cfg.EMSC_BASE_URL,
            timeout=cfg.REQUEST_TIMEOUT_S,
            max_retries=cfg.REQUEST_MAX_RETRIES,
            backoff_factor=cfg.REQUEST_BACKOFF_FACTOR,
        )
        summary["emsc_fetched"] = len(emsc_raw)
        logger.info("EMSC: fetched %d raw events.", len(emsc_raw))

        # 2. VALIDATE
        logger.info("Validating USGS events with Pydantic...")
        usgs_valid, usgs_rejected = validate_usgs_events(usgs_raw)
        summary["usgs_valid"] = len(usgs_valid)
        summary["usgs_rejected"] = len(usgs_rejected)

        logger.info("Validating EMSC events with Pydantic...")
        emsc_valid, emsc_rejected = validate_emsc_events(emsc_raw)
        summary["emsc_valid"] = len(emsc_valid)
        summary["emsc_rejected"] = len(emsc_rejected)

        # 3. TRANSFORM
        logger.info("Transforming events to DataFrames...")
        usgs_df = usgs_to_dataframe(usgs_valid)
        usgs_df = add_region_column(usgs_df)
        usgs_df = flag_default_depth(usgs_df)

        emsc_df = emsc_to_dataframe(emsc_valid)
        emsc_df = add_region_column(emsc_df)
        emsc_df = flag_default_depth(emsc_df)

        # 4. LOAD RAW & REJECTED
        logger.info("Upserting valid events and logging rejected records...")
        usgs_loaded = upsert_usgs_events(session, usgs_valid)
        emsc_loaded = upsert_emsc_events(session, emsc_valid)
        insert_rejected(session, usgs_rejected + emsc_rejected)
        session.commit()

        summary["usgs_loaded"] = usgs_loaded
        summary["emsc_loaded"] = emsc_loaded

        # 5. RECONCILE
        logger.info("Reconciling USGS and EMSC events...")
        reconciled_df = reconcile(
            usgs_df,
            emsc_df,
            time_tol_s=cfg.MATCH_TIME_TOLERANCE_S,
            dist_tol_km=cfg.MATCH_DIST_TOLERANCE_KM,
            mag_tol=cfg.MATCH_MAG_TOLERANCE,
        )
        reconciled_df = add_region_column(reconciled_df)
        reconciled_df = flag_default_depth(reconciled_df)

        summary["reconciled"] = len(reconciled_df)
        insert_reconciled(session, reconciled_df)
        session.commit()

        # 6. STATS & FINALIZE
        match_stats = compute_match_stats(reconciled_df)
        summary["match_stats"] = match_stats

        finished_at = datetime.datetime.now(datetime.timezone.utc)
        summary["finished_at"] = finished_at.isoformat()
        summary["status"] = "success"

        log_ingest_run(
            session,
            {
                "id": ingest_run.id,
                "finished_at": finished_at,
                "status": "success",
                "usgs_fetched": summary["usgs_fetched"],
                "emsc_fetched": summary["emsc_fetched"],
                "usgs_loaded": summary["usgs_loaded"],
                "emsc_loaded": summary["emsc_loaded"],
                "rejected_count": summary["usgs_rejected"] + summary["emsc_rejected"],
                "matched_count": summary["reconciled"],
            },
        )
        session.commit()
        logger.info("=== Pipeline completed successfully! ===")

    except Exception as exc:
        logger.exception("Pipeline failed: %s", exc)
        session.rollback()
        summary["status"] = "failed"
        finished_at = datetime.datetime.now(datetime.timezone.utc)
        summary["finished_at"] = finished_at.isoformat()
        log_ingest_run(
            session,
            {
                "id": ingest_run.id,
                "finished_at": finished_at,
                "status": "failed",
                "error_message": str(exc),
            },
        )
        session.commit()
        raise
    finally:
        session.close()

    return summary


if __name__ == "__main__":
    result = run_pipeline()
    print(json.dumps(result, indent=2, default=str))
