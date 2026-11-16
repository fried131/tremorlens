import React, { useState, useEffect, useMemo } from 'react';
import { Filter, Layers, Globe2, Compass, AlertCircle, RefreshCw } from 'lucide-react';
import { Earthquake } from '../types';
import { fetchEvents } from '../services/api';
import { EarthquakeMap } from '../components/map/EarthquakeMap';
import { EventDetailDrawer } from '../components/map/EventDetailDrawer';
import { Badge } from '../components/common/Badge';

export const GlobalMapView: React.FC = () => {
  const [events, setEvents] = useState<Earthquake[]>([]);
  const [selectedEvent, setSelectedEvent] = useState<Earthquake | null>(null);
  const [loading, setLoading] = useState(true);

  // Filters
  const [minMag, setMinMag] = useState<number>(4.5);
  const [maxMag, setMaxMag] = useState<number>(9.5);
  const [depthFilter, setDepthFilter] = useState<'all' | 'shallow' | 'intermediate' | 'deep'>('all');
  const [selectedRegion, setSelectedRegion] = useState<string>('all');
  const [selectedSource, setSelectedSource] = useState<string>('all');

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await fetchEvents({ pageSize: 500, minMag: 4.5 });
      setEvents(res.items);
    } catch (err) {
      console.error('Failed to load map events', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Filtered Events
  const filteredEvents = useMemo(() => {
    return events.filter((ev) => {
      if (ev.magnitude < minMag || ev.magnitude > maxMag) return false;
      if (selectedRegion !== 'all' && ev.region !== selectedRegion) return false;
      if (selectedSource !== 'all' && ev.source_label !== selectedSource) return false;

      if (depthFilter === 'shallow' && ev.depth > 70) return false;
      if (depthFilter === 'intermediate' && (ev.depth <= 70 || ev.depth > 300)) return false;
      if (depthFilter === 'deep' && ev.depth <= 300) return false;

      return true;
    });
  }, [events, minMag, maxMag, depthFilter, selectedRegion, selectedSource]);

  return (
    <div className="space-y-4 h-[calc(100vh-6.5rem)] flex flex-col">
      {/* Top Filter Bar */}
      <div className="glass-panel p-3.5 rounded-xl flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center space-x-2 text-cyan-400 font-bold">
            <Globe2 className="w-4 h-4" />
            <span className="font-sans">MAP CONTROLS</span>
          </div>

          {/* Min Magnitude Slider */}
          <div className="flex items-center space-x-2 bg-tremor-surface px-3 py-1.5 rounded-lg border border-tremor-border">
            <span className="text-slate-400">Min Mag:</span>
            <input
              type="range"
              min={4.5}
              max={7.5}
              step={0.1}
              value={minMag}
              onChange={(e) => setMinMag(Number(e.target.value))}
              className="w-20 accent-cyan-400 cursor-pointer"
            />
            <span className="text-cyan-400 font-bold w-7">M{minMag.toFixed(1)}</span>
          </div>

          {/* Depth Filter */}
          <div className="flex items-center space-x-1.5 bg-tremor-surface px-2 py-1 rounded-lg border border-tremor-border">
            <span className="text-slate-400 pl-1">Depth:</span>
            {(['all', 'shallow', 'intermediate', 'deep'] as const).map((d) => (
              <button
                key={d}
                onClick={() => setDepthFilter(d)}
                className={`px-2 py-1 rounded capitalize transition-colors text-[11px] ${
                  depthFilter === d
                    ? 'bg-cyan-500/20 text-cyan-300 font-bold border border-cyan-500/40'
                    : 'text-slate-400 hover:text-white'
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
            className="bg-tremor-surface border border-tremor-border rounded-lg px-2.5 py-1.5 text-slate-300 focus:outline-none focus:border-cyan-500"
          >
            <option value="all">All Sources</option>
            <option value="both">Reconciled (Both)</option>
            <option value="usgs_only">USGS Only</option>
            <option value="emsc_only">EMSC Only</option>
          </select>
        </div>

        {/* Right Info & Refresh */}
        <div className="flex items-center space-x-3">
          <Badge variant="cyan">
            {filteredEvents.length} OF {events.length} EVENTS
          </Badge>
          <button
            onClick={loadData}
            className="p-1.5 rounded-lg bg-tremor-surface hover:bg-tremor-card border border-tremor-border text-slate-400 hover:text-white transition-colors"
            title="Refresh Map Telemetry"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Main Full-Area Map */}
      <div className="flex-1 w-full relative">
        <EarthquakeMap
          events={filteredEvents}
          selectedEvent={selectedEvent}
          onSelectEvent={setSelectedEvent}
          zoom={1.1}
          interactivePlayback={true}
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
