import {
  GlobalKPIs,
  Earthquake,
  PakistanIntelligence,
  MagnitudeFrequencyData,
  DepthAnalyticsData,
  TemporalAnalyticsData,
  ComparisonAnalyticsData,
  OperationsData,
  IngestCaptureStatus,
} from '../types';

const API_BASE = String((import.meta as any).env?.VITE_API_BASE_URL || '/api').replace(/\/+$/, '');

export async function fetchHealth(): Promise<{ status: string; database_connected: boolean; table_counts: Record<string, number> }> {
  try {
    const res = await fetch(`${API_BASE}/health`);
    if (!res.ok) throw new Error('Health check failed');
    return await res.json();
  } catch (err) {
    return { status: 'offline', database_connected: false, table_counts: {} };
  }
}

export async function fetchKPIs(): Promise<GlobalKPIs> {
  const res = await fetch(`${API_BASE}/kpi`);
  if (!res.ok) throw new Error('Failed to fetch KPIs');
  return res.json();
}

export interface EventsQuery {
  page?: number;
  pageSize?: number;
  minMag?: number;
  maxMag?: number;
  minDepth?: number;
  maxDepth?: number;
  startDate?: string;
  endDate?: string;
  region?: string;
  sourceLabel?: string;
  search?: string;
  sortBy?: string;
  sortDir?: string;
}

