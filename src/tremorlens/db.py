"""TremorLens database layer.

SQLAlchemy 2.x ORM models, engine/session factories, and idempotent upsert helpers
for PostgreSQL on Neon.
"""

from __future__ import annotations

import datetime
from typing import Any

import pandas as pd
from sqlalchemy import (
    BigInteger,
    Boolean,
    DateTime,
    Float,
    Integer,
    String,
    Text,
    create_engine,
    delete,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB, insert as pg_insert
from sqlalchemy.engine import Engine
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, sessionmaker, Session

from .models import RawEMSCEvent, RawUSGSEvent, RejectedRecord as PydanticRejectedRecord


class Base(DeclarativeBase):
    """Shared declarative base for all ORM models."""


class USGSEvent(Base):
    """Raw validated USGS earthquake event."""

    __tablename__ = "usgs_events"

    event_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    time: Mapped[datetime.datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)
    latitude: Mapped[float] = mapped_column(Float, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, nullable=False)
    depth: Mapped[float] = mapped_column(Float, nullable=False)
    magnitude: Mapped[float] = mapped_column(Float, nullable=False, index=True)
    magnitude_type: Mapped[str | None] = mapped_column(String(16), nullable=True)
    place: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[str | None] = mapped_column(String(32), nullable=True)
    net: Mapped[str | None] = mapped_column(String(16), nullable=True)
    ingested_at: Mapped[datetime.datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )


class EMSCEvent(Base):
    """Raw validated EMSC earthquake event."""

    __tablename__ = "emsc_events"

    event_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    time: Mapped[datetime.datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)
    latitude: Mapped[float] = mapped_column(Float, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, nullable=False)
    depth: Mapped[float] = mapped_column(Float, nullable=False)
    magnitude: Mapped[float] = mapped_column(Float, nullable=False, index=True)
    magnitude_type: Mapped[str | None] = mapped_column(String(16), nullable=True)
    author: Mapped[str | None] = mapped_column(Text, nullable=True)
    ingested_at: Mapped[datetime.datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )


class EventClean(Base):
    """Reconciled unified earthquake catalogue."""

    __tablename__ = "events_clean"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    usgs_id: Mapped[str | None] = mapped_column(String(64), nullable=True, index=True)
    emsc_id: Mapped[str | None] = mapped_column(String(64), nullable=True, index=True)
    time: Mapped[datetime.datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)
    latitude: Mapped[float] = mapped_column(Float, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, nullable=False)
    depth: Mapped[float] = mapped_column(Float, nullable=False)
    magnitude: Mapped[float] = mapped_column(Float, nullable=False, index=True)
    source_label: Mapped[str] = mapped_column(String(16), nullable=False, index=True)
    time_diff_s: Mapped[float | None] = mapped_column(Float, nullable=True)
    dist_km: Mapped[float | None] = mapped_column(Float, nullable=True)
    mag_diff: Mapped[float | None] = mapped_column(Float, nullable=True)
    region: Mapped[str | None] = mapped_column(String(64), nullable=True, index=True)
    is_default_depth: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime.datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )


class RejectedRecord(Base):
    """Quarantine table for records failing validation."""

    __tablename__ = "rejected_records"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    source: Mapped[str] = mapped_column(String(16), nullable=False, index=True)
    raw_payload: Mapped[dict[str, Any] | None] = mapped_column(JSONB, nullable=True)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    rejected_at: Mapped[datetime.datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )


