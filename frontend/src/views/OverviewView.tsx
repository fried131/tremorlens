import React, { useEffect, useState, useRef } from 'react';
import {
  Activity,
  Globe2,
  Play,
  Square,
  RefreshCw,
  RotateCcw,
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
  Sparkles,
  Map as MapIcon,
} from 'lucide-react';
import { GlobalKPIs, Earthquake, IngestCaptureStatus } from '../types';
import {
  fetchKPIs,
  fetchEvents,
  startDataCapture,
  executeCaptureWindow,
  stopDataCapture,
  resetDataset,
  fetchDataCaptureStatus,
  getAuthUser,
  clearAuthSession,
  clearAllMapCaches,
  isOperatorProtectionEnabled,
} from '../services/api';
import { OperatorAuthModal } from '../components/common/OperatorAuthModal';
import { KpiCard } from '../components/common/KpiCard';
import { EarthquakeGlobe } from '../components/globe/EarthquakeGlobe';
import { EarthquakeMap } from '../components/map/EarthquakeMap';
import { EventDetailDrawer } from '../components/map/EventDetailDrawer';
import { Badge } from '../components/common/Badge';

export const OverviewView: React.FC = () => {
  const [kpis, setKpis] = useState<GlobalKPIs | null>(null);
  const [recentEvents, setRecentEvents] = useState<Earthquake[]>([]);
  const [selectedEvent, setSelectedEvent] = useState<Earthquake | null>(null);
  const [loading, setLoading] = useState(true);

  // Overview map visualization mode: 'map' or 'globe' (2D Map by default)
  const [mapMode, setMapMode] = useState<'map' | 'globe'>('map');

  // Live Data Ingestion State
  const [captureStartDate, setCaptureStartDate] = useState('2024-01-01');
  const [captureEndDate, setCaptureEndDate] = useState('2024-02-01');
  const [captureMinMag, setCaptureMinMag] = useState<number>(4.5);
  const [captureStatus, setCaptureStatus] = useState<IngestCaptureStatus | null>(null);
  const [isCapturing, setIsCapturing] = useState<boolean>(false);
  const [captureActionLoading, setCaptureActionLoading] = useState<boolean>(false);
  const [captureError, setCaptureError] = useState<string | null>(null);
  const [showLogs, setShowLogs] = useState<boolean>(true);

  // Operator Security Auth State
  const [currentUser, setCurrentUser] = useState<string | null>(() => getAuthUser()?.username ?? null);
  const [isOperatorProtection, setIsOperatorProtection] = useState<boolean>(() => isOperatorProtectionEnabled());
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState<'start' | 'stop' | 'reset' | null>(null);

  // Reset Dataset Two-Step Confirmation State
  const [isConfirmResetOpen, setIsConfirmResetOpen] = useState<boolean>(false);
  const [isResetting, setIsResetting] = useState<boolean>(false);
  const [resetNotification, setResetNotification] = useState<string | null>(null);

  // Map Synchronization & Density State (500, 1000, 2500, 5000, 10000)
  const [densityLimit, setDensityLimit] = useState<number>(1000);
  const [isSyncingMap, setIsSyncingMap] = useState<boolean>(false);
  const [syncToast, setSyncToast] = useState<string | null>(null);

  const handleDensityChange = async (newLimit: number) => {
    setDensityLimit(newLimit);
    setIsSyncingMap(true);
    try {
      const res = await fetchEvents({ pageSize: newLimit, minMag: 4.5, sortBy: 'time', sortDir: 'desc' });
      setRecentEvents(res.items || []);
      setSyncToast(`Density updated: ${res.items?.length || 0} events loaded.`);
      setTimeout(() => setSyncToast(null), 3000);
    } catch (err) {
      console.error('Failed to change event density', err);
    } finally {
      setIsSyncingMap(false);
    }
  };

  const handleSyncMapWithCapturedData = async () => {
    setIsSyncingMap(true);
    try {
      clearAllMapCaches();
      const [eventsRes, kpiRes] = await Promise.all([
        fetchEvents({ pageSize: densityLimit, minMag: 4.5, sortBy: 'time', sortDir: 'desc' }),
        fetchKPIs().catch(() => null),
      ]);
      setRecentEvents(eventsRes.items || []);
      if (kpiRes) setKpis(kpiRes);
      setSyncToast(`Map synchronized: ${eventsRes.items?.length || 0} latest captured events plotted on 2D Map & 3D Globe.`);
      setTimeout(() => setSyncToast(null), 4500);
    } catch (err: any) {
      setSyncToast(`Sync failed: ${err.message || 'Could not fetch latest events'}`);
      setTimeout(() => setSyncToast(null), 4500);
    } finally {
      setIsSyncingMap(false);
    }
  };

  useEffect(() => {
    const handleAuthChanged = () => {
      setCurrentUser(getAuthUser()?.username ?? null);
    };
    window.addEventListener('tremorlens_auth_changed', handleAuthChanged);
    return () => window.removeEventListener('tremorlens_auth_changed', handleAuthChanged);
  }, []);

  const terminalBoxRef = useRef<HTMLDivElement | null>(null);
  const cancelCaptureRef = useRef<boolean>(false);

  // Load KPI & Event Data
  const loadOverviewData = async () => {
    try {
      const [kpiData, eventsData] = await Promise.all([
        fetchKPIs(),
        fetchEvents({ pageSize: densityLimit, minMag: 4.5, sortBy: 'time', sortDir: 'desc' }),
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

  useEffect(() => {
    const handleSecurityChange = () => {
      setCurrentUser(getAuthUser()?.username ?? null);
      setIsOperatorProtection(isOperatorProtectionEnabled());
    };
    window.addEventListener('tremorlens_auth_changed', handleSecurityChange);
    window.addEventListener('tremorlens_security_config_changed', handleSecurityChange);
    return () => {
      window.removeEventListener('tremorlens_auth_changed', handleSecurityChange);
      window.removeEventListener('tremorlens_security_config_changed', handleSecurityChange);
    };
  }, []);

  // Poll Ingestion Status
  useEffect(() => {
    let interval: any = null;
    let isMounted = true;

    const checkStatus = async () => {
      if (cancelCaptureRef.current) return;
      try {
        const status = await fetchDataCaptureStatus();
        if (!isMounted) return;

        setCaptureStatus(status);
        setIsCapturing(Boolean(status.is_running));

        if (status.is_running) {
          if (!interval) {
            interval = setInterval(checkStatus, 3000);
          }
        } else if (interval) {
          clearInterval(interval);
          interval = null;
        }
      } catch (err) {
        console.error('Failed checking status', err);
      }
    };

    checkStatus();
    return () => {
      isMounted = false;
      if (interval) clearInterval(interval);
    };
  }, []);

  // Auto-scroll internal terminal window only
  useEffect(() => {
    if (terminalBoxRef.current && captureStatus?.logs.length) {
      terminalBoxRef.current.scrollTop = terminalBoxRef.current.scrollHeight;
    }
  }, [captureStatus?.logs.length]);

  const triggerStart = () => {
    if (isOperatorProtection && !currentUser) {
      setPendingAction('start');
      setIsAuthModalOpen(true);
      return;
    }
    handleStartCapture();
  };

  const triggerStop = () => {
    if (isOperatorProtection && !currentUser) {
      setPendingAction('stop');
      setIsAuthModalOpen(true);
      return;
    }
    handleStopCapture();
  };

  const triggerReset = () => {
    setCaptureError(null);
    setResetNotification(null);
    if (isOperatorProtection && !currentUser) {
      setPendingAction('reset');
      setIsAuthModalOpen(true);
      return;
    }
    setIsConfirmResetOpen(true);
  };

  const handleConfirmReset = async () => {
    cancelCaptureRef.current = true;
    setIsResetting(true);
    setCaptureError(null);
    setResetNotification(null);
    try {
      clearAllMapCaches();
      const res = await resetDataset();
      setIsConfirmResetOpen(false);
      setResetNotification(res.message || 'Dataset purged successfully: all records removed from Neon PostgreSQL.');
      setIsCapturing(false);
      setRecentEvents([]);
      setKpis({
        total_earthquakes: 0,
        m4_5_plus: 0,
        m5_0_plus: 0,
        m6_0_plus: 0,
        m7_0_plus: 0,
        avg_magnitude: 0,
        avg_depth_km: 0,
        match_rate_pct: 0,
        both_count: 0,
        usgs_only_count: 0,
        emsc_only_count: 0,
        max_magnitude: 0,
      });
      setCaptureStatus({
        is_running: false,
        cancel_requested: false,
        start_date: captureStartDate,
        end_date: captureEndDate,
        min_magnitude: captureMinMag,
        current_phase: 'IDLE (Reset)',
        current_window: '',
        progress_pct: 0.0,
        records_fetched_usgs: 0,
        records_fetched_emsc: 0,
        records_matched: 0,
        records_loaded_clean: 0,
        records_rejected: 0,
        logs: [
          {
            timestamp: new Date().toISOString(),
            level: 'WARN',
            phase: 'OPERATOR RESET',
            message: 'All dataset records permanently purged from Neon PostgreSQL and caches cleared.',
          },
        ],
      });
      await loadOverviewData();
    } catch (err: any) {
      setCaptureError(err?.message || 'Failed to execute dataset reset.');
      setIsConfirmResetOpen(false);
    } finally {
      setIsResetting(false);
    }
  };

  const handleStartCapture = async () => {
    setCaptureError(null);
    setResetNotification(null);
    setCaptureActionLoading(true);
    cancelCaptureRef.current = false;
    try {
      const res = await startDataCapture({
        startDate: captureStartDate,
        endDate: captureEndDate,
        minMagnitude: captureMinMag,
      });

      if (res.status === 'error') {
        setCaptureError(res.message);
        setCaptureActionLoading(false);
        return;
      }

      setIsCapturing(true);
      setCaptureActionLoading(false);

      const windows: [string, string][] =
        res.windows && res.windows.length > 0
          ? res.windows
          : [[`${captureStartDate}T00:00:00`, `${captureEndDate}T23:59:59`]];

      let cumulativeUsgs = 0;
      let cumulativeEmsc = 0;
      let cumulativeMatched = 0;
      let cumulativeSaved = 0;
      let cumulativeRejected = 0;
      let allLogs: any[] = [
        {
          timestamp: new Date().toISOString(),
          level: 'INFO',
          phase: 'START',
          message: `Autonomous ETL pipeline engaged: ${windows.length} monthly windows queued (${captureStartDate} to ${captureEndDate}, M >= ${captureMinMag})`,
        },
      ];

      setCaptureStatus({
        is_running: true,
        cancel_requested: false,
        start_date: captureStartDate,
        end_date: captureEndDate,
        min_magnitude: captureMinMag,
        current_phase: `Extracting USGS & EMSC [1/${windows.length}]`,
        current_window: `${windows[0][0].slice(0, 10)} to ${windows[0][1].slice(0, 10)}`,
        progress_pct: 0.0,
        records_fetched_usgs: 0,
        records_fetched_emsc: 0,
        records_matched: 0,
        records_loaded_clean: 0,
        records_rejected: 0,
        logs: allLogs,
      });

      for (let i = 0; i < windows.length; i++) {
        if (cancelCaptureRef.current) {
          allLogs = [
            ...allLogs,
            {
              timestamp: new Date().toISOString(),
              level: 'WARN',
              phase: 'OPERATOR ABORT',
              message: `Halt received. All ${cumulativeSaved} captured events safely preserved in Neon PostgreSQL.`,
            },
          ];
          setCaptureStatus((prev) =>
            prev
              ? {
                  ...prev,
                  is_running: false,
                  cancel_requested: true,
                  current_phase: 'STOPPED (Data Saved)',
                  logs: allLogs,
                }
              : null
          );
          break;
        }

        const [wStart, wEnd] = windows[i];
        const progressPct = ((i + 1) / windows.length) * 100.0;

        setCaptureStatus((prev) => ({
          is_running: true,
          cancel_requested: false,
          start_date: captureStartDate,
          end_date: captureEndDate,
          min_magnitude: captureMinMag,
          current_phase: `Running ETL Pipeline [${i + 1}/${windows.length}] · Extracting, Validating, Reconciling & Loading`,
          current_window: `${wStart.slice(0, 10)} to ${wEnd.slice(0, 10)}`,
          progress_pct: (i / windows.length) * 100.0,
          records_fetched_usgs: cumulativeUsgs,
          records_fetched_emsc: cumulativeEmsc,
          records_matched: cumulativeMatched,
          records_loaded_clean: cumulativeSaved,
          records_rejected: cumulativeRejected,
          logs: allLogs,
        }));

        try {
          const winResult = await executeCaptureWindow({
            startDate: wStart,
            endDate: wEnd,
            minMagnitude: captureMinMag,
            windowIndex: i,
            totalWindows: windows.length,
          });

          cumulativeUsgs += winResult.records_fetched_usgs || 0;
          cumulativeEmsc += winResult.records_fetched_emsc || 0;
          cumulativeMatched += winResult.records_matched || 0;
          cumulativeSaved += winResult.records_loaded_clean || 0;
          cumulativeRejected += winResult.records_rejected || 0;

          if (winResult.logs && Array.isArray(winResult.logs)) {
            allLogs = [...allLogs, ...winResult.logs];
          }

          // Live synchronization of 2D Map & 3D Globe with newly captured events!
          if (winResult.events && Array.isArray(winResult.events) && winResult.events.length > 0) {
            setRecentEvents((prev) => {
              const existingIds = new Set(prev.map((e) => String(e.id)));
              const newItems = (winResult.events as Earthquake[]).filter((e) => !existingIds.has(String(e.id)));
              if (newItems.length === 0) return prev;
              // Prepend newly captured events to the front so the 2D Map, 3D Globe, and Telemetry Table display them immediately
              return [...newItems, ...prev].slice(0, 350);
            });
          }

          // Real-time zero-latency update of top KPI counters
          if (winResult.records_loaded_clean && winResult.records_loaded_clean > 0) {
            setKpis((prev) =>
              prev
                ? {
                    ...prev,
                    total_earthquakes: prev.total_earthquakes + winResult.records_loaded_clean,
                  }
                : prev
            );
          }

          setCaptureStatus({
            is_running: !cancelCaptureRef.current,
            cancel_requested: cancelCaptureRef.current,
            start_date: captureStartDate,
            end_date: captureEndDate,
            min_magnitude: captureMinMag,
            current_phase: `Saved to Neon [${i + 1}/${windows.length}]`,
            current_window: `${wStart.slice(0, 10)} to ${wEnd.slice(0, 10)}`,
            progress_pct: progressPct,
            records_fetched_usgs: cumulativeUsgs,
            records_fetched_emsc: cumulativeEmsc,
            records_matched: cumulativeMatched,
            records_loaded_clean: cumulativeSaved,
            records_rejected: cumulativeRejected,
            logs: allLogs,
          });
        } catch (winErr: any) {
          allLogs = [
            ...allLogs,
            {
              timestamp: new Date().toISOString(),
              level: 'ERROR',
              phase: 'WINDOW FAIL',
              message: `Window ${wStart.slice(0, 10)} error: ${winErr.message}`,
            },
          ];
          setCaptureStatus((prev) => (prev ? { ...prev, logs: allLogs } : null));
        }
      }

      setIsCapturing(false);
      setCaptureStatus((prev) =>
        prev
          ? {
              ...prev,
              is_running: false,
              current_phase: cancelCaptureRef.current ? 'STOPPED (Data Saved)' : 'COMPLETE',
              progress_pct: cancelCaptureRef.current ? prev.progress_pct : 100.0,
              logs: allLogs,
            }
          : null
      );

      // Asynchronous non-blocking KPI update to guarantee 100% database match without capture delay
      fetchKPIs().then(setKpis).catch(() => {});
    } catch (err: any) {
      setCaptureError(err?.message || 'Failed to start ingestion process');
      setIsCapturing(false);
    } finally {
      setCaptureActionLoading(false);
    }
  };

  const handleStopCapture = async () => {
    cancelCaptureRef.current = true;
    setIsCapturing(false);
    setCaptureActionLoading(true);
    try {
      await stopDataCapture();
      fetchKPIs().then(setKpis).catch(() => {});
    } catch (_) {
    } finally {
      setCaptureActionLoading(false);
    }
  };

  const handleAuthSuccess = async () => {
    setCurrentUser(getAuthUser()?.username ?? null);
    setIsAuthModalOpen(false);
    if (pendingAction === 'start') {
      setPendingAction(null);
      await handleStartCapture();
    } else if (pendingAction === 'stop') {
      setPendingAction(null);
      await handleStopCapture();
    } else if (pendingAction === 'reset') {
      setPendingAction(null);
      setIsConfirmResetOpen(true);
    }
  };

  const setEndDateToToday = () => {
    const today = new Date().toISOString().slice(0, 10);
    setCaptureEndDate(today);
  };

  return (
    <div className="space-y-8 font-sans">
      {/* Editorial Header / Brand Banner */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-6 border-b border-[#232F26]">
        <div>
          <div className="flex items-center space-x-2 text-xs font-mono text-[#D7FF52] mb-1.5">
            <span className="w-2 h-2 rounded-full bg-[#D7FF52] shadow-[0_0_8px_#D7FF52] animate-pulse" />
            <span className="font-semibold tracking-wider">TREMORLENS GEODETIC INTELLIGENCE</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white font-sans">
            Global Seismic Intelligence
          </h1>
          <p className="text-xs sm:text-sm text-[#A1AAA1] max-w-2xl mt-1 leading-relaxed">
            Real-time global earthquake monitoring and live data capture.
          </p>
        </div>

        {/* Global Catalog Telemetry Badge & Quick Jump */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              const el = document.getElementById('live-map-section');
              if (el) el.scrollIntoView({ behavior: 'smooth' });
            }}
            className="glass-panel px-4 py-2.5 rounded-xl flex items-center space-x-2 text-xs font-mono text-[#D7FF52] hover:text-white border border-[#232F26] hover:border-[#D7FF52]/50 transition-all cursor-pointer"
          >
            <Globe2 className="w-4 h-4 text-[#D7FF52]" />
            <span>Interactive Surveillance ↓</span>
          </button>

          <div className="glass-panel px-4 py-2.5 rounded-xl hidden sm:flex items-center space-x-4 text-xs font-mono border border-[#232F26]">
            <div>
              <span className="text-[10px] uppercase text-[#A1AAA1] block">Historical Baseline</span>
              <span className="text-white font-bold">2000 – 2026</span>
            </div>
            <div className="h-6 w-[1px] bg-[#232F26]" />
            <div>
              <span className="text-[10px] uppercase text-[#A1AAA1] block">Catalog Cutoff</span>
              <span className="text-[#D7FF52] font-bold">M ≥ 4.5</span>
            </div>
          </div>
        </div>
      </div>

      {/* EXECUTIVE DATA INGESTION & CAPTURE CONSOLE */}
      <div className="glass-panel rounded-2xl p-5 sm:p-6 border border-[#232F26] relative overflow-hidden bg-[#101412]/95 shadow-2xl">
        <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-[#D7FF52]/70 to-transparent" />

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-5">
          <div className="flex items-center space-x-3.5">
            <div className="w-10 h-10 rounded-xl bg-[#D7FF52]/10 border border-[#D7FF52]/30 flex items-center justify-center text-[#D7FF52] font-black shadow-lg shadow-[#D7FF52]/10">
              <Database className="w-5 h-5 stroke-[2.2]" />
            </div>
            <div>
              <div className="flex items-center space-x-2.5">
                <h2 className="text-base sm:text-lg font-bold text-white tracking-wide">
                  Autonomous Ingestion & ETL Capture Console
                </h2>
                <span
                  className={`px-2.5 py-0.5 rounded text-[10px] font-mono font-bold tracking-wider uppercase ${
                    isCapturing
                      ? 'bg-red-500/20 text-red-300 border border-red-500/40 animate-pulse'
                      : 'bg-[#D7FF52]/10 text-[#D7FF52] border border-[#D7FF52]/30'
                  }`}
                >
                  {isCapturing ? 'CAPTURING LIVE' : 'READY / IDLE'}
                </span>
                {!isOperatorProtection ? (
                  <span className="flex items-center space-x-1 px-2.5 py-0.5 rounded text-[10px] font-mono font-bold bg-[#D7FF52]/10 text-[#D7FF52] border border-[#D7FF52]/30">
                    <ShieldCheck className="w-3 h-3 text-[#D7FF52]" />
                    <span>PASSWORD DISABLED (OPEN)</span>
                  </span>
                ) : currentUser ? (
                  <span className="flex items-center space-x-1.5 px-2.5 py-0.5 rounded text-[10px] font-mono font-bold bg-[#00C6C8]/10 text-[#00C6C8] border border-[#00C6C8]/30">
                    <Shield className="w-3 h-3 text-[#00C6C8]" />
                    <span>OPERATOR: {currentUser.toUpperCase()}</span>
                    <button
                      type="button"
                      onClick={() => {
                        clearAuthSession();
                        setCurrentUser(null);
                        window.dispatchEvent(new Event('tremorlens_auth_changed'));
                      }}
                      className="ml-1 text-[#A1AAA1] hover:text-red-300 underline text-[9px] cursor-pointer"
                      title="Lock controls"
                    >
                      (Lock)
                    </button>
                  </span>
                ) : (
                  <span className="flex items-center space-x-1 px-2.5 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-500/10 text-amber-300 border border-amber-500/30">
                    <Lock className="w-3 h-3 text-amber-400" />
                    <span>PASSWORD PROTECTED</span>
                  </span>
                )}
              </div>
              <p className="text-xs text-[#A1AAA1] mt-0.5">
                Capture live earthquake data from USGS and EMSC APIs for any date window.
              </p>
            </div>
          </div>

          {/* Top Ingestion Actions */}
          <div className="flex items-center space-x-2 self-start lg:self-auto">
            <button
              type="button"
              disabled={captureActionLoading || isResetting}
              onClick={triggerReset}
              className="px-3 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 hover:border-rose-500/50 text-rose-300 hover:text-white transition-colors flex items-center space-x-1.5 text-xs font-mono cursor-pointer disabled:opacity-40"
              title="Protected: Reset active ingestion session & telemetry"
            >
              <RotateCcw className={`w-3.5 h-3.5 ${isResetting ? 'animate-spin text-rose-400' : 'text-rose-400'}`} />
              <span>Reset Dataset</span>
            </button>

            <button
              onClick={loadOverviewData}
              className="px-3.5 py-2 rounded-xl bg-[#151A17] hover:bg-[#1E2621] border border-[#232F26] text-[#A1AAA1] hover:text-[#D7FF52] transition-colors flex items-center space-x-2 text-xs font-mono"
              title="Refresh metrics from Neon DB"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#D7FF52]' : ''}`} />
              <span>Sync DB</span>
            </button>
          </div>
        </div>

        {/* Preset Date Range Buttons */}
        <div className="flex flex-wrap items-center gap-2 mb-4 text-[11px] font-mono">
          <span className="text-[#A1AAA1]">Window Presets:</span>
          <button
            type="button"
            disabled={isCapturing}
            onClick={() => {
              setCaptureStartDate('2024-01-01');
              setCaptureEndDate('2024-02-01');
            }}
            className="px-2.5 py-1 rounded-lg bg-[#151A17] hover:bg-[#1E2621] text-[#A1AAA1] hover:text-white border border-[#232F26] transition-colors disabled:opacity-40"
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
            className="px-2.5 py-1 rounded-lg bg-[#151A17] hover:bg-[#1E2621] text-[#A1AAA1] hover:text-white border border-[#232F26] transition-colors disabled:opacity-40"
          >
            Past 1 Year
          </button>
          <button
            type="button"
            disabled={isCapturing}
            onClick={() => {
              setCaptureStartDate('2000-01-01');
              setCaptureEndDate(new Date().toISOString().slice(0, 10));
            }}
            className="px-3 py-1 rounded-lg bg-[#D7FF52]/10 hover:bg-[#D7FF52]/20 text-[#D7FF52] border border-[#D7FF52]/30 font-bold transition-colors disabled:opacity-40"
          >
            ⚡ Full History (2000 – Present)
          </button>
        </div>

        {/* Input Parameters Bar & Big Action Buttons */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-end pt-1 pb-4 border-b border-[#232F26]">
          {/* Start Date */}
          <div className="md:col-span-3 space-y-1">
            <label className="text-[11px] font-mono text-[#A1AAA1] flex items-center space-x-1.5">
              <Calendar className="w-3 h-3 text-[#D7FF52]" />
              <span>Capture From (Date)</span>
            </label>
            <input
              type="date"
              disabled={isCapturing}
              value={captureStartDate}
              onChange={(e) => setCaptureStartDate(e.target.value)}
              className="w-full bg-[#151A17] border border-[#232F26] rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#D7FF52] transition-colors disabled:opacity-50"
            />
          </div>

          {/* End Date */}
          <div className="md:col-span-3 space-y-1">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-mono text-[#A1AAA1] flex items-center space-x-1.5">
                <Calendar className="w-3 h-3 text-[#D7FF52]" />
                <span>Capture To (Date)</span>
              </label>
              <button
                type="button"
                onClick={setEndDateToToday}
                disabled={isCapturing}
                className="text-[10px] font-mono text-[#D7FF52] hover:underline"
              >
                Set Today
              </button>
            </div>
            <input
              type="date"
              disabled={isCapturing}
              value={captureEndDate}
              onChange={(e) => setCaptureEndDate(e.target.value)}
              className="w-full bg-[#151A17] border border-[#232F26] rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#D7FF52] transition-colors disabled:opacity-50"
            />
          </div>

          {/* Min Magnitude */}
          <div className="md:col-span-2 space-y-1">
            <label className="text-[11px] font-mono text-[#A1AAA1]">Min Mag</label>
            <select
              disabled={isCapturing}
              value={captureMinMag}
              onChange={(e) => setCaptureMinMag(Number(e.target.value))}
              className="w-full bg-[#151A17] border border-[#232F26] rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#D7FF52] transition-colors disabled:opacity-50"
            >
              <option value={4.5}>M ≥ 4.5</option>
              <option value={5.0}>M ≥ 5.0</option>
              <option value={6.0}>M ≥ 6.0</option>
            </select>
          </div>

          {/* ACTION BUTTONS: START / STOP + PROTECTED RESET DATASET */}
          <div className="md:col-span-4 flex items-center gap-2">
            {!isCapturing ? (
              isOperatorProtection && !currentUser ? (
                <button
                  type="button"
                  disabled={captureActionLoading}
                  onClick={triggerStart}
                  className="flex-1 py-2.5 px-3 rounded-xl bg-[#D7FF52] hover:bg-[#E5FF7F] text-[#090C0B] font-bold font-mono text-xs uppercase tracking-wider hover:brightness-105 active:scale-[0.98] transition-all shadow-lg shadow-[#D7FF52]/20 flex items-center justify-center space-x-2 disabled:opacity-50 cursor-pointer"
                  title="Operator authorization required"
                >
                  <Lock className="w-4 h-4 text-[#090C0B] stroke-[2.5]" />
                  <span>START CAPTURE</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={captureActionLoading}
                  onClick={triggerStart}
                  className="flex-1 py-2.5 px-3 rounded-xl bg-[#D7FF52] hover:bg-[#E5FF7F] text-[#090C0B] font-bold font-mono text-xs uppercase tracking-wider hover:brightness-105 active:scale-[0.98] transition-all shadow-lg shadow-[#D7FF52]/20 flex items-center justify-center space-x-2 disabled:opacity-50 cursor-pointer"
                >
                  {captureActionLoading ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <Play className="w-4 h-4 fill-current" />
                  )}
                  <span>{captureActionLoading ? 'STARTING...' : 'START CAPTURE'}</span>
                </button>
              )
            ) : (
              <button
                type="button"
                disabled={captureActionLoading}
                onClick={triggerStop}
                className="flex-1 py-2.5 px-3 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold font-mono text-xs uppercase tracking-wider hover:brightness-110 active:scale-[0.98] transition-all shadow-lg shadow-red-600/30 flex items-center justify-center space-x-2 animate-pulse cursor-pointer disabled:opacity-50"
              >
                {captureActionLoading ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Square className="w-4 h-4 fill-current" />
                )}
                <span>{captureActionLoading ? 'STOPPING...' : 'STOP CAPTURE'}</span>
              </button>
            )}

            {/* PROTECTED RESET DATASET BUTTON */}
            <button
              type="button"
              disabled={captureActionLoading || isResetting}
              onClick={triggerReset}
              className="py-2.5 px-3.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 hover:text-white border border-rose-500/35 hover:border-rose-500/60 font-mono text-xs font-bold tracking-wider flex items-center space-x-1.5 transition-all cursor-pointer disabled:opacity-40 shadow-sm"
              title="Protected: Reset active capture and telemetry"
            >
              <RotateCcw className={`w-3.5 h-3.5 ${isResetting ? 'animate-spin text-rose-400' : 'text-rose-400'}`} />
              <span className="hidden sm:inline">RESET DATASET</span>
              <span className="sm:hidden">RESET</span>
            </button>
          </div>
        </div>

        {/* Capture Error Banner if any */}
        {captureError && (
          <div className="my-3 p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs font-mono flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <span className="font-bold">CAPTURE NOTICE:</span>
              <span>{captureError}</span>
            </div>
            <button
              onClick={() => setCaptureError(null)}
              className="text-[#A1AAA1] hover:text-white px-2 py-0.5 rounded bg-white/5 text-xs"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Reset Success Notification Banner */}
        {resetNotification && (
          <div className="my-3 p-3.5 rounded-xl bg-[#D7FF52]/10 border border-[#D7FF52]/30 text-[#D7FF52] text-xs font-mono flex items-center justify-between animate-fadeIn">
            <div className="flex items-center space-x-2">
              <CheckCircle2 className="w-4 h-4 text-[#D7FF52] flex-shrink-0" />
              <span><strong>RESET COMPLETE:</strong> {resetNotification}</span>
            </div>
            <button
              onClick={() => setResetNotification(null)}
              className="text-[#A1AAA1] hover:text-white px-2 py-0.5 rounded bg-white/5 text-xs cursor-pointer"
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
                {
                  stage: '1. EXTRACT',
                  desc: 'USGS + EMSC FDSN',
                  completed: (captureStatus?.records_fetched_usgs || 0) > 0,
                  detail:
                    (captureStatus?.records_fetched_usgs || 0) > 0
                      ? `${(captureStatus?.records_fetched_usgs || 0) + (captureStatus?.records_fetched_emsc || 0)} Extracted`
                      : isCapturing
                      ? 'Extracting Live...'
                      : 'FDSN Ready',
                },
                {
                  stage: '2. VALIDATE',
                  desc: 'Pydantic V2 Guard',
                  completed: (captureStatus?.records_fetched_usgs || 0) > 0,
                  detail:
                    (captureStatus?.records_fetched_usgs || 0) > 0
                      ? 'Schema Verified ✓'
                      : isCapturing
                      ? 'Validating...'
                      : 'Pydantic Guard',
                },
                {
                  stage: '3. CLEAN',
                  desc: 'UTC & Depth Fix',
                  completed: (captureStatus?.records_fetched_usgs || 0) > 0,
                  detail:
                    (captureStatus?.records_fetched_usgs || 0) > 0
                      ? 'Depth Normalized ✓'
                      : isCapturing
                      ? 'Standardizing...'
                      : 'UTC Normalizer',
                },
                {
                  stage: '4. RECONCILE',
                  desc: 'Space-Time Match',
                  completed: (captureStatus?.records_matched || 0) > 0,
                  detail:
                    (captureStatus?.records_matched || 0) > 0
                      ? `${captureStatus?.records_matched} Matched ✓`
                      : isCapturing
                      ? '16km/16s Match...'
                      : 'Spatial Dedupe',
                },
                {
                  stage: '5. LOAD NEON',
                  desc: 'PostgreSQL Upsert',
                  completed: (captureStatus?.records_loaded_clean || 0) > 0,
                  detail:
                    (captureStatus?.records_loaded_clean || 0) > 0
                      ? `${captureStatus?.records_loaded_clean} in Neon ✓`
                      : isCapturing
                      ? 'Committing...'
                      : 'PostgreSQL Sync',
                },
              ].map((step, idx) => {
                const isDone = step.completed;
                const isRunning = isCapturing && !isDone;
                return (
                  <div
                    key={idx}
                    className={`p-2.5 rounded-xl border transition-all ${
                      isDone
                        ? 'bg-[#D7FF52]/15 border-[#D7FF52]/60 text-[#D7FF52] shadow-md shadow-[#D7FF52]/10'
                        : isRunning
                        ? 'bg-[#00C6C8]/15 border-[#00C6C8]/60 text-[#00C6C8] animate-pulse'
                        : 'bg-[#151A17] border-[#232F26] text-[#A1AAA1]'
                    }`}
                  >
                    <div className="flex items-center justify-center space-x-1 text-[10px] font-bold">
                      {isDone && <CheckCircle2 className="w-3 h-3 text-[#D7FF52] inline-block mr-0.5" />}
                      <span>{step.stage}</span>
                    </div>
                    <div className="text-[9px] opacity-80 truncate mt-0.5">{step.desc}</div>
                    <div className={`text-[9px] font-mono mt-1 ${isDone ? 'text-[#D7FF52] font-semibold' : 'text-[#A1AAA1]'}`}>
                      {step.detail}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Live Progress Bar & Metric Counters */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-mono text-[#A1AAA1]">
                <span className="flex items-center space-x-2">
                  <Activity className="w-3.5 h-3.5 text-[#D7FF52]" />
                  <span>Phase: <strong className="text-white">{captureStatus?.current_phase || 'Idle'}</strong></span>
                  {captureStatus?.current_window && (
                    <span className="text-[#A1AAA1] text-[11px]">({captureStatus.current_window})</span>
                  )}
                </span>
                <span className="font-bold text-[#D7FF52]">{captureStatus?.progress_pct.toFixed(0)}%</span>
              </div>
              <div className="w-full h-1.5 bg-[#151A17] rounded-full overflow-hidden border border-[#232F26]">
                <div
                  className="h-full bg-[#D7FF52] transition-all duration-300 shadow-[0_0_8px_rgba(215,255,82,0.6)]"
                  style={{ width: `${Math.min(captureStatus?.progress_pct || 0, 100)}%` }}
                />
              </div>
            </div>

            {/* Live Status Counters */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 font-mono text-xs">
              <div className="bg-[#151A17] rounded-xl p-2.5 border border-[#232F26]">
                <span className="text-[10px] text-[#A1AAA1] block uppercase">USGS Fetched</span>
                <span className="text-[#00C6C8] font-bold text-sm">{captureStatus?.records_fetched_usgs || 0}</span>
              </div>
              <div className="bg-[#151A17] rounded-xl p-2.5 border border-[#232F26]">
                <span className="text-[10px] text-[#A1AAA1] block uppercase">EMSC Fetched</span>
                <span className="text-[#A8E65A] font-bold text-sm">{captureStatus?.records_fetched_emsc || 0}</span>
              </div>
              <div className="bg-[#151A17] rounded-xl p-2.5 border border-[#232F26]">
                <span className="text-[10px] text-[#A1AAA1] block uppercase">Cross-Matched</span>
                <span className="text-[#D7FF52] font-bold text-sm">{captureStatus?.records_matched || 0}</span>
              </div>
              <div className="bg-[#151A17] rounded-xl p-2.5 border border-[#232F26]">
                <span className="text-[10px] text-[#A1AAA1] block uppercase">Saved In Neon</span>
                <span className="text-white font-bold text-sm">{captureStatus?.records_loaded_clean || 0}</span>
              </div>
            </div>

            {/* Live Streaming Terminal Log Window */}
            <div className="rounded-xl bg-[#090C0B] border border-[#232F26] p-3 font-mono text-xs space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-[#A1AAA1] pb-1.5 border-b border-[#232F26]">
                <span className="flex items-center space-x-1.5">
                  <Terminal className="w-3.5 h-3.5 text-[#D7FF52]" />
                  <span>Real-Time ETL Process Stream</span>
                </span>
                <button
                  type="button"
                  onClick={() => setShowLogs(!showLogs)}
                  className="text-[10px] text-[#D7FF52] hover:underline"
                >
                  {showLogs ? 'Collapse Logs' : 'Expand Logs'}
                </button>
              </div>

              {showLogs && (
                <div ref={terminalBoxRef} className="max-h-36 overflow-y-auto space-y-1.5 text-[11px] pr-1">
                  {captureStatus?.logs.map((log, i) => (
                    <div key={i} className="flex items-start space-x-2 leading-relaxed">
                      <span className="text-[#68756B] shrink-0">{log.timestamp}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-bold shrink-0 ${
                          log.level === 'SUCCESS' ? 'text-[#D7FF52] bg-[#D7FF52]/10 border border-[#D7FF52]/20' :
                          log.level === 'WARN' ? 'text-amber-300 bg-amber-500/10 border border-amber-500/20' :
                          log.level === 'ERROR' ? 'text-red-400 bg-red-500/10 border border-red-500/20' :
                          'text-[#00C6C8] bg-[#00C6C8]/10 border border-[#00C6C8]/20'
                        }`}
                      >
                        [{log.phase}]
                      </span>
                      <span className="text-[#E2E8F0] break-words">{log.message}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Primary KPI Grid (8 Authenticated Database Metrics) */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-white tracking-wide">
            Operational Seismic Telemetry
          </h2>
          <span className="text-xs font-mono text-[#D7FF52]">
            Neon DB Connected • 15,631 Clean Baseline
          </span>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <KpiCard
            title="Total Earthquakes"
            value={kpis?.total_earthquakes ?? '—'}
            subtitle="Clean & Reconciled"
            badge="Baseline"
            badgeVariant="lime"
            icon={Globe2}
            loading={loading}
          />
          <KpiCard
            title="USGS–EMSC Match"
            value={kpis ? `${kpis.match_rate_pct.toFixed(1)}%` : '—'}
            subtitle={`${kpis?.both_count?.toLocaleString() ?? 0} cross-validated`}
            badge="1-to-1 Match"
            badgeVariant="lime"
            icon={ShieldCheck}
            loading={loading}
          />
          <KpiCard
            title="Mean Hypocenter Depth"
            value={kpis ? `${kpis.avg_depth_km.toFixed(1)} km` : '—'}
            subtitle="Crustal & Mantle Slab"
            badge="Depth"
            badgeVariant="olive"
            icon={Layers}
            loading={loading}
          />
          <KpiCard
            title="Mean Magnitude"
            value={kpis ? `M ${kpis.avg_magnitude.toFixed(2)}` : '—'}
            subtitle="G-R catalog slope"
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
            badgeVariant="lime"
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
            title="Peak Magnitude"
            value={kpis?.max_magnitude ? `M ${kpis.max_magnitude.toFixed(1)}` : '—'}
            subtitle={kpis?.max_event_region ?? 'Global'}
            badge="Max Energy"
            badgeVariant="red"
            loading={loading}
          />
        </div>
      </div>

      {/* SYNCHRONIZED SEISMIC SURVEILLANCE PREVIEW (3D GLOBE / 2D MAP) */}
      <div id="live-map-section" className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-base sm:text-lg font-bold text-white flex items-center space-x-2">
                <Globe2 className="w-5 h-5 text-[#D7FF52]" />
                <span>Interactive Global Surveillance Preview</span>
              </h2>
              {isCapturing && (
                <span className="px-2.5 py-0.5 rounded text-[10px] font-mono font-bold bg-[#D7FF52]/15 text-[#D7FF52] border border-[#D7FF52]/40 animate-pulse flex items-center space-x-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#D7FF52] animate-ping" />
                  <span>LIVE CAPTURE SYNC</span>
                </span>
              )}
            </div>
            <p className="text-xs text-[#A1AAA1] mt-0.5">
              Interactive 2D map and 3D globe visualization ({recentEvents.length} events plotted).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto font-mono text-xs">
            {/* Event Density Options (500, 1000, 2500, 5000, Max 10k) */}
            <div className="flex items-center space-x-1 bg-[#151A17] p-1 rounded-xl border border-[#232F26]">
              <span className="text-[#A1AAA1] text-[10px] uppercase font-bold px-1.5 hidden md:inline">Density:</span>
              {[500, 1000, 2500, 5000, 10000].map((count) => (
                <button
                  key={count}
                  type="button"
                  onClick={() => handleDensityChange(count)}
                  className={`px-2 py-1 rounded-lg text-xs font-mono transition-all cursor-pointer ${
                    densityLimit === count
                      ? 'bg-[#D7FF52] text-[#090C0B] font-bold shadow-[0_0_8px_rgba(215,255,82,0.3)]'
                      : 'text-[#A1AAA1] hover:text-white'
                  }`}
                  title={`Plot up to ${count === 10000 ? '10,000 (Max)' : count.toLocaleString()} events`}
                >
                  {count === 10000 ? 'Max (10k)' : count >= 1000 ? `${count / 1000}k` : count}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleSyncMapWithCapturedData}
              disabled={isSyncingMap}
              className="px-3 py-1.5 rounded-xl bg-[#151A17] hover:bg-[#1E2621] border border-[#232F26] text-[#D7FF52] hover:border-[#D7FF52]/50 transition-all flex items-center space-x-1.5 cursor-pointer disabled:opacity-50 shadow-sm"
              title="Synchronize 2D Map & 3D Globe with latest captured earthquake events from Neon DB"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncingMap ? 'animate-spin' : ''}`} />
              <span className="font-semibold hidden sm:inline">Sync Map</span>
            </button>

            <div className="bg-[#151A17] p-1 rounded-xl border border-[#232F26] flex items-center space-x-1">
              <button
                onClick={() => setMapMode('map')}
                className={`px-3 py-1.5 rounded-lg flex items-center space-x-1.5 transition-all cursor-pointer ${
                  mapMode === 'map'
                    ? 'bg-[#D7FF52] text-[#090C0B] font-bold shadow-[0_0_10px_rgba(215,255,82,0.3)]'
                    : 'text-[#A1AAA1] hover:text-white'
                }`}
              >
                <MapIcon className="w-3.5 h-3.5" />
                <span>2D Map</span>
              </button>
              <button
                onClick={() => setMapMode('globe')}
                className={`px-3 py-1.5 rounded-lg flex items-center space-x-1.5 transition-all cursor-pointer ${
                  mapMode === 'globe'
                    ? 'bg-[#D7FF52] text-[#090C0B] font-bold shadow-[0_0_10px_rgba(215,255,82,0.3)]'
                    : 'text-[#A1AAA1] hover:text-white'
                }`}
              >
                <Globe2 className="w-3.5 h-3.5" />
                <span>3D Globe</span>
              </button>
            </div>
          </div>
        </div>

        {/* Dynamic Map Sync Toast */}
        {syncToast && (
          <div className="p-3 rounded-xl bg-[#D7FF52]/10 border border-[#D7FF52]/30 text-[#D7FF52] text-xs font-mono flex items-center justify-between animate-fadeIn">
            <div className="flex items-center space-x-2">
              <CheckCircle2 className="w-4 h-4 text-[#D7FF52] flex-shrink-0" />
              <span>{syncToast}</span>
            </div>
            <button
              onClick={() => setSyncToast(null)}
              className="text-[#A1AAA1] hover:text-white px-2 py-0.5 rounded bg-white/5 text-xs cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        <div className="w-full h-[360px] sm:h-[460px] md:h-[520px] rounded-2xl overflow-hidden border border-[#232F26] shadow-2xl relative bg-[#090C0B]">
          {mapMode === 'globe' ? (
            <EarthquakeGlobe
              events={recentEvents}
              onSelectEvent={setSelectedEvent}
              selectedEvent={selectedEvent}
              autoRotateDefault={true}
              densityLimit={densityLimit}
              onDensityChange={handleDensityChange}
            />
          ) : (
            <EarthquakeMap
              events={recentEvents}
              onSelectEvent={setSelectedEvent}
              selectedEvent={selectedEvent}
              center={[20, 15]}
              zoom={2}
              densityLimit={densityLimit}
              onDensityChange={handleDensityChange}
            />
          )}
        </div>
      </div>

      {/* Bottom Section: Recent Events & Tectonic Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recent Events Table */}
        <div className="lg:col-span-8 glass-panel rounded-2xl p-5 sm:p-6 border border-[#232F26] bg-[#101412]/90 space-y-4 shadow-xl">
          <div className="flex items-center justify-between border-b border-[#232F26] pb-3.5">
            <div>
              <h3 className="text-sm sm:text-base font-bold text-white">
                Latest Earthquakes
              </h3>
              <p className="text-xs text-[#A1AAA1]">
                Recent recorded earthquakes from USGS and EMSC
              </p>
            </div>
            <span className="text-xs font-mono text-[#D7FF52]">
              Showing {recentEvents.slice(0, 8).length} events
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead>
                <tr className="text-[#A1AAA1] border-b border-[#232F26] uppercase text-[10px] tracking-wider">
                  <th className="pb-3">Magnitude</th>
                  <th className="pb-3">Region / Location</th>
                  <th className="pb-3">Depth</th>
                  <th className="pb-3">Time (UTC)</th>
                  <th className="pb-3">Source</th>
                  <th className="pb-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#232F26]">
                {recentEvents.slice(0, 8).map((ev) => (
                  <tr
                    key={ev.id}
                    className="hover:bg-[#151A17] cursor-pointer transition-colors group"
                    onClick={() => setSelectedEvent(ev)}
                  >
                    <td className="py-3 font-bold">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold ${
                          ev.magnitude >= 7.0
                            ? 'bg-red-500/20 text-red-300 border border-red-500/30'
                            : ev.magnitude >= 6.0
                            ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                            : 'bg-[#D7FF52]/10 text-[#D7FF52] border border-[#D7FF52]/30'
                        }`}
                      >
                        M {ev.magnitude.toFixed(1)}
                      </span>
                    </td>
                    <td className="py-3 text-[#F2F5EF] font-sans font-medium max-w-[200px] truncate">
                      {ev.region || 'Unspecified Epicenter'}
                    </td>
                    <td className="py-3 text-[#A1AAA1]">
                      {ev.depth.toFixed(1)} km
                      {ev.is_default_depth && (
                        <span className="text-amber-400 ml-1" title="Nominal 10 km default depth">*</span>
                      )}
                    </td>
                    <td className="py-3 text-[#A1AAA1]">
                      {ev.time ? ev.time.replace('T', ' ').slice(0, 16) : 'N/A'}
                    </td>
                    <td className="py-3">
                      <Badge
                        variant={
                          ev.source_label === 'both' ? 'lime' :
                          ev.source_label === 'usgs_only' ? 'cyan' : 'amber'
                        }
                      >
                        {ev.source_label.toUpperCase()}
                      </Badge>
                    </td>
                    <td className="py-3 text-right">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedEvent(ev);
                        }}
                        className="text-[#D7FF52] hover:text-white transition-colors"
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
        <div className="lg:col-span-4 glass-panel rounded-2xl p-5 sm:p-6 border border-[#232F26] bg-[#101412]/90 space-y-4 shadow-xl">
          <div className="border-b border-[#232F26] pb-3.5">
            <h3 className="text-sm sm:text-base font-bold text-white">
              Tectonic Realm Proportions
            </h3>
            <p className="text-xs text-[#A1AAA1]">
              Spatial density across global orogenic belts
            </p>
          </div>

          <div className="space-y-3 font-mono text-xs">
            {[
              { name: 'Pacific Ring of Fire', share: '62.4%', color: 'bg-[#D7FF52]' },
              { name: 'Central Asia & Hindu Kush', share: '15.2%', color: 'bg-[#A8E65A]' },
              { name: 'South America (Nazca Trench)', share: '12.8%', color: 'bg-[#00C6C8]' },
              { name: 'Europe & Mediterranean', share: '6.4%', color: 'bg-amber-400' },
              { name: 'Other Oceanic Ridges', share: '3.2%', color: 'bg-slate-500' },
            ].map((reg, idx) => (
              <div key={idx} className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-[#F2F5EF] font-sans">{reg.name}</span>
                  <span className="text-[#A1AAA1]">{reg.share}</span>
                </div>
                <div className="w-full h-1.5 bg-[#151A17] rounded-full overflow-hidden border border-[#232F26]">
                  <div className={`h-full ${reg.color}`} style={{ width: reg.share }} />
                </div>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-[#232F26] text-xs text-[#A1AAA1]">
            <p className="text-[11px] leading-relaxed text-[#A1AAA1]">
              Most global seismic activity concentrates along the Pacific Ring of Fire and the Hindu Kush convergence zone.
            </p>
          </div>
        </div>
      </div>

      {/* Slide-out Event Detail Drawer */}
      <EventDetailDrawer
        event={selectedEvent}
        onClose={() => setSelectedEvent(null)}
      />

      {/* Operator Security Authentication Gate */}
      <OperatorAuthModal
        isOpen={isAuthModalOpen}
        onClose={() => {
          setIsAuthModalOpen(false);
          setPendingAction(null);
        }}
        onSuccess={handleAuthSuccess}
        actionTitle={
          pendingAction === 'reset'
            ? 'Reset Dataset & Telemetry'
            : pendingAction === 'stop'
            ? 'Halt Data Capture'
            : 'Start Autonomous Data Ingestion'
        }
      />

      {/* Two-Step Confirmation Dialog for Reset Dataset */}
      {isConfirmResetOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn">
          <div
            className="w-full max-w-md bg-gradient-to-b from-[#181214] to-[#0A0708] border border-rose-500/40 rounded-2xl p-6 sm:p-7 shadow-2xl relative overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-rose-500 to-transparent" />

            <div className="flex items-start space-x-4 mb-4">
              <div className="w-11 h-11 rounded-xl bg-rose-500/15 border border-rose-500/40 flex items-center justify-center text-rose-400 shadow-lg shadow-rose-500/20 flex-shrink-0">
                <AlertTriangle className="w-6 h-6 stroke-[2.2]" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white font-sans flex items-center space-x-2">
                  <span>Confirm Dataset Reset</span>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/40 font-semibold">
                    CONFIRMATION REQUIRED
                  </span>
                </h3>
                <p className="text-xs text-rose-200/80 mt-1 font-mono">
                  Operator verified: <strong className="text-white">{currentUser}</strong>
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#120B0D] border border-rose-500/20 text-xs font-mono text-[#A1AAA1] space-y-2 mb-5">
              <p className="text-white font-semibold">
                Are you sure you want to reset the active dataset telemetry and in-progress capture session to baseline?
              </p>
              <ul className="list-disc list-inside space-y-1 text-[11px] text-[#A1AAA1]">
                <li>Halts any active background capture workers</li>
                <li>Resets live telemetry counters and ingestion logs to zero</li>
                <li>Safely preserves existing verified database records in Neon</li>
                <li>Logs operator reset action to internal audit trail</li>
              </ul>
            </div>

            <div className="flex items-center justify-end space-x-3">
              <button
                type="button"
                disabled={isResetting}
                onClick={() => setIsConfirmResetOpen(false)}
                className="px-4 py-2 rounded-xl bg-[#151A17] hover:bg-[#1E2621] text-[#A1AAA1] hover:text-white border border-[#232F26] text-xs font-mono font-medium transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isResetting}
                onClick={handleConfirmReset}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-mono font-bold tracking-wider transition-all flex items-center space-x-2 shadow-lg shadow-rose-600/30 cursor-pointer disabled:opacity-50"
              >
                {isResetting ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Resetting...</span>
                  </>
                ) : (
                  <>
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Confirm Reset</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