export interface EventsResponse {
  items: Earthquake[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export async function fetchEvents(params: EventsQuery = {}): Promise<EventsResponse> {
  const query = new URLSearchParams();
  if (params.page) query.append('page', params.page.toString());
  if (params.pageSize) query.append('page_size', params.pageSize.toString());
  if (params.minMag !== undefined && params.minMag !== null) query.append('min_mag', params.minMag.toString());
  if (params.maxMag !== undefined && params.maxMag !== null) query.append('max_mag', params.maxMag.toString());
  if (params.minDepth !== undefined && params.minDepth !== null) query.append('min_depth', params.minDepth.toString());
  if (params.maxDepth !== undefined && params.maxDepth !== null) query.append('max_depth', params.maxDepth.toString());
  if (params.startDate) query.append('start_date', params.startDate);
  if (params.endDate) query.append('end_date', params.endDate);
  if (params.region) query.append('region', params.region);
  if (params.sourceLabel) query.append('source_label', params.sourceLabel);
  if (params.search) query.append('search', params.search);
  if (params.sortBy) query.append('sort_by', params.sortBy);
  if (params.sortDir) query.append('sort_dir', params.sortDir);

  const res = await fetch(`${API_BASE}/events?${query.toString()}`);
  if (!res.ok) throw new Error('Failed to fetch events');
  return res.json();
}

// Ultra-fast cached map event fetcher for instantaneous 2D and 3D map rendering
const mapEventsCache = new Map<string, { items: Earthquake[]; total: number; timestamp: number }>();

export async function fetchFastMapEvents(params: {
  minMag?: number;
  maxMag?: number;
  region?: string;
  sourceLabel?: string;
  startDate?: string;
  endDate?: string;
  pageSize?: number;
  forceRefresh?: boolean;
} = {}): Promise<{ items: Earthquake[]; total: number }> {
  const {
    minMag = 4.5,
    maxMag,
    region,
    sourceLabel,
    startDate = '1996-01-01',
    endDate,
    pageSize = 1000,
    forceRefresh = false,
  } = params;
  const cacheKey = `${minMag}_${maxMag || ''}_${region || ''}_${sourceLabel || ''}_${startDate || ''}_${endDate || ''}_${pageSize}`;

  if (forceRefresh) {
    mapEventsCache.delete(cacheKey);
  } else if (mapEventsCache.has(cacheKey)) {
    const cached = mapEventsCache.get(cacheKey)!;
    if (cached.items.length > 0 && Date.now() - cached.timestamp < 180000) {
      return { items: cached.items, total: cached.total };
    }
  }

  const res = await fetchEvents({
    page: 1,
    pageSize,
    minMag,
    maxMag,
    startDate,
    endDate,
    region: region === 'all' ? undefined : region,
    sourceLabel: sourceLabel === 'all' ? undefined : sourceLabel,
    sortBy: 'time',
    sortDir: 'desc',
  });

  const items = res.items || [];
  const total = res.total || 0;

  if (items.length > 0) {
    mapEventsCache.set(cacheKey, {
      items,
      total,
      timestamp: Date.now(),
    });
  }

  return { items: res.items, total: res.total };
}

let memoryCacheHistoricalEvents: Earthquake[] | null = null;

export interface HistoricalLoadProgress {
  loaded: number;
  total: number;
  percent: number;
  isComplete: boolean;
}

export async function fetchAllHistoricalEvents(
  options: {
    minMag?: number;
    startDate?: string;
    endDate?: string;
    onProgress?: (p: HistoricalLoadProgress) => void;
    forceRefresh?: boolean;
    batchSize?: number;
  } = {}
): Promise<Earthquake[]> {
  const { minMag = 4.5, startDate, endDate, onProgress, forceRefresh = false, batchSize = 1000 } = options;

  // Return cached if default criteria and cache is warm
  if (!forceRefresh && !startDate && !endDate && minMag === 4.5 && memoryCacheHistoricalEvents && memoryCacheHistoricalEvents.length > 0) {
    if (onProgress) {
      onProgress({
        loaded: memoryCacheHistoricalEvents.length,
        total: memoryCacheHistoricalEvents.length,
        percent: 100,
        isComplete: true,
      });
    }
    return memoryCacheHistoricalEvents;
  }

  // First page: returns total database count and first 1000 events immediately
  const firstRes = await fetchEvents({
    page: 1,
    pageSize: batchSize,
    minMag,
    startDate,
    endDate,
    sortBy: 'time',
    sortDir: 'desc',
  });

  const total = firstRes.total;
  const allEvents: Earthquake[] = [...firstRes.items];

  if (onProgress) {
    onProgress({
      loaded: allEvents.length,
      total,
      percent: total > 0 ? Math.min(100, Math.round((allEvents.length / total) * 100)) : 100,
      isComplete: allEvents.length >= total,
    });
  }

  const totalPages = firstRes.total_pages;
  if (totalPages > 1) {
    // Concurrent chunking: 4 pages per batch to maintain low latency without overwhelming connections
    const concurrency = 4;
    const remainingPages: number[] = [];
    for (let p = 2; p <= totalPages; p++) {
      remainingPages.push(p);
    }

    for (let i = 0; i < remainingPages.length; i += concurrency) {
      const chunk = remainingPages.slice(i, i + concurrency);
      const chunkResults = await Promise.all(
        chunk.map((p) =>
          fetchEvents({
            page: p,
            pageSize: batchSize,
            minMag,
            startDate,
            endDate,
            sortBy: 'time',
            sortDir: 'desc',
          }).catch((err) => {
            console.warn(`Failed to fetch historical page ${p}`, err);
            return { items: [] as Earthquake[], total, page: p, page_size: batchSize, total_pages: totalPages };
          })
        )
      );

      for (const res of chunkResults) {
        allEvents.push(...res.items);
      }

      if (onProgress) {
        onProgress({
          loaded: allEvents.length,
          total,
          percent: total > 0 ? Math.min(100, Math.round((allEvents.length / total) * 100)) : 100,
          isComplete: allEvents.length >= total,
        });
      }
    }
  }

  // Deduplicate by ID
  const seenIds = new Set<number>();
  const deduplicated: Earthquake[] = [];
  for (const ev of allEvents) {
    if (!seenIds.has(ev.id)) {
      seenIds.add(ev.id);
      deduplicated.push(ev);
    }
  }

  // Sort chronologically ascending for optimal temporal indexing & replay
  deduplicated.sort((a, b) => new Date(a.time).getTime() - new Date(b.time).getTime());

  if (!startDate && !endDate && minMag === 4.5) {
    memoryCacheHistoricalEvents = deduplicated;
  }

  return deduplicated;
}

export function clearHistoricalEventsCache(): void {
  memoryCacheHistoricalEvents = null;
}

export function clearAllMapCaches(): void {
  mapEventsCache.clear();
  memoryCacheHistoricalEvents = null;
}

export async function fetchGeoJSON(minMag: number = 4.5, limit: number = 2500, region?: string): Promise<any> {
  const query = new URLSearchParams({ min_mag: minMag.toString(), limit: limit.toString() });
  if (region) query.append('region', region);
  const res = await fetch(`${API_BASE}/events/geojson?${query.toString()}`);
  if (!res.ok) throw new Error('Failed to fetch GeoJSON');
  return res.json();
}

export async function fetchPakistanIntelligence(): Promise<PakistanIntelligence> {
  const res = await fetch(`${API_BASE}/pakistan`);
  if (!res.ok) throw new Error('Failed to fetch Pakistan intelligence');
  return res.json();
}

export async function fetchMagnitudeFrequency(): Promise<MagnitudeFrequencyData> {
  const res = await fetch(`${API_BASE}/analytics/magnitude-frequency`);
  if (!res.ok) throw new Error('Failed to fetch magnitude-frequency analytics');
  return res.json();
}

export async function fetchDepthAnalytics(): Promise<DepthAnalyticsData> {
  const res = await fetch(`${API_BASE}/analytics/depth`);
  if (!res.ok) throw new Error('Failed to fetch depth analytics');
  return res.json();
}

export async function fetchTemporalAnalytics(): Promise<TemporalAnalyticsData> {
  const res = await fetch(`${API_BASE}/analytics/temporal`);
  if (!res.ok) throw new Error('Failed to fetch temporal analytics');
  return res.json();
}

export async function fetchComparisonAnalytics(): Promise<ComparisonAnalyticsData> {
  const res = await fetch(`${API_BASE}/comparison`);
  if (!res.ok) throw new Error('Failed to fetch comparison analytics');
  return res.json();
}

export async function fetchOperationsIntelligence(): Promise<OperationsData> {
  const res = await fetch(`${API_BASE}/operations`);
  if (!res.ok) throw new Error('Failed to fetch operations intelligence');
  return res.json();
}

export const AUTH_STORAGE_KEY = 'tremorlens_auth_session';
export const SITE_GATE_STORAGE_KEY = 'tremorlens_site_unlocked';
export const SITE_PROTECTION_ENABLED_KEY = 'tremorlens_site_protection_enabled';
export const OPERATOR_PROTECTION_ENABLED_KEY = 'tremorlens_operator_protection_enabled';
export const DEFAULT_OPERATOR_TOKEN = 'tlen_auth_ronaldo_messi9899_2026';

export interface SecurityConfig {
  site_password_enabled: boolean;
  operator_password_enabled: boolean;
}

export function isSiteProtectionEnabled(): boolean {
  try {
    const val = localStorage.getItem(SITE_PROTECTION_ENABLED_KEY);
    // CRITICAL: Default to false if not explicitly set to 'true'.
    // If the database has password disabled, no user, phone, or new tab should ever be prompted with a password.
    return val === 'true';
  } catch {
    return false;
  }
}

export function isOperatorProtectionEnabled(): boolean {
  try {
    const val = localStorage.getItem(OPERATOR_PROTECTION_ENABLED_KEY);
    return val === null ? true : val === 'true';
  } catch {
    return true;
  }
}

export async function fetchSecurityConfig(): Promise<SecurityConfig> {
  try {
    const res = await fetch(`${API_BASE}/security/config`, { cache: 'no-cache' });
    if (res.ok) {
      const data: SecurityConfig = await res.json();
      const siteEnabled = Boolean(data.site_password_enabled);
      const opEnabled = Boolean(data.operator_password_enabled);

      localStorage.setItem(SITE_PROTECTION_ENABLED_KEY, siteEnabled ? 'true' : 'false');
      localStorage.setItem(OPERATOR_PROTECTION_ENABLED_KEY, opEnabled ? 'true' : 'false');

      if (!siteEnabled) {
        localStorage.setItem(SITE_GATE_STORAGE_KEY, 'true');
      } else {
        if (localStorage.getItem(SITE_GATE_STORAGE_KEY) !== 'true') {
          localStorage.removeItem(SITE_GATE_STORAGE_KEY);
        }
      }

      window.dispatchEvent(new Event('tremorlens_security_config_changed'));
      return {
        site_password_enabled: siteEnabled,
        operator_password_enabled: opEnabled,
      };
    }
  } catch (err) {
    console.warn('Failed to fetch security config from backend', err);
  }
  return {
    site_password_enabled: isSiteProtectionEnabled(),
    operator_password_enabled: isOperatorProtectionEnabled(),
  };
}

export async function updateSecurityConfig(payload: {
  site_password_enabled?: boolean;
  operator_password_enabled?: boolean;
  password: string;
}): Promise<SecurityConfig> {
  const res = await fetch(`${API_BASE}/security/config`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Authentication failed: Incorrect password.' }));
    throw new Error(err.detail || 'Authentication failed: Incorrect password. Only authorized administrators can update security settings.');
  }

  const data: SecurityConfig = await res.json();
  if (data.site_password_enabled !== undefined) {
    localStorage.setItem(SITE_PROTECTION_ENABLED_KEY, data.site_password_enabled ? 'true' : 'false');
    if (!data.site_password_enabled) {
      localStorage.setItem(SITE_GATE_STORAGE_KEY, 'true');
    } else {
      localStorage.removeItem(SITE_GATE_STORAGE_KEY);
    }
  }
  if (data.operator_password_enabled !== undefined) {
    localStorage.setItem(OPERATOR_PROTECTION_ENABLED_KEY, data.operator_password_enabled ? 'true' : 'false');
  }

  window.dispatchEvent(new Event('tremorlens_security_config_changed'));
  return data;
}

export function isSiteUnlocked(): boolean {
  try {
    if (!isSiteProtectionEnabled()) {
      return true;
    }
    return localStorage.getItem(SITE_GATE_STORAGE_KEY) === 'true';
  } catch {
    return true;
  }
}

export function unlockSiteAccess(): void {
  try {
    localStorage.setItem(SITE_GATE_STORAGE_KEY, 'true');
    window.dispatchEvent(new Event('tremorlens_security_config_changed'));
  } catch {}
}

export function lockSiteAccess(): void {
  try {
    localStorage.removeItem(SITE_GATE_STORAGE_KEY);
    window.dispatchEvent(new Event('tremorlens_security_config_changed'));
  } catch {}
}

export async function loginSiteGate(username: string, password: string): Promise<boolean> {
  const normUser = username.trim().toLowerCase();
  const normPass = password.trim();

  const res = await fetch(`${API_BASE}/auth/site-gate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: normUser, password: normPass }),
  });
  if (res.ok) {
    unlockSiteAccess();
    return true;
  }

  throw new Error('Invalid username or password. Access denied.');
}

export function getAuthToken(): string | null {
  try {
    const session = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!session) return null;
    const parsed = JSON.parse(session);
    return parsed.token || null;
  } catch {
    return null;
  }
}

export function getAuthUser(): { username: string; token: string } | null {
  try {
    const session = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!session) return null;
    return JSON.parse(session);
  } catch {
    return null;
  }
}

export function saveAuthSession(data: { username: string; token: string }) {
  localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(data));
  window.dispatchEvent(new Event('tremorlens_auth_changed'));
  window.dispatchEvent(new Event('tremorlens_security_config_changed'));
}

export function clearAuthSession() {
  localStorage.removeItem(AUTH_STORAGE_KEY);
  window.dispatchEvent(new Event('tremorlens_auth_changed'));
  window.dispatchEvent(new Event('tremorlens_security_config_changed'));
}

function authHeaders(): Record<string, string> {
  const token = getAuthToken();
  if (token) {
    return { 'Authorization': `Bearer ${token}`, 'x-tremorlens-auth': token };
  }
  // When operator protection is disabled, auto-supply the operator token so the backend accepts ingestion actions
  if (!isOperatorProtectionEnabled()) {
    return { 'Authorization': `Bearer ${DEFAULT_OPERATOR_TOKEN}`, 'x-tremorlens-auth': DEFAULT_OPERATOR_TOKEN };
  }
  return {};
}

export async function loginUser(username: string, password: string): Promise<{ username: string; token: string }> {
  const normalizedUser = username.trim().toLowerCase();
  const normalizedPwd = password.trim();

  const res = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: normalizedUser, password: normalizedPwd }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Invalid operator credentials. Access denied.' }));
    throw new Error(err.detail || 'Invalid operator credentials. Access denied.');
  }

  const data = await res.json();
  saveAuthSession({ username: data.username, token: data.token });
  return data;
}

export async function verifyAuth(): Promise<boolean> {
  const token = getAuthToken();
  if (!token) return false;
  return true;
}

export async function startDataCapture(payload: {
  startDate: string;
  endDate: string;
  minMagnitude?: number;
}): Promise<{ status: string; message: string; windows?: [string, string][]; total_windows?: number }> {
  const res = await fetch(`${API_BASE}/ingest/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify({
      start_date: payload.startDate,
      end_date: payload.endDate,
      min_magnitude: payload.minMagnitude ?? 4.5,
    }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Failed to start capture' }));
    throw new Error(err.detail || 'Failed to start capture');
  }
  return res.json();
}

export async function executeCaptureWindow(params: {
  startDate: string;
  endDate: string;
  minMagnitude: number;
  windowIndex: number;
  totalWindows: number;
}): Promise<{
  status: string;
  window: string;
  window_index: number;
  total_windows: number;
  progress_pct: number;
  records_fetched_usgs: number;
  records_fetched_emsc: number;
  records_loaded_clean: number;
  records_matched: number;
  records_rejected: number;
  logs: Array<{ timestamp: string; level: string; tag: string; message: string }>;
  events?: Earthquake[];
}> {
  const res = await fetch(`${API_BASE}/ingest/window`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify({
      start_date: params.startDate,
      end_date: params.endDate,
      min_magnitude: params.minMagnitude,
      window_index: params.windowIndex,
      total_windows: params.totalWindows,
    }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Failed to process window' }));
    throw new Error(err.detail || 'Failed to process window');
  }
  return res.json();
}

export async function stopDataCapture(): Promise<{ status: string; message: string }> {
  const res = await fetch(`${API_BASE}/ingest/stop`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
  });
  if (!res.ok) throw new Error('Failed to stop capture');
  return res.json();
}

export async function resetDataset(): Promise<{ status: string; message: string; records_purged?: number }> {
  const res = await fetch(`${API_BASE}/ingest/reset`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Failed to reset dataset' }));
    throw new Error(err.detail || 'Failed to reset dataset');
  }
  return res.json();
}

export async function fetchDataCaptureStatus(): Promise<IngestCaptureStatus> {
  const res = await fetch(`${API_BASE}/ingest/status`);
  if (!res.ok) throw new Error('Failed to fetch capture status');
  return res.json();
}
