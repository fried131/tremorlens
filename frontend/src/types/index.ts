export type NavigationTab =
  | 'overview'
  | 'map'
  | 'pakistan'
  | 'explorer'
  | 'analytics'
  | 'comparison'
  | 'operations'
  | 'quality'
  | 'monitor'
  | 'about';

export interface Earthquake {
  id: number;
  usgs_id?: string | null;
  emsc_id?: string | null;
  time: string;
  latitude: number;
  longitude: number;
  depth: number;
  magnitude: number;
  source_label: 'both' | 'usgs_only' | 'emsc_only';
  time_diff_s?: number | null;
  dist_km?: number | null;
  mag_diff?: number | null;
  region?: string | null;
  is_default_depth: boolean;
}

export interface GlobalKPIs {
  total_earthquakes: number;
  m4_5_plus: number;
  m5_0_plus: number;
  m6_0_plus: number;
  m7_0_plus: number;
  avg_magnitude: number;
  avg_depth_km: number;
  match_rate_pct: number;
  both_count: number;
  usgs_only_count: number;
  emsc_only_count: number;
  max_magnitude: number;
  max_event_region?: string | null;
  max_event_time?: string | null;
  depth_10km_nominal_pct?: number;
}

export interface PakistanIntelligence {
  total_earthquakes: number;
  m5_plus: number;
  m6_plus: number;
  avg_magnitude: number;
  avg_depth_km: number;
  strongest_event: {
    magnitude: number;
    time: string;
    depth_km: number;
    latitude: number;
    longitude: number;
    region: string;
  };
  nominal_10km_depth_count: number;
  nominal_10km_depth_pct: number;
  provinces: Record<string, number>;
  hindu_kush: {
    total_events: number;
    deep_mantle_events_gt_150km: number;
    deep_mantle_pct: number;
    description: string;
  };
  gutenberg_richter: {
    b_value: number;
    a_value: number;
    interpretation: string;
  };
  historical_significant: Array<{
    name: string;
    magnitude: number;
    date: string;
    depth_km: number;
    fatalities: string;
    fault: string;
  }>;
  events?: Earthquake[];
}

export interface MagnitudeFrequencyData {
  formula: string;
  global_fit: {
    a_value: number;
    b_value: number;
    r_squared: number;
    magnitude_completeness_mc: number;
  };
  curve: Array<{
    magnitude: number;
    cumulative_count: number;
    log_count: number;
  }>;
  regional_b_values: Array<{
    region: string;
    b_value: number;
    events: number;
    note: string;
  }>;
}

export interface DepthAnalyticsData {
  nominal_10km_spike: {
    description: string;
    nominal_count: number;
    nominal_pct: number;
  };
  depth_zones: Array<{
    zone: string;
    count: number;
    pct: number;
    description: string;
  }>;
  depth_histogram_all: Array<{ bin_km: string; count: number }>;
  depth_histogram_reliable_only: Array<{ bin_km: string; count: number }>;
}

export interface TemporalAnalyticsData {
  annual_trend: Array<{ year: number; count: number }>;
  monthly_seasonality: {
    data: Array<{ month: string; count: number }>;
    conclusion: string;
  };
  aftershock_case_studies: Array<{
    event: string;
    date: string;
    mainshock_coords: [number, number];
    omori_p_value: number;
    first_30_days_aftershocks: number;
    decay_curve: Array<{ day: number; aftershocks: number }>;
  }>;
}

export interface ComparisonAnalyticsData {
  summary: {
    total_usgs_events: number;
    total_emsc_events: number;
    reconciled_both: number;
    usgs_only: number;
    emsc_only: number;
    overall_match_rate_pct: number;
    independence_caveat: string;
  };
  agreement_metrics: {
    magnitude_pearson_r: number;
    magnitude_rmse: number;
    magnitude_mean_bias: number;
    time_diff_mean_s: number;
    time_diff_median_s: number;
    dist_km_mean: number;
    dist_km_median: number;
  };
  magnitude_difference_distribution: Array<{ diff_bin: string; count: number }>;
  epicentral_distance_distribution: Array<{ dist_bin_km: string; count: number }>;
  coverage_by_year: Array<{
    year: number;
    usgs: number;
    emsc: number;
    match_rate_pct: number;
  }>;
}

export interface PipelineStage {
  stage: string;
  description: string;
  status: 'operational' | 'degraded' | 'running';
  retries_max?: number;
  backoff_factor?: number;
  total_fetched?: number;
  rejected_records_count?: number;
  zero_silent_drop?: boolean;
  tolerances?: { time_s: number; dist_km: number; magnitude: number };
  tables?: string[];
}

export interface IngestRunRecord {
  id: number;
  started_at: string;
  finished_at?: string | null;
  status: string;
  usgs_fetched: number;
  emsc_fetched: number;
  usgs_loaded: number;
  emsc_loaded: number;
  rejected_count: number;
  matched_count: number;
  error_message?: string | null;
}

export interface OperationsData {
  pipeline_stages: PipelineStage[];
  dataset_coverage: {
    start_year: number;
    end_year: number;
    total_years: number;
    earliest_event_date: string;
    latest_event_date: string;
    min_magnitude: number;
  };
  ingest_runs: IngestRunRecord[];
  rejected_samples: Array<{
    id: number;
    source: string;
    error_message: string;
    rejected_at: string;
    raw_payload: any;
  }>;
}

export interface IngestLogEntry {
  timestamp: string;
  level: string;
  phase: string;
  message: string;
}

export interface IngestCaptureStatus {
  is_running: boolean;
  cancel_requested: boolean;
  start_date: string;
  end_date: string;
  min_magnitude: number;
  current_phase: string;
  current_window: string;
  progress_pct: number;
  records_fetched_usgs: number;
  records_fetched_emsc: number;
  records_loaded_clean: number;
  records_matched: number;
  records_rejected: number;
  run_id?: number | null;
  latest_batch?: Earthquake[];
  live_kpis?: Partial<GlobalKPIs>;
  logs: IngestLogEntry[];
}
