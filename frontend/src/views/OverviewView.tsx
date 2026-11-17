import React, { useEffect, useState, useRef } from 'react';
import {
  Activity,
  Globe2,
  Play,
  Square,
  RefreshCw,
  Calendar,
  Database,
  ArrowUpRight,
  ShieldCheck,
  Cpu,
  Layers,
  Terminal,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Lock,
  Shield,
} from 'lucide-react';
import { GlobalKPIs, Earthquake, IngestCaptureStatus } from '../types';
import {
  fetchKPIs,
  fetchEvents,
  startDataCapture,
  stopDataCapture,
  fetchDataCaptureStatus,
  getAuthUser,
  clearAuthSession,
} from '../services/api';
import { OperatorAuthModal } from '../components/common/OperatorAuthModal';
import { KpiCard } from '../components/common/KpiCard';
import { EarthquakeMap } from '../components/map/EarthquakeMap';
import { EventDetailDrawer } from '../components/map/EventDetailDrawer';
import { Badge } from '../components/common/Badge';

export const OverviewView: React.FC = () => {
  const [kpis, setKpis] = useState<GlobalKPIs | null>(null);
  const [recentEvents, setRecentEvents] = useState<Earthquake[]>([]);
  const [selectedEvent, setSelectedEvent] = useState<Earthquake | null>(null);
  const [loading, setLoading] = useState(true);

  // Live Data Ingestion State
  const [captureStartDate, setCaptureStartDate] = useState('2024-01-01');
  const [captureEndDate, setCaptureEndDate] = useState('2024-02-01');
  const [captureMinMag, setCaptureMinMag] = useState<number>(4.5);
  const [captureStatus, setCaptureStatus] = useState<IngestCaptureStatus | null>(null);
  const [isCapturing, setIsCapturing] = useState<boolean>(false);
  const [captureActionLoading, setCaptureActionLoading] = useState<boolean>(false);
  const [captureError, setCaptureError] = useState<string | null>(null);
  const [showLogs, setShowLogs] = useState<boolean>(true);

  // Operator Security Auth State (ronaldo:messi9899)
  const [currentUser, setCurrentUser] = useState<string | null>(() => getAuthUser()?.username ?? null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState<'start' | 'stop' | null>(null);

  useEffect(() => {
    const handleAuthChanged = () => {
      setCurrentUser(getAuthUser()?.username ?? null);
    };
    window.addEventListener('tremorlens_auth_changed', handleAuthChanged);
    return () => window.removeEventListener('tremorlens_auth_changed', handleAuthChanged);
  }, []);

  // Dedicated ref to scroll ONLY the internal terminal box, NEVER the webpage!
  const terminalBoxRef = useRef<HTMLDivElement | null>(null);

  // Load KPI & Event Data
  const loadOverviewData = async () => {
    try {
      const [kpiData, eventsData] = await Promise.all([
        fetchKPIs(),
        fetchEvents({ pageSize: 120, minMag: 4.5 }),
      ]);
      setKpis(kpiData);
      setRecentEvents(eventsData.items);
    } catch (err) {
      console.error('Failed to load overview data', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverviewData();
  }, []);

  // Poll Ingestion Status
  useEffect(() => {
    let interval: any = null;
    let isMounted = true;

    const checkStatus = async () => {
      try {
        const status = await fetchDataCaptureStatus();
        if (!isMounted) return;

        setCaptureStatus(status);
        setIsCapturing(status.is_running);

        // Real-Time Live KPI Counter Updates: Numbers increase dynamically as data is captured!
        if (status.live_kpis && Object.keys(status.live_kpis).length > 0) {
          setKpis((prev) => ({
            ...prev,
            ...status.live_kpis,
          } as GlobalKPIs));
        }

        // Real-Time Live Map & Table Feed: New events appear on the globe live without reloading!
        if (status.latest_batch && status.latest_batch.length > 0) {
          setRecentEvents((prev) => {
            const existingIds = new Set(prev.map((e) => e.id));
            const newOnes = (status.latest_batch || []).filter((e) => !existingIds.has(e.id));
            if (newOnes.length === 0) return prev;
            return [...newOnes, ...prev].slice(0, 1000);
          });
        }

        // Auto-scroll ONLY internal terminal box, never hijacks page scroll!
        if (terminalBoxRef.current) {
          terminalBoxRef.current.scrollTop = terminalBoxRef.current.scrollHeight;
        }

        // If capture just completed or stopped, sync full database metrics
        if (!status.is_running && isCapturing) {
          await loadOverviewData();
        }
      } catch (err) {
        // Silent catch for polling
      }
    };

    checkStatus();
    interval = setInterval(checkStatus, isCapturing ? 800 : 3500);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [isCapturing]);

  // Handle Start Capture
  const handleStartCapture = async () => {
    setCaptureError(null);
    setCaptureActionLoading(true);
    try {
      await startDataCapture({
        startDate: captureStartDate,
        endDate: captureEndDate,
        minMagnitude: captureMinMag,
      });
      setIsCapturing(true);
      const status = await fetchDataCaptureStatus();
      setCaptureStatus(status);
    } catch (err: any) {
      console.error('Failed to start capture:', err);
      setCaptureError(err.message || 'Failed to start data capture. Please check backend connection.');
    } finally {
      setCaptureActionLoading(false);
    }
  };

  // Handle Stop Capture (Preserves all captured data immediately!)
  const handleStopCapture = async () => {
    setCaptureActionLoading(true);
    setIsCapturing(false); // Instant responsive UI switch
    try {
      await stopDataCapture();
      await loadOverviewData(); // Instantly displays all preserved data in Neon PostgreSQL!
    } catch (err: any) {
      console.error('Failed to stop capture:', err);
      setCaptureError(err.message || 'Failed to stop capture.');
    } finally {
      setCaptureActionLoading(false);
    }
  };

  // Trigger Start Capture with Operator Gate (Password Protected)
  const triggerStart = () => {
    if (!currentUser) {
      setPendingAction('start');
      setIsAuthModalOpen(true);
      return;
    }
    handleStartCapture();
  };

  // Trigger Stop Capture with Operator Gate
  const triggerStop = () => {
    if (!currentUser) {
      setPendingAction('stop');
      setIsAuthModalOpen(true);
      return;
    }
    handleStopCapture();
  };

  const handleAuthSuccess = async (user: string) => {
    setCurrentUser(user);
    setIsAuthModalOpen(false);
    if (pendingAction === 'start') {
      setPendingAction(null);
      await handleStartCapture();
    } else if (pendingAction === 'stop') {
      setPendingAction(null);
      await handleStopCapture();
    }
  };

  const setEndDateToToday = () => {
    const today = new Date().toISOString().slice(0, 10);
    setCaptureEndDate(today);
  };

  return (
    <div className="space-y-6">
      {/* Editorial Header / Brand Banner */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-3 border-b border-white/10">
        <div>
          <div className="flex items-center space-x-2 text-xs font-mono text-amber-400 mb-1">
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
            <span className="font-semibold tracking-wider">TREMORLENS GEODETIC INTELLIGENCE</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white font-sans">
            Global Seismicity & Autonomous Pipeline Hub
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 max-w-2xl mt-0.5">
            Real-time cross-reconciliation of USGS FDSN & EMSC SeismicPortal catalogs stored in Neon PostgreSQL.
          </p>
        </div>

        {/* Global Catalog Telemetry Badge & Quick Map Scroll */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              const el = document.getElementById('live-map-section');
              if (el) el.scrollIntoView({ behavior: 'smooth' });
            }}
            className="glass-panel px-3.5 py-2 rounded-lg flex items-center space-x-2 text-xs font-mono text-amber-300 hover:text-white hover:border-amber-400/40 transition-all cursor-pointer"
          >
            <Globe2 className="w-3.5 h-3.5 text-amber-400" />
            <span>Jump to Live Map ↓</span>
          </button>

          <div className="glass-panel px-3.5 py-2 rounded-lg hidden sm:flex items-center space-x-3 text-xs font-mono">
            <div>
              <span className="text-[10px] uppercase text-slate-400 block">Catalog Baseline</span>
              <span className="text-white font-bold">2000 – 2026</span>
            </div>
            <div className="h-6 w-[1px] bg-white/10" />
            <div>
              <span className="text-[10px] uppercase text-slate-400 block">Min Magnitude</span>
              <span className="text-amber-400 font-bold">M ≥ 4.5</span>
            </div>
          </div>
        </div>
      </div>

      {/* EXECUTIVE DATA INGESTION & CAPTURE CONSOLE (START / STOP) */}
      <div className="glass-panel rounded-xl p-4 sm:p-5 border border-white/10 relative overflow-hidden bg-gradient-to-b from-[#101726]/90 to-[#0A0E17]/95 shadow-2xl">
        <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-amber-500/0 via-amber-400/60 to-sky-400/0" />

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-4">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-tr from-amber-600 to-amber-400 flex items-center justify-center text-slate-950 font-black shadow-md shadow-amber-500/20">
              <Database className="w-4 h-4 stroke-[2.5]" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h2 className="text-sm sm:text-base font-bold text-white tracking-wide">
                  Autonomous Ingestion & ETL Capture Console
                </h2>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold tracking-wider uppercase ${
                    isCapturing
                      ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40 animate-pulse'
                      : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  }`}
                >
                  {isCapturing ? 'CAPTURING LIVE' : 'READY / IDLE'}
                </span>
                {currentUser ? (
                  <span className="flex items-center space-x-1.5 px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-cyan-950/60 text-cyan-300 border border-cyan-800/60">
                    <Shield className="w-3 h-3 text-cyan-400" />
                    <span>OPERATOR: {currentUser.toUpperCase()}</span>
                    <button
                      type="button"
                      onClick={() => {
                        clearAuthSession();
                        setCurrentUser(null);
                        window.dispatchEvent(new Event('tremorlens_auth_changed'));
                      }}
                      className="ml-1 text-slate-400 hover:text-rose-300 underline text-[9px] cursor-pointer"
                      title="Lock controls"
                    >
                      (Lock)
                    </button>
                  </span>
                ) : (
                  <span className="flex items-center space-x-1 px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40">
                    <Lock className="w-3 h-3 text-amber-400" />
                    <span>PASSWORD PROTECTED</span>
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400">
                Capture live seismicity from USGS & EMSC APIs for custom windows. Stopping gracefully commits all captured events.
              </p>
            </div>
          </div>

          {/* Quick Refresh Button */}
          <button
            onClick={loadOverviewData}
            className="self-start lg:self-auto p-2 rounded-lg bg-tremor-surface border border-white/10 text-slate-400 hover:text-white transition-colors flex items-center space-x-1.5 text-xs font-mono"
            title="Refresh metrics from Neon DB"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Sync DB</span>
          </button>
        </div>

        {/* Preset Date Range Buttons */}
        <div className="flex flex-wrap items-center gap-2 mb-3 text-[11px] font-mono">
          <span className="text-slate-400">Time Range Presets:</span>
          <button
            type="button"
            disabled={isCapturing}
            onClick={() => {
              setCaptureStartDate('2024-01-01');
              setCaptureEndDate('2024-02-01');
            }}
            className="px-2 py-1 rounded bg-tremor-surface hover:bg-slate-800 text-slate-300 border border-white/10 transition-colors disabled:opacity-40"
          >
            1 Month Sample
          </button>
          <button
            type="button"
            disabled={isCapturing}
            onClick={() => {
              const d = new Date();
              d.setFullYear(d.getFullYear() - 1);
              setCaptureStartDate(d.toISOString().slice(0, 10));
              setCaptureEndDate(new Date().toISOString().slice(0, 10));
            }}
            className="px-2 py-1 rounded bg-tremor-surface hover:bg-slate-800 text-slate-300 border border-white/10 transition-colors disabled:opacity-40"
          >
            Past 1 Year
          </button>
          <button
            type="button"
            disabled={isCapturing}
            onClick={() => {
              const d = new Date();
              d.setFullYear(d.getFullYear() - 5);
              setCaptureStartDate(d.toISOString().slice(0, 10));
              setCaptureEndDate(new Date().toISOString().slice(0, 10));
            }}
            className="px-2 py-1 rounded bg-tremor-surface hover:bg-slate-800 text-slate-300 border border-white/10 transition-colors disabled:opacity-40"
          >
            Past 5 Years
          </button>
          <button
            type="button"
            disabled={isCapturing}
            onClick={() => {
              setCaptureStartDate('1996-01-01');
              setCaptureEndDate(new Date().toISOString().slice(0, 10));
            }}
            className="px-2.5 py-1 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 font-bold transition-colors disabled:opacity-40"
          >
            ⚡ 30 Years (1996 – Present)
          </button>
        </div>

        {/* Input Parameters Bar & Big Action Buttons */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end pt-1 pb-4 border-b border-white/10">
          {/* Start Date */}
          <div className="md:col-span-3 space-y-1">
            <label className="text-[11px] font-mono text-slate-400 flex items-center space-x-1.5">
              <Calendar className="w-3 h-3 text-sky-400" />
              <span>Capture From (Date)</span>
            </label>
            <input
              type="date"
              disabled={isCapturing}
              value={captureStartDate}
              onChange={(e) => setCaptureStartDate(e.target.value)}
              className="w-full bg-tremor-darkest/80 border border-white/10 rounded-lg px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-amber-400 transition-colors disabled:opacity-50"
            />
          </div>

          {/* End Date */}
          <div className="md:col-span-3 space-y-1">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-mono text-slate-400 flex items-center space-x-1.5">
                <Calendar className="w-3 h-3 text-sky-400" />
                <span>Capture To (Date)</span>
              </label>
              <button
                type="button"
                onClick={setEndDateToToday}
                disabled={isCapturing}
                className="text-[10px] font-mono text-amber-400 hover:underline"
              >
                Set Today
              </button>
            </div>
            <input
              type="date"
              disabled={isCapturing}
              value={captureEndDate}
              onChange={(e) => setCaptureEndDate(e.target.value)}
              className="w-full bg-tremor-darkest/80 border border-white/10 rounded-lg px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-amber-400 transition-colors disabled:opacity-50"
            />
          </div>

          {/* Min Magnitude */}
          <div className="md:col-span-2 space-y-1">
            <label className="text-[11px] font-mono text-slate-400">Min Mag</label>
            <select
              disabled={isCapturing}
              value={captureMinMag}
              onChange={(e) => setCaptureMinMag(Number(e.target.value))}
              className="w-full bg-tremor-darkest/80 border border-white/10 rounded-lg px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-amber-400 transition-colors disabled:opacity-50"
            >
              <option value={4.5}>M ≥ 4.5</option>
              <option value={5.0}>M ≥ 5.0</option>
              <option value={6.0}>M ≥ 6.0</option>
            </select>
          </div>

          {/* ACTION BUTTON: START or STOP (OPERATOR GATED) */}
          <div className="md:col-span-4 flex items-center gap-2">
            {!isCapturing ? (
              !currentUser ? (
                <button
                  type="button"
                  disabled={captureActionLoading}
                  onClick={triggerStart}
                  className="w-full py-2.5 px-4 rounded-lg bg-gradient-to-r from-emerald-500 via-teal-400 to-amber-400 text-slate-950 font-bold font-mono text-xs uppercase tracking-wider hover:brightness-110 active:scale-[0.98] transition-all shadow-lg shadow-emerald-500/20 flex items-center justify-center space-x-2 disabled:opacity-50 cursor-pointer"
                  title="Operator password required (ronaldo:messi9899)"
                >
                  <Lock className="w-4 h-4 text-slate-950 stroke-[2.5]" />
                  <span>START CAPTURE (PASSWORD REQUIRED)</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={captureActionLoading}
                  onClick={triggerStart}
                  className="w-full py-2.5 px-4 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-400 text-slate-950 font-bold font-mono text-xs uppercase tracking-wider hover:brightness-110 active:scale-[0.98] transition-all shadow-lg shadow-emerald-500/20 flex items-center justify-center space-x-2 disabled:opacity-50 cursor-pointer"
                >
                  {captureActionLoading ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <Play className="w-4 h-4 fill-current" />
                  )}
                  <span>{captureActionLoading ? 'STARTING CAPTURE...' : 'START CAPTURE'}</span>
                </button>
              )
            ) : (
              <button
                type="button"
                disabled={captureActionLoading}
                onClick={triggerStop}
                className="w-full py-2.5 px-4 rounded-lg bg-gradient-to-r from-rose-600 to-red-500 text-white font-bold font-mono text-xs uppercase tracking-wider hover:brightness-110 active:scale-[0.98] transition-all shadow-lg shadow-rose-600/30 flex items-center justify-center space-x-2 animate-pulse cursor-pointer disabled:opacity-50"
              >
                {captureActionLoading ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Square className="w-4 h-4 fill-current" />
                )}
                <span>{captureActionLoading ? 'STOPPING...' : 'STOP CAPTURE (SAVE DATA)'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Capture Error Banner if any */}
        {captureError && (
          <div className="my-3 p-3 rounded-lg bg-rose-500/10 border border-rose-500/40 text-rose-300 text-xs font-mono flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <span className="font-bold">CAPTURE NOTICE:</span>
              <span>{captureError}</span>
            </div>
            <button
              onClick={() => setCaptureError(null)}
              className="text-slate-400 hover:text-white px-2 py-0.5 rounded bg-white/5 text-xs"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Live Process Telemetry & Visual Pipeline HUD */}
        {(isCapturing || (captureStatus && captureStatus.logs.length > 0)) && (
          <div className="pt-4 space-y-3">
            {/* Visual 5-Stage Animated Pipeline Flow */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center text-xs font-mono">
              {[
                { stage: '1. EXTRACT', desc: 'USGS + EMSC FDSN', active: captureStatus?.current_phase.includes('Extract') },
                { stage: '2. VALIDATE', desc: 'Pydantic V2 Guard', active: captureStatus?.current_phase.includes('Validat') },
                { stage: '3. CLEAN', desc: 'UTC & Depth Fix', active: captureStatus?.current_phase.includes('Standardiz') },
                { stage: '4. RECONCILE', desc: 'Space-Time Match', active: captureStatus?.current_phase.includes('reconciliation') },
                { stage: '5. LOAD NEON', desc: 'PostgreSQL Upsert', active: captureStatus?.current_phase.includes('PostgreSQL') },
              ].map((step, idx) => (
                <div
                  key={idx}
                  className={`p-2 rounded-lg border transition-all ${
                    step.active
                      ? 'bg-amber-500/20 border-amber-400/60 text-amber-300 shadow-md shadow-amber-500/10'
                      : 'bg-tremor-darkest/50 border-white/5 text-slate-500'
                  }`}
                >
                  <div className="text-[10px] font-bold">{step.stage}</div>
                  <div className="text-[9px] opacity-80 truncate">{step.desc}</div>
                </div>
              ))}
            </div>

            {/* Live Progress Bar & Metric Counters */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-mono text-slate-300">
                <span className="flex items-center space-x-2">
                  <Activity className="w-3.5 h-3.5 text-amber-400" />
                  <span>Phase: <strong className="text-white">{captureStatus?.current_phase || 'Idle'}</strong></span>
                  {captureStatus?.current_window && (
                    <span className="text-slate-500 text-[11px]">({captureStatus.current_window})</span>
                  )}
                </span>
                <span className="font-bold text-amber-400">{captureStatus?.progress_pct.toFixed(0)}%</span>
              </div>
              <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-amber-500 via-sky-400 to-emerald-400 transition-all duration-300"
                  style={{ width: `${Math.min(captureStatus?.progress_pct || 0, 100)}%` }}
                />
              </div>
            </div>

            {/* Live Status Counters */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 font-mono text-xs">
              <div className="bg-tremor-darkest/60 rounded-lg p-2 border border-white/5">
                <span className="text-[10px] text-slate-500 block uppercase">USGS Fetched</span>
                <span className="text-sky-400 font-bold text-sm">{captureStatus?.records_fetched_usgs || 0}</span>
              </div>
              <div className="bg-tremor-darkest/60 rounded-lg p-2 border border-white/5">
                <span className="text-[10px] text-slate-500 block uppercase">EMSC Fetched</span>
                <span className="text-amber-400 font-bold text-sm">{captureStatus?.records_fetched_emsc || 0}</span>
              </div>
              <div className="bg-tremor-darkest/60 rounded-lg p-2 border border-white/5">
                <span className="text-[10px] text-slate-500 block uppercase">Cross-Matched</span>
                <span className="text-emerald-400 font-bold text-sm">{captureStatus?.records_matched || 0}</span>
              </div>
              <div className="bg-tremor-darkest/60 rounded-lg p-2 border border-white/5">
                <span className="text-[10px] text-slate-500 block uppercase">Saved In Neon</span>
                <span className="text-white font-bold text-sm">{captureStatus?.records_loaded_clean || 0}</span>
              </div>
            </div>

            {/* Live Streaming Terminal Log Window */}
            <div className="rounded-lg bg-black/80 border border-white/10 p-2.5 font-mono text-xs space-y-1">
              <div className="flex items-center justify-between text-[11px] text-slate-400 pb-1 border-b border-white/10">
                <span className="flex items-center space-x-1.5">
                  <Terminal className="w-3.5 h-3.5 text-amber-400" />
                  <span>Real-Time ETL Process Stream</span>
                </span>
                <button
                  type="button"
                  onClick={() => setShowLogs(!showLogs)}
                  className="text-[10px] text-sky-400 hover:underline"
                >
                  {showLogs ? 'Collapse Logs' : 'Expand Logs'}
                </button>
              </div>

              {showLogs && (
                <div ref={terminalBoxRef} className="max-h-36 overflow-y-auto space-y-1 text-[11px] pr-1">
                  {captureStatus?.logs.map((log, i) => (
                    <div key={i} className="flex items-start space-x-2 leading-relaxed">
                      <span className="text-slate-600 shrink-0">{log.timestamp}</span>
                      <span
                        className={`px-1 py-0.2 rounded text-[9px] font-bold shrink-0 ${
                          log.level === 'SUCCESS' ? 'text-emerald-400 bg-emerald-500/10' :
                          log.level === 'WARN' ? 'text-amber-400 bg-amber-500/10' :
                          log.level === 'ERROR' ? 'text-rose-400 bg-rose-500/10' :
                          'text-sky-400 bg-sky-500/10'
                        }`}
                      >
                        [{log.phase}]
                      </span>
                      <span className="text-slate-300 break-words">{log.message}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Primary KPI Grid (8 Authenticated Database Metrics) */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
        <KpiCard
          title="Total Recorded"
          value={kpis?.total_earthquakes ?? '—'}
          subtitle="Reconciled & Stored"
          badge="M ≥ 4.5"
          badgeVariant="cyan"
          icon={Globe2}
          loading={loading}
        />
        <KpiCard
          title="USGS–EMSC Match"
          value={kpis ? `${kpis.match_rate_pct.toFixed(1)}%` : '—'}
          subtitle={`${kpis?.both_count ?? 0} cross-validated`}
          badge="1-to-1 Match"
          badgeVariant="emerald"
          icon={ShieldCheck}
          loading={loading}
        />
        <KpiCard
          title="Mean Hypocenter Depth"
          value={kpis ? `${kpis.avg_depth_km.toFixed(1)} km` : '—'}
          subtitle="Crustal & Mantle Slab"
          badge="Depth"
          badgeVariant="amber"
          icon={Layers}
          loading={loading}
        />
        <KpiCard
          title="Mean Magnitude"
          value={kpis ? `M ${kpis.avg_magnitude.toFixed(2)}` : '—'}
          subtitle="G-R catalog baseline"
          badge="G-R Mean"
          badgeVariant="cyan"
          icon={Activity}
          loading={loading}
        />
        <KpiCard
          title="M 5.0+ Strong Quakes"
          value={kpis?.m5_0_plus ?? '—'}
          subtitle="Moderate-to-great"
          badge="Energy ≥ M5"
          badgeVariant="cyan"
          loading={loading}
        />
        <KpiCard
          title="M 6.0+ Violent Quakes"
          value={kpis?.m6_0_plus ?? '—'}
          subtitle="Destructive energy"
          badge="Severe"
          badgeVariant="amber"
          loading={loading}
        />
        <KpiCard
          title="M 7.0+ Megathrust"
          value={kpis?.m7_0_plus ?? '—'}
          subtitle="Tsunamigenic potential"
          badge="Major"
          badgeVariant="red"
          loading={loading}
        />
        <KpiCard
          title="Strongest Event"
          value={kpis?.max_magnitude ? `M ${kpis.max_magnitude.toFixed(1)}` : '—'}
          subtitle={kpis?.max_event_region ?? 'East Asia'}
          badge="Peak Energy"
          badgeVariant="red"
          loading={loading}
        />
      </div>

      {/* WORLD MAP: High-Definition Leaflet Map with Borders & Ocean Labels */}
      <div className="space-y-2">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-white flex items-center space-x-2">
              <Globe2 className="w-5 h-5 text-sky-400" />
              <span>Interactive Global Seismotectonic Surveillance</span>
            </h2>
            <p className="text-xs text-slate-400">
              High-definition world map with country borders, oceanic trenches, and Ring of Fire fault overlays.
            </p>
          </div>
        </div>

        <EarthquakeMap
          events={recentEvents}
          onSelectEvent={(e) => setSelectedEvent(e)}
          selectedEvent={selectedEvent}
          center={[20, 15]}
          zoom={2}
          interactivePlayback={true}
        />
      </div>

      {/* Bottom Section: Recent Events & Tectonic Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recent Events Table */}
        <div className="lg:col-span-8 glass-panel rounded-xl p-4 sm:p-5 border border-white/10 space-y-4">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <div>
              <h3 className="text-sm sm:text-base font-bold text-white">
                Live Reconciled Earthquake Telemetry Feed
              </h3>
              <p className="text-xs text-slate-400">
                Most recent significant seismic events stored in Neon PostgreSQL
              </p>
            </div>
            <span className="text-xs font-mono text-emerald-400">
              Showing {recentEvents.slice(0, 8).length} events
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead>
                <tr className="text-slate-400 border-b border-white/10 uppercase text-[10px] tracking-wider">
                  <th className="pb-2.5">Magnitude</th>
                  <th className="pb-2.5">Region / Location</th>
                  <th className="pb-2.5">Depth</th>
                  <th className="pb-2.5">Time (UTC)</th>
                  <th className="pb-2.5">Source</th>
                  <th className="pb-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {recentEvents.slice(0, 8).map((ev) => (
                  <tr
                    key={ev.id}
                    className="hover:bg-tremor-surface/50 cursor-pointer transition-colors group"
                    onClick={() => setSelectedEvent(ev)}
                  >
                    <td className="py-2.5 font-bold">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold ${
                          ev.magnitude >= 7.0
                            ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                            : ev.magnitude >= 6.0
                            ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                            : 'bg-sky-500/20 text-sky-300 border border-sky-500/30'
                        }`}
                      >
                        M {ev.magnitude.toFixed(1)}
                      </span>
                    </td>
                    <td className="py-2.5 text-slate-200 font-sans font-medium max-w-[200px] truncate">
                      {ev.region || 'Unspecified Epicenter'}
                    </td>
                    <td className="py-2.5 text-slate-300">
                      {ev.depth.toFixed(1)} km
                      {ev.is_default_depth && (
                        <span className="text-amber-400 ml-1" title="Nominal 10 km default depth">*</span>
                      )}
                    </td>
                    <td className="py-2.5 text-slate-400">
                      {ev.time ? ev.time.replace('T', ' ').slice(0, 16) : 'N/A'}
                    </td>
                    <td className="py-2.5">
                      <Badge
                        variant={
                          ev.source_label === 'both' ? 'emerald' :
                          ev.source_label === 'usgs_only' ? 'cyan' : 'amber'
                        }
                      >
                        {ev.source_label.toUpperCase()}
                      </Badge>
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedEvent(ev);
                        }}
                        className="text-sky-400 hover:text-white transition-colors"
                      >
                        <ArrowUpRight className="w-4 h-4 inline" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Global Distribution & Seismic Intelligence Note */}
        <div className="lg:col-span-4 glass-panel rounded-xl p-4 sm:p-5 border border-white/10 space-y-4">
          <div className="border-b border-white/10 pb-3">
            <h3 className="text-sm sm:text-base font-bold text-white">
              Tectonic Realm Proportions
            </h3>
            <p className="text-xs text-slate-400">
              Spatial density across global orogenic belts
            </p>
          </div>

          <div className="space-y-3 font-mono text-xs">
            {[
              { name: 'Pacific Ring of Fire', share: '62.4%', color: 'bg-amber-400' },
              { name: 'Central Asia & Hindu Kush', share: '15.2%', color: 'bg-rose-400' },
              { name: 'South America (Nazca Trench)', share: '12.8%', color: 'bg-sky-400' },
              { name: 'Europe & Mediterranean', share: '6.4%', color: 'bg-purple-400' },
              { name: 'Other Oceanic Ridges', share: '3.2%', color: 'bg-emerald-400' },
            ].map((reg, idx) => (
              <div key={idx} className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-300 font-sans">{reg.name}</span>
                  <span className="text-slate-400">{reg.share}</span>
                </div>
                <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                  <div className={`h-full ${reg.color}`} style={{ width: reg.share }} />
                </div>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-white/10 text-xs text-slate-400 space-y-1.5">
            <p className="font-sans font-semibold text-slate-300 text-[11px]">Seismotectonic Intelligence:</p>
            <p className="text-[11px] leading-relaxed text-slate-400">
              Over 60% of global M &ge; 4.5 earthquake hypocenters occur along the subducting trenches of the Pacific Ring of Fire, while the Hindu Kush zone in Central Asia accounts for the highest density of deep continental mantle earthquakes (&gt;150 km).
            </p>
          </div>
        </div>
      </div>

      {/* Slide-out Event Detail Drawer */}
      <EventDetailDrawer
        event={selectedEvent}
        onClose={() => setSelectedEvent(null)}
      />

      {/* Operator Security Authentication Gate (ronaldo:messi9899) */}
      <OperatorAuthModal
        isOpen={isAuthModalOpen}
        onClose={() => {
          setIsAuthModalOpen(false);
          setPendingAction(null);
        }}
        onSuccess={handleAuthSuccess}
        actionTitle={pendingAction === 'stop' ? 'Halt Data Capture' : 'Start Autonomous Data Ingestion'}
      />
    </div>
  );
};
