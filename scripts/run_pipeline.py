"""TremorLens pipeline CLI runner.

Example:
    python scripts/run_pipeline.py --start-year 2024 --end-year 2024 --min-mag 4.5
"""

from __future__ import annotations

import argparse
import json
import logging
import sys

from tremorlens.pipeline import run_pipeline
from tremorlens.settings import settings


def main() -> None:
    parser = argparse.ArgumentParser(description="Run the TremorLens earthquake ETL pipeline.")
    parser.add_argument(
        "--start-year",
        type=int,
        default=settings.USGS_START_YEAR,
        help="Start year (inclusive), e.g. 2000",
    )
    parser.add_argument(
        "--end-year",
        type=int,
        default=settings.USGS_END_YEAR,
        help="End year (inclusive), e.g. 2026",
    )
    parser.add_argument(
        "--min-mag",
        type=float,
        default=settings.USGS_MIN_MAG,
        help="Minimum magnitude threshold, e.g. 4.5",
    )
    parser.add_argument(
        "--log-level",
        type=str,
        default=settings.LOG_LEVEL,
        choices=["DEBUG", "INFO", "WARNING", "ERROR"],
        help="Logging verbosity level",
    )

    args = parser.parse_args()

    # Apply CLI overrides to settings
    settings.USGS_START_YEAR = args.start_year
    settings.USGS_END_YEAR = args.end_year
    settings.USGS_MIN_MAG = args.min_mag
    settings.EMSC_MIN_MAG = args.min_mag
    settings.LOG_LEVEL = args.log_level

    try:
        summary = run_pipeline(settings)
        print("\n" + "=" * 50)
        print("PIPELINE EXECUTION SUMMARY")
        print("=" * 50)
        print(json.dumps(summary, indent=2, default=str))
    except Exception as exc:
        print(f"\nPipeline failed with error: {exc}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