class IngestRun(Base):
    """Audit log for each pipeline run."""

    __tablename__ = "ingest_runs"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    started_at: Mapped[datetime.datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    finished_at: Mapped[datetime.datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    status: Mapped[str] = mapped_column(String(16), default="running")
    usgs_fetched: Mapped[int] = mapped_column(Integer, default=0)
    emsc_fetched: Mapped[int] = mapped_column(Integer, default=0)
    usgs_loaded: Mapped[int] = mapped_column(Integer, default=0)
    emsc_loaded: Mapped[int] = mapped_column(Integer, default=0)
    rejected_count: Mapped[int] = mapped_column(Integer, default=0)
    matched_count: Mapped[int] = mapped_column(Integer, default=0)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)


def get_engine(database_url: str | Any) -> Engine:
    """Create and return a SQLAlchemy Engine."""
    if hasattr(database_url, "DATABASE_URL"):
        database_url = database_url.DATABASE_URL
    url_str = str(database_url)
    if url_str.startswith("postgresql://") and not url_str.startswith("postgresql+"):
        url_str = url_str.replace("postgresql://", "postgresql+psycopg2://", 1)
    return create_engine(url_str, pool_pre_ping=True)


def get_session_factory(engine: Engine) -> sessionmaker[Session]:
    """Return a sessionmaker bound to engine."""
    return sessionmaker(bind=engine, autoflush=False, autocommit=False, class_=Session)


def upsert_usgs_events(session: Session, events: list[RawUSGSEvent] | pd.DataFrame, **kwargs: Any) -> int:
    """Upsert USGS events using PostgreSQL ON CONFLICT (event_id) DO UPDATE."""
    if isinstance(events, pd.DataFrame):
        if events.empty:
            return 0
        df = events.copy()
        if "event_id" not in df.columns and "id" in df.columns:
            df["event_id"] = df["id"]
        rows = df.to_dict(orient="records")
    else:
        if not events:
            return 0
        rows = [
            {
                "event_id": e.event_id,
                "time": e.time,
                "latitude": float(e.latitude),
                "longitude": float(e.longitude),
                "depth": float(e.depth),
                "magnitude": float(e.magnitude),
                "magnitude_type": e.magnitude_type,
                "place": e.place,
                "status": e.status,
                "net": e.net,
            }
            for e in events
        ]

    # Filter to valid table columns
    table_cols = {c.name for c in USGSEvent.__table__.columns if c.name != "ingested_at"}
    clean_rows = [{k: v for k, v in r.items() if k in table_cols} for r in rows]

    stmt = pg_insert(USGSEvent).values(clean_rows)
    update_cols = {col: stmt.excluded[col] for col in table_cols if col != "event_id"}
    stmt = stmt.on_conflict_do_update(index_elements=["event_id"], set_=update_cols)

    result = session.execute(stmt)
    return result.rowcount or len(clean_rows)


def upsert_emsc_events(session: Session, events: list[RawEMSCEvent] | pd.DataFrame, **kwargs: Any) -> int:
    """Upsert EMSC events using PostgreSQL ON CONFLICT (event_id) DO UPDATE."""
    if isinstance(events, pd.DataFrame):
        if events.empty:
            return 0
        df = events.copy()
        if "event_id" not in df.columns and "id" in df.columns:
            df["event_id"] = df["id"]
        rows = df.to_dict(orient="records")
    else:
        if not events:
            return 0
        rows = [
            {
                "event_id": e.event_id,
                "time": e.time,
                "latitude": float(e.latitude),
                "longitude": float(e.longitude),
                "depth": float(e.depth),
                "magnitude": float(e.magnitude),
                "magnitude_type": e.magnitude_type,
                "author": e.author,
            }
            for e in events
        ]

    table_cols = {c.name for c in EMSCEvent.__table__.columns if c.name != "ingested_at"}
    clean_rows = [{k: v for k, v in r.items() if k in table_cols} for r in rows]

    stmt = pg_insert(EMSCEvent).values(clean_rows)
    update_cols = {col: stmt.excluded[col] for col in table_cols if col != "event_id"}
    stmt = stmt.on_conflict_do_update(index_elements=["event_id"], set_=update_cols)

    result = session.execute(stmt)
    return result.rowcount or len(clean_rows)


def insert_reconciled(session: Session, df: pd.DataFrame, **kwargs: Any) -> int:
    """Truncate/clear events_clean and bulk insert the reconciled DataFrame."""
    if df.empty:
        return 0

    session.execute(delete(EventClean))

    cols = {c.name for c in EventClean.__table__.columns if c.name not in ("id", "created_at")}
    sub_df = df[[c for c in df.columns if c in cols]].copy()

    records = sub_df.where(pd.notnull(sub_df), other=None).to_dict(orient="records")
    session.execute(EventClean.__table__.insert(), records)
    return len(records)


def insert_rejected(session: Session, records: list[PydanticRejectedRecord | Any], **kwargs: Any) -> None:
    """Bulk insert rejected records."""
    if not records:
        return

    orm_records = []
    for r in records:
        if isinstance(r, RejectedRecord):
            orm_records.append(r)
        else:
            orm_records.append(
                RejectedRecord(
                    source=str(getattr(r, "source", "unknown")),
                    raw_payload=getattr(r, "raw_payload", {}),
                    error_message=str(getattr(r, "error_message", "")),
                )
            )
    session.add_all(orm_records)


def log_ingest_run(session: Session, run_data: dict[str, Any]) -> IngestRun:
    """Create or update an IngestRun audit record."""
    run_id = run_data.get("id")
    if run_id is not None:
        run = session.get(IngestRun, run_id)
        if run is not None:
            for k, v in run_data.items():
                if k != "id" and hasattr(run, k):
                    setattr(run, k, v)
            return run

    run = IngestRun(**{k: v for k, v in run_data.items() if hasattr(IngestRun, k)})
    session.add(run)
    session.flush()
    return run
