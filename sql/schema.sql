CREATE TABLE IF NOT EXISTS usgs_events (
    event_id       TEXT PRIMARY KEY,
    time           TIMESTAMPTZ NOT NULL,
    latitude       DOUBLE PRECISION,
    longitude      DOUBLE PRECISION,
    depth          DOUBLE PRECISION,
    magnitude      DOUBLE PRECISION,
    magnitude_type TEXT,
    place          TEXT,
    status         TEXT,
    net            TEXT,
    ingested_at    TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS emsc_events (
    event_id       TEXT PRIMARY KEY,
    time           TIMESTAMPTZ NOT NULL,
    latitude       DOUBLE PRECISION,
    longitude      DOUBLE PRECISION,
    depth          DOUBLE PRECISION,
    magnitude      DOUBLE PRECISION,
    magnitude_type TEXT,
    author         TEXT,
    ingested_at    TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS events_clean (
    id               SERIAL PRIMARY KEY,
    usgs_id          TEXT REFERENCES usgs_events (event_id),
    emsc_id          TEXT REFERENCES emsc_events (event_id),
    time             TIMESTAMPTZ,
    latitude         DOUBLE PRECISION,
    longitude        DOUBLE PRECISION,
    depth            DOUBLE PRECISION,
    magnitude        DOUBLE PRECISION,
    source_label     TEXT CHECK (source_label IN ('both', 'usgs_only', 'emsc_only')),
    time_diff_s      DOUBLE PRECISION,
    dist_km          DOUBLE PRECISION,
    mag_diff         DOUBLE PRECISION,
    region           TEXT,
    is_default_depth BOOLEAN DEFAULT FALSE,
    created_at       TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS rejected_records (
    id            SERIAL PRIMARY KEY,
    source        TEXT CHECK (source IN ('usgs', 'emsc')),
    raw_payload   JSONB,
    error_message TEXT,
    rejected_at   TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ingest_runs (
    id             SERIAL PRIMARY KEY,
    started_at     TIMESTAMPTZ NOT NULL,
    finished_at    TIMESTAMPTZ,
    status         TEXT DEFAULT 'running',
    usgs_fetched   INT DEFAULT 0,
    emsc_fetched   INT DEFAULT 0,
    usgs_loaded    INT DEFAULT 0,
    emsc_loaded    INT DEFAULT 0,
    rejected_count INT DEFAULT 0,
    matched_count  INT DEFAULT 0,
    error_message  TEXT
);

-- Indexes on usgs_events
CREATE INDEX IF NOT EXISTS idx_usgs_events_time
    ON usgs_events (time);

CREATE INDEX IF NOT EXISTS idx_usgs_events_magnitude
    ON usgs_events (magnitude);

CREATE INDEX IF NOT EXISTS idx_usgs_events_lat_lon
    ON usgs_events (latitude, longitude);

-- Indexes on emsc_events
CREATE INDEX IF NOT EXISTS idx_emsc_events_time
    ON emsc_events (time);

CREATE INDEX IF NOT EXISTS idx_emsc_events_magnitude
    ON emsc_events (magnitude);

CREATE INDEX IF NOT EXISTS idx_emsc_events_lat_lon
    ON emsc_events (latitude, longitude);

-- Indexes on events_clean
CREATE INDEX IF NOT EXISTS idx_events_clean_time
    ON events_clean (time);

CREATE INDEX IF NOT EXISTS idx_events_clean_source_label
    ON events_clean (source_label);

CREATE INDEX IF NOT EXISTS idx_events_clean_region
    ON events_clean (region);

CREATE INDEX IF NOT EXISTS idx_events_clean_magnitude
    ON events_clean (magnitude);

-- Indexes on rejected_records
CREATE INDEX IF NOT EXISTS idx_rejected_records_source_rejected_at
    ON rejected_records (source, rejected_at);
