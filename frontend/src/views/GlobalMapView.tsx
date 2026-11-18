import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Globe2,
  Map as MapIcon,
  Columns,
  Filter,
  RefreshCw,
  Layers,
  Sparkles,
  Zap,
  Clock,
  Compass,
  AlertCircle,
  Database,
  Eye,
} from 'lucide-react';
import { Earthquake } from '../types';
import { fetchFastMapEvents, clearAllMapCaches } from '../services/api';
import { EarthquakeGlobe } from '../components/globe/EarthquakeGlobe';
import { EarthquakeMap } from '../components/map/EarthquakeMap';
import { ReplayController } from '../components/map/ReplayController';
import { EventDetailDrawer } from '../components/map/EventDetailDrawer';
import { Badge } from '../components/common/Badge';

type ViewMode = 'map' | 'globe' | 'split';
type DepthCategory = 'all' | 'shallow' | 'intermediate' | 'deep';

export const GlobalMapView: React.FC = () => {
  const [allEvents, setAllEvents] = useState<Earthquake[]>([]);
  const [timelineEvents, setTimelineEvents] = useState<Earthquake[]>([]);
  const [visibleCount, setVisibleCount] = useState<number | undefined>(undefined);
  const [isReplaying, setIsReplaying] = useState<boolean>(false);
  const [selectedEvent, setSelectedEvent] = useState<Earthquake | null>(null);
  const [loading, setLoading] = useState(true);
  const [totalDatabaseCount, setTotalDatabaseCount] = useState<number>(15631);

  // View Mode: 2D Map by default, with 3D Globe and Split view options
  const [viewMode, setViewMode] = useState<ViewMode>('map');

  // Filters
  const [minMag, setMinMag] = useState<number>(4.5);
  const [maxMag, setMaxMag] = useState<number>(9.5);
  const [depthFilter, setDepthFilter] = useState<DepthCategory>('all');
  const [selectedSource, setSelectedSource] = useState<string>('all');
  const [selectedRegion, setSelectedRegion] = useState<string>('all');

  // Replay & Timeline Range Scroll Bar State (1996 - Today)
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(10);
  const [startDate, setStartDate] = useState<string>('1996-01-01');
  const [endDate, setEndDate] = useState<string>(new Date().toISOString().slice(0, 10));

  // Map Sync & Density state
  const [densityLimit, setDensityLimit] = useState<number>(1000);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [syncToast, setSyncToast] = useState<string | null>(null);

  // Fast single-request data loader with memory caching and pool accumulation
  const loadData = useCallback(
    async (options?: { start?: string; end?: string; forceRefresh?: boolean; pageSize?: number }) => {
      const start = options?.start ?? startDate;
      const end = options?.end ?? endDate;
      const forceRefresh = options?.forceRefresh ?? false;
      const pageSize = options?.pageSize ?? densityLimit;

      setLoading(true);
      try {
        const res = await fetchFastMapEvents({
          startDate: start,
          endDate: end,
          pageSize,
          minMag: 4.5,
          forceRefresh,
        });

        if (forceRefresh) {
          setAllEvents(res.items || []);
        } else {
          setAllEvents((prev) => {
            const idSet = new Set(prev.map((e) => e.id));
            const newItems = (res.items || []).filter((e) => !idSet.has(e.id));
            if (newItems.length === 0 && prev.length > 0) return prev;
            return [...prev, ...newItems];
          });
        }

        setTotalDatabaseCount(res.total || 0);
      } catch (err) {
        console.error('Failed to load map events', err);
      } finally {
        setLoading(false);
      }
    },
    [startDate, endDate, densityLimit]
  );

  const handleDensityChange = async (newLimit: number) => {
    setDensityLimit(newLimit);
    clearAllMapCaches();
    await loadData({ forceRefresh: true, pageSize: newLimit });
    setSyncToast(`Plotting up to ${newLimit === 10000 ? '10,000 (Max)' : newLimit.toLocaleString()} events.`);
    setTimeout(() => setSyncToast(null), 3500);
  };

  const handleSyncMapWithCapturedData = async () => {
    setIsSyncing(true);
    try {
      clearAllMapCaches();
      await loadData({ forceRefresh: true });
      setSyncToast('Global map and timeline synchronized with Neon DB.');
      setTimeout(() => setSyncToast(null), 4000);
    } catch (err: any) {
      setSyncToast(`Sync failed: ${err.message || 'Error syncing data'}`);
      setTimeout(() => setSyncToast(null), 4000);
    } finally {
      setIsSyncing(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Smart data fetcher: fetch immediately if no in-memory events match window, otherwise short 200ms debounce
  useEffect(() => {
    const hasMatchingInMemory = allEvents.some((ev) => {
      const d = ev.time.slice(0, 10);
      return d >= startDate && d <= endDate;
    });

    if (!hasMatchingInMemory) {
      loadData({ start: startDate, end: endDate });
      return;
    }

    const timer = setTimeout(() => {
      loadData({ start: startDate, end: endDate });
    }, 200);
    return () => clearTimeout(timer);
  }, [startDate, endDate]);

  // Apply filters
  const filteredEvents = useMemo(() => {
    if (!allEvents.length) return [];

    return allEvents.filter((ev) => {
      if (ev.magnitude < minMag || ev.magnitude > maxMag) return false;
      if (selectedSource !== 'all' && ev.source_label !== selectedSource) return false;

      if (selectedRegion !== 'all') {
        const regStr = (ev.region || '').toLowerCase();
        if (selectedRegion === 'hindu_kush' && !regStr.includes('hindu kush') && !regStr.includes('pakistan') && !regStr.includes('afghanistan')) {
          return false;
        }
        if (selectedRegion === 'pacific' && !regStr.includes('japan') && !regStr.includes('fiji') && !regStr.includes('indonesia') && !regStr.includes('chile') && !regStr.includes('tonga') && !regStr.includes('alaska')) {
          return false;
        }
      }

      if (depthFilter === 'shallow' && ev.depth > 70) return false;
      if (depthFilter === 'intermediate' && (ev.depth <= 70 || ev.depth > 300)) return false;
      if (depthFilter === 'deep' && ev.depth <= 300) return false;

      const evDate = ev.time.slice(0, 10);
      if (startDate && evDate < startDate) return false;
      if (endDate && evDate > endDate) return false;

      return true;
    });
  }, [allEvents, minMag, maxMag, depthFilter, selectedSource, selectedRegion, startDate, endDate]);

  // Replay timeline callback
  const handleTimelineUpdate = useCallback((visible: Earthquake[], _dateStr: string, count: number) => {
    setTimelineEvents(visible);
    setVisibleCount(count);
    setIsReplaying(true);
  }, []);

  const displayedEvents = isReplaying ? timelineEvents : filteredEvents;

  return (
    <div className="space-y-4 h-[calc(100vh-6.5rem)] flex flex-col font-sans">
      {/* Top Header & Mode Toggle Bar */}
      <div className="glass-panel p-4 rounded-2xl flex flex-wrap items-center justify-between gap-3 text-xs border border-[#232F26] bg-[#101412]/95 shadow-xl">
        {/* Left: View Mode Switcher (2D Map / 3D Globe / Split) */}
        <div className="flex items-center space-x-3">
          <div className="flex items-center space-x-2 text-[#D7FF52] font-mono font-bold tracking-wider">
            <Globe2 className="w-4 h-4" />
            <span className="hidden sm:inline">VIEW MODE:</span>
          </div>

          <div className="bg-[#151A17] p-1 rounded-xl border border-[#232F26] flex items-center space-x-1">
            <button
              onClick={() => setViewMode('map')}
              className={`px-3 py-1.5 rounded-lg flex items-center space-x-1.5 transition-all text-xs font-mono font-semibold cursor-pointer ${
                viewMode === 'map'
                  ? 'bg-[#D7FF52] text-[#090C0B] shadow-[0_0_12px_rgba(215,255,82,0.3)]'
                  : 'text-[#A1AAA1] hover:text-white'
              }`}
            >
              <MapIcon className="w-3.5 h-3.5" />
              <span>2D Map</span>
            </button>

            <button
              onClick={() => setViewMode('globe')}
              className={`px-3 py-1.5 rounded-lg flex items-center space-x-1.5 transition-all text-xs font-mono font-semibold cursor-pointer ${
                viewMode === 'globe'
                  ? 'bg-[#D7FF52] text-[#090C0B] shadow-[0_0_12px_rgba(215,255,82,0.3)]'
                  : 'text-[#A1AAA1] hover:text-white'
              }`}
            >
              <Globe2 className="w-3.5 h-3.5" />
              <span>3D Globe</span>
            </button>

            <button
              onClick={() => setViewMode('split')}
              className={`hidden md:flex px-3 py-1.5 rounded-lg items-center space-x-1.5 transition-all text-xs font-mono font-semibold cursor-pointer ${
                viewMode === 'split'
                  ? 'bg-[#D7FF52] text-[#090C0B] shadow-[0_0_12px_rgba(215,255,82,0.3)]'
                  : 'text-[#A1AAA1] hover:text-white'
              }`}
            >
              <Columns className="w-3.5 h-3.5" />
              <span>Split View</span>
            </button>
          </div>
        </div>

        {/* Filters Controls */}
        <div className="flex flex-wrap items-center gap-2.5 font-mono">
          {/* Min Mag Slider */}
          <div className="flex items-center space-x-2 bg-[#151A17] px-3 py-1.5 rounded-xl border border-[#232F26]">
            <span className="text-[#A1AAA1] text-[11px]">Min Mag:</span>
            <input
              type="range"
              min={4.5}
              max={7.5}
              step={0.1}
              value={minMag}
              onChange={(e) => setMinMag(Number(e.target.value))}
              className="w-16 accent-[#D7FF52] cursor-pointer"
            />
            <span className="text-[#D7FF52] font-bold w-8 text-right">M{minMag.toFixed(1)}</span>
          </div>

          {/* Depth Filter */}
          <div className="flex items-center space-x-1 bg-[#151A17] px-2 py-1 rounded-xl border border-[#232F26]">
            {(['all', 'shallow', 'intermediate', 'deep'] as const).map((d) => (
              <button
                key={d}
                onClick={() => setDepthFilter(d)}
                className={`px-2 py-1 rounded-lg capitalize transition-colors text-[11px] cursor-pointer ${
                  depthFilter === d
                    ? 'bg-[#D7FF52]/20 text-[#D7FF52] font-bold border border-[#D7FF52]/40'
                    : 'text-[#A1AAA1] hover:text-white'
                }`}
              >
                {d}
              </button>
            ))}
          </div>

          {/* Source Filter */}
          <select
            value={selectedSource}
            onChange={(e) => setSelectedSource(e.target.value)}
            className="bg-[#151A17] border border-[#232F26] rounded-xl px-2.5 py-1.5 text-[#F2F5EF] focus:outline-none focus:border-[#D7FF52] text-[11px] cursor-pointer"
          >
            <option value="all">All Sources</option>
            <option value="both">Reconciled (Both)</option>
            <option value="usgs_only">USGS Only</option>
            <option value="emsc_only">EMSC Only</option>
          </select>

          {/* Region Filter */}
          <select
            value={selectedRegion}
            onChange={(e) => setSelectedRegion(e.target.value)}
            className="bg-[#151A17] border border-[#232F26] rounded-xl px-2.5 py-1.5 text-[#F2F5EF] focus:outline-none focus:border-[#D7FF52] text-[11px] cursor-pointer"
          >
            <option value="all">Global (All Regions)</option>
            <option value="hindu_kush">Pakistan / Hindu Kush</option>
            <option value="pacific">Ring of Fire (Pacific)</option>
          </select>

          {/* Event Density Selector (500, 1000, 2500, 5000, Max) */}
          <div className="flex items-center space-x-1 bg-[#151A17] p-1 rounded-xl border border-[#232F26]">
            <span className="text-[#A1AAA1] text-[10px] uppercase font-bold px-1.5 hidden xl:inline">Events:</span>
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
                title={`Render up to ${count === 10000 ? '10,000 (Max)' : count.toLocaleString()} events`}
              >
                {count === 10000 ? 'Max (10k)' : count >= 1000 ? `${count / 1000}k` : count}
              </button>
            ))}
          </div>
        </div>

        {/* Right Info & Refresh & Sync Map */}
        <div className="flex items-center space-x-2">
          <Badge variant="lime">
            {displayedEvents.length.toLocaleString()} / {totalDatabaseCount.toLocaleString()} EVENTS
          </Badge>

          <button
            onClick={handleSyncMapWithCapturedData}
            disabled={isSyncing}
            className="px-2.5 py-1.5 rounded-xl bg-[#151A17] hover:bg-[#1E2621] border border-[#232F26] text-[#D7FF52] hover:border-[#D7FF52]/50 transition-all flex items-center space-x-1.5 cursor-pointer disabled:opacity-50 text-[11px] font-mono"
            title="Sync map & timeline with latest database records"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Sync with Captured Data</span>
          </button>

          <button
            onClick={() => loadData({ forceRefresh: true })}
            className="p-2 rounded-xl bg-[#151A17] hover:bg-[#1E2621] border border-[#232F26] text-[#A1AAA1] hover:text-[#D7FF52] transition-colors cursor-pointer"
            title="Fast refresh catalogue from Neon DB"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#D7FF52]' : ''}`} />
          </button>
        </div>
      </div>

      {/* Sync Toast Notification */}
      {syncToast && (
        <div className="p-3 rounded-xl bg-[#D7FF52]/10 border border-[#D7FF52]/30 text-[#D7FF52] text-xs font-mono flex items-center justify-between animate-fadeIn">
          <span>{syncToast}</span>
          <button
            onClick={() => setSyncToast(null)}
            className="text-[#A1AAA1] hover:text-white px-2 py-0.5 rounded bg-white/5 text-xs cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Visualization Container */}
      <div className="flex-1 w-full min-h-[340px] sm:min-h-[460px] md:min-h-[520px] relative rounded-2xl overflow-hidden border border-[#232F26] shadow-2xl bg-[#090C0B]">
        {viewMode === 'map' && (
          <EarthquakeMap
            events={displayedEvents}
            selectedEvent={selectedEvent}
            onSelectEvent={setSelectedEvent}
            zoom={2}
            densityLimit={densityLimit}
            onDensityChange={handleDensityChange}
          />
        )}

        {viewMode === 'globe' && (
          <EarthquakeGlobe
            events={isReplaying ? filteredEvents : displayedEvents}
            onSelectEvent={setSelectedEvent}
            selectedEvent={selectedEvent}
            autoRotateDefault={false}
            visibleCount={isReplaying ? visibleCount : undefined}
            densityLimit={densityLimit}
            onDensityChange={handleDensityChange}
          />
        )}

        {viewMode === 'split' && (
          <div className="w-full h-full grid grid-cols-1 md:grid-cols-2 gap-1 bg-[#101412]">
            <div className="w-full h-full relative border-r border-[#232F26]">
              <div className="absolute top-3 left-3 z-10 glass-panel px-3 py-1 rounded-md text-[10px] font-mono font-bold text-[#D7FF52] border border-[#232F26]">
                2D LEAFLET PROJECTION
              </div>
              <EarthquakeMap
                events={displayedEvents}
                selectedEvent={selectedEvent}
                onSelectEvent={setSelectedEvent}
                zoom={1.5}
                densityLimit={densityLimit}
                onDensityChange={handleDensityChange}
              />
            </div>
            <div className="w-full h-full relative">
              <div className="absolute top-3 left-3 z-10 glass-panel px-3 py-1 rounded-md text-[10px] font-mono font-bold text-[#D7FF52] border border-[#232F26]">
                3D WEBGL SPHERICAL PROJECTION
              </div>
              <EarthquakeGlobe
                events={isReplaying ? filteredEvents : displayedEvents}
                onSelectEvent={setSelectedEvent}
                selectedEvent={selectedEvent}
                autoRotateDefault={false}
                visibleCount={isReplaying ? visibleCount : undefined}
                densityLimit={densityLimit}
                onDensityChange={handleDensityChange}
              />
            </div>
          </div>
        )}
      </div>

      {/* Full Historical Replay Controller Bar */}
      <div className="w-full">
        <ReplayController
          events={filteredEvents}
          currentFilteredCount={displayedEvents.length}
          totalHistoricalCount={totalDatabaseCount}
          onTimelineUpdate={handleTimelineUpdate}
          isPlaying={isPlaying}
          onTogglePlay={() => setIsPlaying(!isPlaying)}
          onReset={() => {
            setIsPlaying(false);
            setIsReplaying(false);
            setTimelineEvents([]);
            setVisibleCount(undefined);
          }}
          playbackSpeed={playbackSpeed}
          onChangeSpeed={setPlaybackSpeed}
          startDate={startDate}
          endDate={endDate}
          onStartDateChange={setStartDate}
          onEndDateChange={setEndDate}
        />
      </div>

      {/* Slide-out Event Detail Drawer */}
      <EventDetailDrawer
        event={selectedEvent}
        onClose={() => setSelectedEvent(null)}
      />
    </div>
  );
};
