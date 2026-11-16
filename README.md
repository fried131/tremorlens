# TremorLens 🌍🔍
### A Global Earthquake Data Pipeline (ETL + EDA)

[![Python 3.11+](https://img.shields.io/badge/python-3.11+-blue.svg)](https://www.python.org/downloads/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon_Cloud-336791.svg)](https://neon.tech)
[![Pydantic v2](https://img.shields.io/badge/Pydantic-v2.7+-green.svg)](https://docs.pydantic.dev/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

---

## 📌 Problem & Motivation

Earthquake catalogues published by different seismic agencies frequently disagree on event magnitude, hypocentral depth, location, and even on whether an event occurred. 

**TremorLens** builds an automated, robust, and validated global earthquake dataset by extracting, cleaning, and reconciling records from two independent international public catalogues:
1. **USGS (United States Geological Survey)** — Primary global catalogue.
2. **EMSC (European-Mediterranean Seismological Centre / SeismicPortal)** — Independent validation network.

The resulting unified database powers comprehensive exploratory data analysis (EDA) and feeds downstream machine learning projects (scikit-learn hazard estimation and PyTorch deep learning models).

---

## 🏛️ System Architecture

```mermaid
flowchart TD
    subgraph Data Sources
        USGS["USGS FDSNWS API<br/>(M &ge; 4.5, 2000–2026<br/>~188k events)"]
        EMSC["EMSC SeismicPortal API<br/>(M &ge; 4.5, 2000–2026<br/>~124k events)"]
    end

    subgraph Extract & Validate
        ExtUSGS["extract.py<br/>Monthly windows + Tenacity backoff"]
        ExtEMSC["extract.py<br/>Monthly windows + Tenacity backoff"]
        ValUSGS["validate.py<br/>Pydantic v2 RawUSGSEvent"]
        ValEMSC["validate.py<br/>Pydantic v2 RawEMSCEvent<br/>(abs depth fix)"]
        Rej["rejected_records Table<br/>(raw JSON payload + validation error)"]
    end

    subgraph Transform & Reconcile
        Trans["transform.py<br/>UTC Datetime, Region assignment,<br/>Default-depth (10km) flag"]
        Rec["reconcile.py<br/>1-to-1 Greedy Matching:<br/>&Delta;t &le; 60s &middot; &Delta;dist &le; 100km &middot; &Delta;M &le; 0.5"]
    end

    subgraph Storage: Neon PostgreSQL
        T_USGS[("usgs_events<br/>(Upsert ON CONFLICT)")]
        T_EMSC[("emsc_events<br/>(Upsert ON CONFLICT)")]
        T_CLEAN[("events_clean<br/>(both | usgs_only | emsc_only)")]
        T_RUNS[("ingest_runs<br/>(Audit log)")]
    end

    subgraph Analysis & Downstream
        EDA["6 Jupyter EDA Notebooks"]
        ML["Downstream Models<br/>(scikit-learn & PyTorch)"]
    end

    USGS --> ExtUSGS --> ValUSGS
    EMSC --> ExtEMSC --> ValEMSC
    ValUSGS -- Valid --> Trans
    ValEMSC -- Valid --> Trans
    ValUSGS -- Invalid --> Rej
    ValEMSC -- Invalid --> Rej
    Trans --> T_USGS
    Trans --> T_EMSC
    Trans --> Rec
    Rec --> T_CLEAN
    T_CLEAN --> EDA
    T_CLEAN --> ML
```

---

## 📂 Project Structure

```
TremorLens/
├── pyproject.toml              # Build config & dependencies (Hatchling)
├── .env.example                # Environment configuration template
├── .gitignore                  # Git ignore rules for data science & python
├── README.md                   # Complete documentation
│
├── src/
│   └── tremorlens/
│       ├── __init__.py         # Package root & public exports
│       ├── settings.py         # Pydantic BaseSettings loaded from .env
│       ├── models.py           # Pydantic v2 data models & validators
│       ├── extract.py          # FDSN API clients with retry & monthly pagination
│       ├── validate.py         # Pydantic validation & rejection categorization
│       ├── transform.py        # pandas cleaning, regions & 10km depth flagging
│       ├── reconcile.py        # Cross-catalogue 1-to-1 matching & stats
│       ├── db.py               # SQLAlchemy 2.0 ORM & PostgreSQL upsert helpers
│       └── pipeline.py         # Full ETL pipeline execution orchestrator
│
├── tests/
│   ├── __init__.py
│   ├── conftest.py             # Pytest fixtures (sample features & mock data)
│   ├── test_models.py          # 10 tests for Pydantic event validation
│   ├── test_validate.py        # Tests for rejection handling & sign normalization
│   ├── test_transform.py       # Tests for region classification & depth flags
│   └── test_reconcile.py       # 6 tests for haversine & matching algorithm
│
├── sql/
│   └── schema.sql              # Raw PostgreSQL DDL with indexes
│
├── scripts/
│   ├── init_db.py              # Database initialization script
│   └── run_pipeline.py         # CLI runner with year & magnitude filters
│
└── notebooks/
    ├── 01_data_quality.ipynb         # Match rate by year, rejection reasons, EMSC gap
    ├── 02_magnitude_frequency.ipynb   # Gutenberg-Richter law, global & regional b-values
    ├── 03_depth_analysis.ipynb       # 10km default depth spike & tectonic zones
    ├── 04_time_patterns.ipynb        # Annual/monthly trends, Sumatra & Tohoku aftershocks
    ├── 05_spatial_analysis.ipynb     # Global density, Ring of Fire, Pakistan / Hindu Kush
    └── 06_source_comparison.ipynb    # USGS vs EMSC magnitude & depth agreement
```

---

## 🚀 Quick Start

### 1. Clone & Install Dependencies
```bash
git clone https://github.com/your-username/TremorLens.git
cd TremorLens

# Install in editable mode with development dependencies
pip install -e ".[dev]"
```

### 2. Configure Database
TremorLens uses PostgreSQL (hosted on [Neon.tech](https://neon.tech) free tier).
Create a `.env` file from the template:
```bash
cp .env.example .env
```
Edit `.env` and add your Neon connection string:
```env
DATABASE_URL=postgresql+psycopg2://<user>:<password>@<ep-xyz>.neon.tech/tremorlens?sslmode=require
LOG_LEVEL=INFO
USGS_MIN_MAG=4.5
USGS_START_YEAR=2000
USGS_END_YEAR=2026
```

### 3. Initialize Database Tables
Create all five tables and performance indexes automatically:
```bash
python scripts/init_db.py
```

### 4. Run the Pipeline
To run a sample test window (e.g., year 2024):
```bash
python scripts/run_pipeline.py --start-year 2024 --end-year 2024 --min-mag 4.5
```
To run the full historical pipeline (2000 to 2026):
```bash
python -m tremorlens.pipeline
```

### 5. Run Automated Tests
```bash
pytest
```

### 6. Explore the EDA Notebooks
```bash
jupyter lab notebooks/
```

---

## 🔬 Pipeline Details

### 1. Extract (FDSN Web Services)
- **Monthly Query Windows**: Both the USGS and EMSC APIs limit responses to 20,000 events per query. Partitioning queries into monthly windows guarantees queries stay well within limits while enabling granular progress tracking and resumability.
- **Resilience with Tenacity**: Uses exponential backoff (multiplier 2.0, up to 5 retries) against HTTP 429 (rate limiting) and 5xx errors.

### 2. Validate (Pydantic v2)
Every event payload is validated against strict domain boundaries:
- `latitude`: $[-90.0, 90.0]$
- `longitude`: $[-180.0, 180.0]$
- `depth`: $[0.0, 800.0]$ km
- `magnitude`: $[0.0, 10.0]$ (not null)

**Zero Silent Dropping**: Records failing validation are inserted into the `rejected_records` table along with the complete raw JSON payload and exact validation failure message for auditability.

### 3. Transform (pandas & NumPy)
- **EMSC Depth Sign Fix**: EMSC encodes hypocentral depth with negative values in some feeds. Transformed to positive-downward via `abs(depth)`.
- **Default Depth Imputation Flag**: Historical earthquake records frequently assign a default nominal depth of `10.0 km` when hypocentral depth cannot be resolved. TremorLens explicitly flags these events (`is_default_depth = True`) to prevent skewing subsurface seismicity models.
- **Geographic Region Assignment**: Vectorized geographic categorization tagging events by major seismic zones (Pacific Ring of Fire, Central Asia & Hindu Kush, Mediterranean, etc.).

### 4. Reconcile (Cross-Source 1-to-1 Matching)
Earthquakes recorded by USGS and EMSC are matched using a greedy one-to-one algorithm:
1. Candidate pairing requires origin times within **&le; 60 seconds**.
2. Hypocentral distance calculated via vectorised **Haversine formula &le; 100 km**.
3. Reported magnitude difference **&le; 0.5**.
4. Ties resolved by minimum absolute time difference; matched EMSC records cannot be matched twice.
5. Reconciled catalogue assigns categorical provenance labels: `both`, `usgs_only`, and `emsc_only`.

### 5. Load (Neon PostgreSQL)
- **Idempotent Upserts**: `usgs_events` and `emsc_events` use PostgreSQL `ON CONFLICT (event_id) DO UPDATE`.
- **Atomic Runs**: `events_clean` is refreshed atomically within a transaction.
- **Audit Tracking**: `ingest_runs` stores row counts, fetch/load durations, rejection counts, and error logs for every run.

---

## 📊 Exploratory Data Analysis (EDA)

The `notebooks/` directory contains 6 in-depth analytical workflows:

| Notebook | Focus Area | Key Findings & Techniques |
| :--- | :--- | :--- |
| **`01_data_quality.ipynb`** | Data Quality & Audit | Annual match rate between USGS and EMSC, rejection taxonomy, EMSC early-2000s coverage gap. |
| **`02_magnitude_frequency.ipynb`** | Gutenberg-Richter Law | $\log_{10} N = a - bM$ estimation, global $b \approx 1.0$, regional variations, and magnitude completeness ($M_c$). |
| **`03_depth_analysis.ipynb`** | Hypocentral Depth | Visualizing the artificial 10 km default spike, subduction zone depth profiles, and Hindu Kush deep seismic slab (>200 km). |
| **`04_time_patterns.ipynb`** | Temporal Trends & Aftershocks | Decadal event frequency, seasonality checks (none), and Omori's law aftershock decay (Sumatra 2004 $M_w 9.1$, Tohoku 2011 $M_w 9.0$). |
| **`05_spatial_analysis.ipynb`** | Spatial Distribution | Interactive global maps (Plotly), subduction zone clustering, and focused analysis of Pakistan and the Hindu Kush seismic zone. |
| **`06_source_comparison.ipynb`** | Catalogue Agreement | Magnitude correlation, depth disparity, epicenter distance distribution, and systematic network bias. |

---

## 🧪 Testing

The test suite covers model validation, feature parsing, sign normalization, transformation, and matching:
```bash
pytest -v
```

---

## 🗺️ Downstream Roadmap

1. **scikit-learn Baseline Model**: Earthquake magnitude classification and recurrence interval prediction using historical features.
2. **PyTorch Spatio-Temporal Model**: Graph Neural Network (GNN) / Transformer model predicting aftershock spatial probability grids based on reconciled event sequences.

---

## 📜 License

MIT License. See [LICENSE](LICENSE) for details.
