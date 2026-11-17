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
    <div className="space-y-6 font-sans">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#232F26]">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white font-sans flex items-center space-x-3">
            <Database className="w-7 h-7 text-[#D7FF52]" />
            <span>Earthquake Catalog Explorer</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#A1AAA1] font-mono mt-1">
            Server-side indexed queries on Neon PostgreSQL &middot; Full parameter inspection &middot; CSV Export
          </p>
        </div>

        <button
          onClick={handleExportCSV}
          className="flex items-center space-x-2 px-4 py-2 rounded-xl bg-[#D7FF52]/10 hover:bg-[#D7FF52]/20 text-[#D7FF52] border border-[#D7FF52]/30 font-mono text-xs font-bold transition-all w-fit shadow-sm"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export CSV</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="glass-panel p-5 rounded-2xl space-y-4 border border-[#232F26] bg-[#101412]/90 shadow-xl">
        <form onSubmit={handleSearchSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5 text-xs font-mono">
          {/* Keyword Search */}
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-[#A1AAA1] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search region, fault, event ID..."
              className="w-full bg-[#151A17] border border-[#232F26] rounded-xl pl-10 pr-3.5 py-2 text-white placeholder-[#68756B] focus:outline-none focus:border-[#D7FF52] font-mono text-xs"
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
              className="w-full bg-[#151A17] border border-[#232F26] rounded-xl px-3.5 py-2 text-white placeholder-[#68756B] focus:outline-none focus:border-[#D7FF52] font-mono text-xs"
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
              className="w-full bg-[#151A17] border border-[#232F26] rounded-xl px-3.5 py-2 text-[#F2F5EF] focus:outline-none focus:border-[#D7FF52] font-mono text-xs"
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
              className="w-full bg-[#151A17] border border-[#232F26] rounded-xl px-3.5 py-2 text-[#F2F5EF] focus:outline-none focus:border-[#D7FF52] font-mono text-xs"
            >
              <option value="">All Provenance</option>
              <option value="both">Reconciled (Both)</option>
              <option value="usgs_only">USGS Only</option>
              <option value="emsc_only">EMSC Only</option>
            </select>
          </div>
        </form>

        <div className="flex items-center justify-between text-xs font-mono text-[#A1AAA1] pt-1 border-t border-[#232F26]">
          <span>Found <strong className="text-[#D7FF52]">{total.toLocaleString()}</strong> events matching filters</span>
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
            className="text-[#A1AAA1] hover:text-[#D7FF52] underline text-[11px] transition-colors"
          >
            Reset Filters
          </button>
        </div>
      </div>

      {/* Main Data Table */}
      <div className="glass-panel rounded-2xl border border-[#232F26] bg-[#101412]/90 overflow-hidden shadow-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead>
              <tr className="border-b border-[#232F26] bg-[#151A17] text-[#A1AAA1] text-[10px] uppercase tracking-wider">
                <th
                  onClick={() => {
                    setSortBy('magnitude');
                    setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
                  }}
                  className="py-3.5 px-4 cursor-pointer hover:text-[#D7FF52] select-none"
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
                  className="py-3.5 px-4 cursor-pointer hover:text-[#D7FF52] select-none"
                >
                  <div className="flex items-center space-x-1">
                    <span>ORIGIN TIME (UTC)</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th className="py-3.5 px-4">LOCATION / REGION</th>
                <th
                  onClick={() => {
                    setSortBy('depth');
                    setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
                  }}
                  className="py-3.5 px-4 cursor-pointer hover:text-[#D7FF52] select-none"
                >
                  <div className="flex items-center space-x-1">
                    <span>DEPTH</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th className="py-3.5 px-4">COORDINATES</th>
                <th className="py-3.5 px-4">PROVENANCE</th>
                <th className="py-3.5 px-4">IDENTIFIER</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-[#232F26]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-16 text-center text-[#A1AAA1] font-mono">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-3 text-[#D7FF52]" />
                    Querying Neon PostgreSQL database...
                  </td>
                </tr>
              ) : events.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-16 text-center text-[#A1AAA1] font-mono">
                    No earthquakes found matching the specified parameters.
                  </td>
                </tr>
              ) : (
                events.map((ev) => (
                  <tr
                    key={ev.id}
                    onClick={() => setSelectedEvent(ev)}
                    className="hover:bg-[#151A17] cursor-pointer transition-colors group"
                  >
                    <td className="py-3 px-4 font-bold">
                      <span
                        className={`px-2 py-0.5 rounded text-xs border font-mono ${
                          ev.magnitude >= 7.0
                            ? 'text-red-400 bg-red-500/10 border-red-500/30'
                            : ev.magnitude >= 6.0
                            ? 'text-amber-400 bg-amber-500/10 border-amber-500/30'
                            : 'text-[#D7FF52] bg-[#D7FF52]/10 border-[#D7FF52]/30'
                        }`}
                      >
                        M{ev.magnitude.toFixed(1)}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-[#A1AAA1] text-[11px]">
                      {ev.time.slice(0, 19).replace('T', ' ')}
                    </td>
                    <td className="py-3 px-4 text-white font-sans font-medium group-hover:text-[#D7FF52] transition-colors">
                      {ev.region || 'Unknown Region'}
                    </td>
                    <td className="py-3 px-4 text-[#A1AAA1]">
                      {ev.depth.toFixed(1)} km
                      {ev.is_default_depth && (
                        <span className="ml-1 text-[10px] text-amber-400 font-mono">(10km*)</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-[#A1AAA1] text-[11px]">
                      {ev.latitude.toFixed(2)}°, {ev.longitude.toFixed(2)}°
                    </td>
                    <td className="py-3 px-4">
                      <Badge
                        variant={
                          ev.source_label === 'both'
                            ? 'lime'
                            : ev.source_label === 'usgs_only'
                            ? 'cyan'
                            : 'amber'
                        }
                      >
                        {ev.source_label === 'both' ? 'BOTH' : ev.source_label.toUpperCase()}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 text-[#A1AAA1] text-[11px]">
                      {ev.usgs_id || ev.emsc_id || `#${ev.id}`}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        <div className="p-4 border-t border-[#232F26] bg-[#151A17] flex items-center justify-between text-xs font-mono">
          <div className="text-[#A1AAA1]">
            Page <span className="text-white font-bold">{page}</span> of{' '}
            <span className="text-white font-bold">{totalPages}</span>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="p-2 rounded-lg border border-[#232F26] bg-[#101412] hover:bg-[#1E2621] disabled:opacity-40 disabled:pointer-events-none text-[#F2F5EF] transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="p-2 rounded-lg border border-[#232F26] bg-[#101412] hover:bg-[#1E2621] disabled:opacity-40 disabled:pointer-events-none text-[#F2F5EF] transition-colors"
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
