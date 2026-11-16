"""Centralised settings for TremorLens."""

from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict

_ENV_PATH = Path(__file__).resolve().parents[2] / ".env"


class Settings(BaseSettings):
    """Centralised settings loaded from environment variables or .env file."""

    DATABASE_URL: str = "postgresql+psycopg2://postgres:postgres@localhost:5432/tremorlens"
    LOG_LEVEL: str = "INFO"

    USGS_BASE_URL: str = "https://earthquake.usgs.gov/fdsnws/event/1/query"
    USGS_MIN_MAG: float = 4.5
    USGS_START_YEAR: int = 2000
    USGS_END_YEAR: int = 2026

    EMSC_BASE_URL: str = "https://www.seismicportal.eu/fdsnws/event/1/query"
    EMSC_MIN_MAG: float = 4.5

    MATCH_TIME_TOLERANCE_S: int = 60
    MATCH_DIST_TOLERANCE_KM: float = 100.0
    MATCH_MAG_TOLERANCE: float = 0.5

    REQUEST_MAX_RETRIES: int = 5
    REQUEST_BACKOFF_FACTOR: float = 2.0
    REQUEST_TIMEOUT_S: int = 60

    model_config = SettingsConfigDict(
        env_file=str(_ENV_PATH) if _ENV_PATH.exists() else ".env",
        extra="ignore",
    )


settings = Settings()
