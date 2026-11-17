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
import { fetchAllHistoricalEvents, HistoricalLoadProgress, clearHistoricalEventsCache } from '../services/api';
import { EarthquakeGlobe } from '../components/globe/EarthquakeGlobe';
import { EarthquakeMap } from '../components/map/EarthquakeMap';
import { ReplayController } from '../components/map/ReplayController';
import { EventDetailDrawer } from '../components/map/EventDetailDrawer';
import { Badge } from '../components/common/Badge';

type ViewMode = 'map' | 'globe' | 'split';
type DepthCategory = 'all' | 'shallow' | 'intermediate' | 'deep';

export const GlobalMapView: React.FC = () => {
  // All historical events loaded into memory
  const [allEvents, setAllEvents] = useState<Earthquake[]>([]);
  // Events currently visible based on replay timeline (or all filtered if replay idle)
  const [timelineEvents, setTimelineEvents] = useState<Earthquake[]>([]);
  const [selectedEvent, setSelectedEvent] = useState<Earthquake | null>(null);
  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState<HistoricalLoadProgress | null>(null);

  // View Mode: 2D Map, 3D Globe, or Split (2D Map by default)
  const [viewMode, setViewMode] = useState<ViewMode>('map');

  // Filters
  const [minMag, setMinMag] = useState<number>(4.5);
  const [maxMag, setMaxMag] = useState<number>(9.5);
  const [depthFilter, setDepthFilter] = useState<DepthCategory>('all');
  const [selectedSource, setSelectedSource] = useState<string>('all');
  const [selectedRegion, setSelectedRegion] = useState<string>('all');

  // Replay State
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(10);
  const [startDate, setStartDate] = useState<string>('2000-01-01');
  const [endDate, setEndDate] = useState<string>('2026-12-31');

  // Fetch all historical data from backend
  const loadData = useCallback(async (forceRefresh = false) => {
    setLoading(true);
    if (forceRefresh) {
      clearHistoricalEventsCache();
    }
    try {
      const data = await fetchAllHistoricalEvents({
        onProgress: (prog: HistoricalLoadProgress) => {
          setProgress(prog);
        },
        forceRefresh,
      });
      setAllEvents(data);

      // Auto-detect earliest and latest dates from actual dataset
      if (data.length > 0) {
        const earliest = data[0].time.slice(0, 10);
        const latest = data[data.length - 1].time.slice(0, 10);
        setStartDate(earliest);
        setEndDate(latest);
      }
    } catch (err) {
      console.error('Failed to stream historical earthquakes', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Apply static filters (Magnitude, Depth, Region, Source, Date Range)
  const filteredEvents = useMemo(() => {
    if (!allEvents.length) return [];

    return allEvents.filter((ev) => {
      // Magnitude
      if (ev.magnitude < minMag || ev.magnitude > maxMag) return false;

      // Source
      if (selectedSource !== 'all' && ev.source_label !== selectedSource) return false;

      // Region
      if (selectedRegion !== 'all') {
        const regStr = (ev.region || '').toLowerCase();
        if (selectedRegion === 'hindu_kush' && !regStr.includes('hindu kush') && !regStr.includes('pakistan') && !regStr.includes('afghanistan')) {
          return false;
        }
        if (selectedRegion === 'pacific' && !regStr.includes('japan') && !regStr.includes('fiji') && !regStr.includes('indonesia') && !regStr.includes('chile') && !regStr.includes('tonga') && !regStr.includes('alaska')) {
          return false;
        }
      }

      // Depth
      if (depthFilter === 'shallow' && ev.depth > 70) return false;
      if (depthFilter === 'intermediate' && (ev.depth <= 70 || ev.depth > 300)) return false;
      if (depthFilter === 'deep' && ev.depth <= 300) return false;

      // Date Range
      const evDate = ev.time.slice(0, 10);
      if (startDate && evDate < startDate) return false;
      if (endDate && evDate > endDate) return false;

      return true;
    });
  }, [allEvents, minMag, maxMag, depthFilter, selectedSource, selectedRegion, startDate, endDate]);

  // Replay timeline callback
  const handleTimelineUpdate = useCallback((visible: Earthquake[]) => {
    setTimelineEvents(visible);
  }, []);

  // Events actually displayed on map/globe:
  // If user is playing or has scrubbed the timeline, show timelineEvents; otherwise show filteredEvents
  const displayedEvents = timelineEvents.length > 0 ? timelineEvents : filteredEvents;

  return (
    <div className="space-y-4 h-[calc(100vh-6.5rem)] flex flex-col font-sans">
      {/* Top Header & Mode Toggle Bar */}
      <div className="glass-panel p-4 rounded-xl flex flex-wrap items-center justify-between gap-3 text-xs border border-[#232F26] bg-[#101412]/90">
        {/* Left: View Mode Switcher */}
        <div className="flex items-center space-x-3">
          <div className="flex items-center space-x-2 text-[#D7FF52] font-mono font-bold tracking-wider">
            <Globe2 className="w-4 h-4" />
            <span className="hidden sm:inline">SYNCHRONIZED VISUALIZATION</span>
          </div>

          <div className="bg-[#151A17] p-1 rounded-lg border border-[#232F26] flex items-center space-x-1">
            <button
              onClick={() => setViewMode('map')}
              className={`px-3 py-1.5 rounded-md flex items-center space-x-1.5 transition-all text-xs font-mono font-semibold ${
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
              className={`px-3 py-1.5 rounded-md flex items-center space-x-1.5 transition-all text-xs font-mono font-semibold ${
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
              className={`hidden md:flex px-3 py-1.5 rounded-md items-center space-x-1.5 transition-all text-xs font-mono font-semibold ${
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
          <div className="flex items-center space-x-2 bg-[#151A17] px-3 py-1.5 rounded-lg border border-[#232F26]">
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
          <div className="flex items-center space-x-1 bg-[#151A17] px-2 py-1 rounded-lg border border-[#232F26]">
            {(['all', 'shallow', 'intermediate', 'deep'] as const).map((d) => (
              <button
                key={d}
                onClick={() => setDepthFilter(d)}
                className={`px-2 py-1 rounded capitalize transition-colors text-[11px] ${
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
            className="bg-[#151A17] border border-[#232F26] rounded-lg px-2.5 py-1.5 text-[#F2F5EF] focus:outline-none focus:border-[#D7FF52] text-[11px]"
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
            className="bg-[#151A17] border border-[#232F26] rounded-lg px-2.5 py-1.5 text-[#F2F5EF] focus:outline-none focus:border-[#D7FF52] text-[11px]"
          >
            <option value="all">Global (All Regions)</option>
            <option value="hindu_kush">Pakistan / Hindu Kush</option>
            <option value="pacific">Ring of Fire (Pacific)</option>
          </select>
        </div>

        {/* Right Info & Refresh */}
        <div className="flex items-center space-x-3">
          <Badge variant="lime">
            {displayedEvents.length.toLocaleString()} / {allEvents.length.toLocaleString()} EVENTS
          </Badge>
          <button
            onClick={() => loadData(true)}
            className="p-1.5 rounded-lg bg-[#151A17] hover:bg-[#1E2621] border border-[#232F26] text-[#A1AAA1] hover:text-[#D7FF52] transition-colors"
            title="Reload catalogue from Neon DB"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#D7FF52]' : ''}`} />
          </button>
        </div>
      </div>

      {/* Progress Notification Bar during streaming */}
      {loading && progress && (
        <div className="glass-panel p-2.5 px-4 rounded-xl border border-[#D7FF52]/30 bg-[#101412] flex items-center justify-between text-xs font-mono text-[#D7FF52]">
          <div className="flex items-center space-x-2">
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            <span>
              Streaming complete historical records: {progress.loaded.toLocaleString()} of{' '}
              {progress.total.toLocaleString()} events ({Math.round((progress.loaded / progress.total) * 100)}%)
            </span>
          </div>
          <div className="w-48 bg-[#151A17] rounded-full h-1.5 overflow-hidden border border-[#232F26]">
            <div
              className="bg-[#D7FF52] h-full transition-all duration-300 shadow-[0_0_8px_rgba(215,255,82,0.6)]"
              style={{ width: `${Math.min(100, (progress.loaded / progress.total) * 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* Main Visualization Container */}
      <div className="flex-1 w-full min-h-[420px] relative rounded-2xl overflow-hidden border border-[#232F26] shadow-2xl bg-[#090C0B]">
        {viewMode === 'globe' && (
          <EarthquakeGlobe
            events={displayedEvents}
            onSelectEvent={setSelectedEvent}
            selectedEvent={selectedEvent}
            autoRotateDefault={false}
          />
        )}

        {viewMode === 'map' && (
          <EarthquakeMap
            events={displayedEvents}
            selectedEvent={selectedEvent}
            onSelectEvent={setSelectedEvent}
            zoom={2}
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
              />
            </div>
            <div className="w-full h-full relative">
              <div className="absolute top-3 left-3 z-10 glass-panel px-3 py-1 rounded-md text-[10px] font-mono font-bold text-[#D7FF52] border border-[#232F26]">
                3D WEBGL SPHERICAL PROJECTION
              </div>
              <EarthquakeGlobe
                events={displayedEvents}
                onSelectEvent={setSelectedEvent}
                selectedEvent={selectedEvent}
                autoRotateDefault={false}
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
          totalHistoricalCount={allEvents.length}
          onTimelineUpdate={handleTimelineUpdate}
          isPlaying={isPlaying}
          onTogglePlay={() => setIsPlaying(!isPlaying)}
          onReset={() => {
            setIsPlaying(false);
            setTimelineEvents([]);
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
