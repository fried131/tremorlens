import React, { useState, useEffect } from 'react';
import {
  Search,
  Download,
  ChevronLeft,
  ChevronRight,
  Filter,
  ArrowUpDown,
  RefreshCw,
  Database,
  ExternalLink,
} from 'lucide-react';
import { Earthquake } from '../types';
import { fetchEvents } from '../services/api';
import { EventDetailDrawer } from '../components/map/EventDetailDrawer';
import { Badge } from '../components/common/Badge';

export const ExplorerView: React.FC = () => {
  const [events, setEvents] = useState<Earthquake[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(25);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [loading, setLoading] = useState<boolean>(true);

  // Filters
  const [search, setSearch] = useState<string>('');
  const [minMag, setMinMag] = useState<string>('');
  const [maxMag, setMaxMag] = useState<string>('');
  const [region, setRegion] = useState<string>('');
  const [sourceLabel, setSourceLabel] = useState<string>('');
  const [sortBy, setSortBy] = useState<string>('time');
  const [sortDir, setSortDir] = useState<string>('desc');

  const [selectedEvent, setSelectedEvent] = useState<Earthquake | null>(null);

  const loadEvents = async () => {
    setLoading(true);
    try {
      const res = await fetchEvents({
        page,
        pageSize,
        minMag: minMag ? Number(minMag) : undefined,
        maxMag: maxMag ? Number(maxMag) : undefined,
        region: region || undefined,
        sourceLabel: sourceLabel || undefined,
        search: search || undefined,
        sortBy,
        sortDir,
      });
      setEvents(res.items);
      setTotal(res.total);
      setTotalPages(res.total_pages);
    } catch (err) {
      console.error('Failed to load explorer records', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEvents();
  }, [page, pageSize, sortBy, sortDir, region, sourceLabel]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    loadEvents();
  };

  const handleExportCSV = () => {
    const url = `/api/events/export?${minMag ? `min_mag=${minMag}&` : ''}${region ? `region=${region}&` : ''}`;
    window.open(url, '_blank');
  };

  return (
    <div className="space-y-4">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-tremor-border">
        <div>
          <h1 className="text-2xl font-extrabold text-white font-sans flex items-center space-x-2.5">
            <Database className="w-6 h-6 text-cyan-400" />
            <span>Earthquake Catalog Explorer</span>
          </h1>
          <p className="text-xs text-slate-400 font-mono mt-0.5">
            Server-side indexed queries on Neon PostgreSQL &middot; Full parameter inspection &middot; CSV Export
          </p>
        </div>

        <button
          onClick={handleExportCSV}
          className="flex items-center space-x-2 px-3.5 py-1.5 rounded-lg bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 font-mono text-xs font-bold transition-colors w-fit"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export CSV</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="glass-panel p-4 rounded-xl space-y-3 border border-tremor-border">
        <form onSubmit={handleSearchSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs font-mono">
          {/* Keyword Search */}
          <div className="relative lg:col-span-2">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search region, fault, event ID..."
              className="w-full bg-tremor-surface border border-tremor-border rounded-lg pl-9 pr-3 py-1.5 text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 font-mono text-xs"
            />
          </div>

          {/* Min Mag */}
          <div>
            <input
              type="number"
              step="0.1"
              value={minMag}
              onChange={(e) => setMinMag(e.target.value)}
              placeholder="Min Mag (e.g. 5.0)"
              className="w-full bg-tremor-surface border border-tremor-border rounded-lg px-3 py-1.5 text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 font-mono text-xs"
            />
          </div>

          {/* Region */}
          <div>
            <select
              value={region}
              onChange={(e) => {
                setRegion(e.target.value);
                setPage(1);
              }}
              className="w-full bg-tremor-surface border border-tremor-border rounded-lg px-3 py-1.5 text-slate-300 focus:outline-none focus:border-cyan-500 font-mono text-xs"
            >
              <option value="">All Regions</option>
              <option value="Central Asia & Hindu Kush">Central Asia & Hindu Kush</option>
              <option value="Pacific Ring of Fire">Pacific Ring of Fire</option>
              <option value="South America">South America</option>
              <option value="Europe & Mediterranean">Europe & Mediterranean</option>
              <option value="North America">North America</option>
            </select>
          </div>

          {/* Source Label */}
          <div>
            <select
              value={sourceLabel}
              onChange={(e) => {
                setSourceLabel(e.target.value);
                setPage(1);
              }}
              className="w-full bg-tremor-surface border border-tremor-border rounded-lg px-3 py-1.5 text-slate-300 focus:outline-none focus:border-cyan-500 font-mono text-xs"
            >
              <option value="">All Provenance</option>
              <option value="both">Reconciled (Both)</option>
              <option value="usgs_only">USGS Only</option>
              <option value="emsc_only">EMSC Only</option>
            </select>
          </div>
        </form>

        <div className="flex items-center justify-between text-xs font-mono text-slate-400 pt-1">
          <span>Found <strong className="text-cyan-400">{total.toLocaleString()}</strong> events matching filters</span>
          <button
            onClick={() => {
              setSearch('');
              setMinMag('');
              setMaxMag('');
              setRegion('');
              setSourceLabel('');
              setPage(1);
              loadEvents();
            }}
            className="text-slate-400 hover:text-white underline text-[11px]"
          >
            Reset Filters
          </button>
        </div>
      </div>

      {/* Main Data Table */}
      <div className="glass-panel rounded-xl border border-tremor-border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead>
              <tr className="border-b border-tremor-border bg-tremor-surface/50 text-slate-400 text-[11px]">
                <th
                  onClick={() => {
                    setSortBy('magnitude');
                    setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
                  }}
                  className="py-3 px-4 cursor-pointer hover:text-cyan-400 select-none"
                >
                  <div className="flex items-center space-x-1">
                    <span>MAGNITUDE</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th
                  onClick={() => {
                    setSortBy('time');
                    setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
                  }}
                  className="py-3 px-4 cursor-pointer hover:text-cyan-400 select-none"
                >
                  <div className="flex items-center space-x-1">
                    <span>ORIGIN TIME (UTC)</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th className="py-3 px-4">LOCATION / REGION</th>
                <th
                  onClick={() => {
                    setSortBy('depth');
                    setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
                  }}
                  className="py-3 px-4 cursor-pointer hover:text-cyan-400 select-none"
                >
                  <div className="flex items-center space-x-1">
                    <span>DEPTH</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th className="py-3 px-4">COORDINATES</th>
                <th className="py-3 px-4">PROVENANCE</th>
                <th className="py-3 px-4">IDENTIFIER</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-tremor-border/40">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400 font-mono">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-cyan-400" />
                    Querying Neon PostgreSQL database...
                  </td>
                </tr>
              ) : events.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400 font-mono">
                    No earthquakes found matching the specified parameters.
                  </td>
                </tr>
              ) : (
                events.map((ev) => (
                  <tr
                    key={ev.id}
                    onClick={() => setSelectedEvent(ev)}
                    className="hover:bg-tremor-surface/80 cursor-pointer transition-colors group"
                  >
                    <td className="py-3 px-4 font-bold">
                      <span
                        className={`px-2 py-0.5 rounded text-xs border ${
                          ev.magnitude >= 7.0
                            ? 'text-red-400 bg-red-500/10 border-red-500/30'
                            : ev.magnitude >= 6.0
                            ? 'text-amber-400 bg-amber-500/10 border-amber-500/30'
                            : 'text-cyan-400 bg-cyan-500/10 border-cyan-500/30'
                        }`}
                      >
                        M{ev.magnitude.toFixed(1)}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-300 text-[11px]">
                      {ev.time.slice(0, 19).replace('T', ' ')}
                    </td>
                    <td className="py-3 px-4 text-white font-sans font-medium group-hover:text-cyan-300 transition-colors">
                      {ev.region || 'Unknown Region'}
                    </td>
                    <td className="py-3 px-4 text-slate-300">
                      {ev.depth.toFixed(1)} km
                      {ev.is_default_depth && (
                        <span className="ml-1 text-[10px] text-amber-400 font-mono">(10km*)</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-400 text-[11px]">
                      {ev.latitude.toFixed(2)}°, {ev.longitude.toFixed(2)}°
                    </td>
                    <td className="py-3 px-4">
                      <Badge
                        variant={
                          ev.source_label === 'both'
                            ? 'emerald'
                            : ev.source_label === 'usgs_only'
                            ? 'blue'
                            : 'amber'
                        }
                      >
                        {ev.source_label === 'both' ? 'BOTH' : ev.source_label.toUpperCase()}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 text-slate-400 text-[11px]">
                      {ev.usgs_id || ev.emsc_id || `#${ev.id}`}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        <div className="p-3 border-t border-tremor-border bg-tremor-surface/30 flex items-center justify-between text-xs font-mono">
          <div className="text-slate-400">
            Page <span className="text-white font-bold">{page}</span> of{' '}
            <span className="text-white font-bold">{totalPages}</span>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="p-1.5 rounded-lg border border-tremor-border bg-tremor-surface hover:bg-tremor-card disabled:opacity-40 disabled:pointer-events-none text-slate-300"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="p-1.5 rounded-lg border border-tremor-border bg-tremor-surface hover:bg-tremor-card disabled:opacity-40 disabled:pointer-events-none text-slate-300"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Slide-out Event Detail Drawer */}
      <EventDetailDrawer
        event={selectedEvent}
        onClose={() => setSelectedEvent(null)}
      />
    </div>
  );
};
