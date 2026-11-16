import React from 'react';
import { X, ExternalLink, Activity, Clock, MapPin, Layers, AlertTriangle, ShieldCheck } from 'lucide-react';
import { Earthquake } from '../../types';
import { Badge } from '../common/Badge';

interface EventDetailDrawerProps {
  event: Earthquake | null;
  onClose: () => void;
}

export const EventDetailDrawer: React.FC<EventDetailDrawerProps> = ({ event, onClose }) => {
  if (!event) return null;

  const mag = event.magnitude;
  const magColor =
    mag >= 7.0
      ? 'text-red-400 bg-red-500/10 border-red-500/30'
      : mag >= 6.0
      ? 'text-amber-400 bg-amber-500/10 border-amber-500/30'
      : mag >= 5.0
      ? 'text-blue-400 bg-blue-500/10 border-blue-500/30'
      : 'text-cyan-400 bg-cyan-500/10 border-cyan-500/30';

  const depthCategory =
    event.depth <= 70
      ? { label: 'Shallow Crustal (0-70 km)', variant: 'cyan' as const }
      : event.depth <= 300
      ? { label: 'Intermediate Slab (70-300 km)', variant: 'amber' as const }
      : { label: 'Deep Mantle (300-700 km)', variant: 'red' as const };

  return (
    <div className="fixed inset-y-0 right-0 w-full sm:w-96 bg-tremor-darkest/95 border-l border-tremor-border z-50 p-6 overflow-y-auto backdrop-blur-xl shadow-2xl flex flex-col justify-between">
      <div>
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-tremor-border">
          <div className="flex items-center space-x-2">
            <Activity className="w-4 h-4 text-cyan-400" />
            <span className="text-xs font-mono font-semibold uppercase tracking-wider text-slate-400">
              Earthquake Details
            </span>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-tremor-surface text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Magnitude & Title */}
        <div className="my-6">
          <div className="flex items-center space-x-4 mb-3">
            <div className={`px-4 py-2 rounded-xl border text-3xl font-mono font-black ${magColor}`}>
              M{mag.toFixed(1)}
            </div>
            <div>
              <div className="text-lg font-bold text-white font-sans leading-tight">
                {event.region || 'Unknown Region'}
              </div>
              <div className="text-xs text-slate-400 font-mono mt-0.5">
                Event ID: {event.usgs_id || event.emsc_id || `#${event.id}`}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 mt-3">
            <Badge
              variant={
                event.source_label === 'both'
                  ? 'emerald'
                  : event.source_label === 'usgs_only'
                  ? 'blue'
                  : 'amber'
              }
            >
              {event.source_label === 'both'
                ? 'RECONCILED (USGS + EMSC)'
                : event.source_label === 'usgs_only'
                ? 'USGS ONLY'
                : 'EMSC ONLY'}
            </Badge>

            <Badge variant={depthCategory.variant}>
              {depthCategory.label}
            </Badge>

            {event.is_default_depth && (
              <Badge variant="amber">
                10 km NOMINAL DEPTH
              </Badge>
            )}
          </div>
        </div>

        {/* 10km warning box */}
        {event.is_default_depth && (
          <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-300 mb-6 flex items-start space-x-2">
            <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5 text-amber-400" />
            <p>
              This earthquake hypocenter is recorded at exactly <strong>10.0 km</strong>, indicating a fixed nominal default depth assigned when depth resolution is unconstrained.
            </p>
          </div>
        )}

        {/* Spatial & Temporal Parameters */}
        <div className="space-y-4 mb-6">
          <div className="glass-panel p-3.5 rounded-lg space-y-2 text-xs font-mono">
            <div className="flex items-center justify-between text-slate-400">
              <span className="flex items-center space-x-1.5">
                <Clock className="w-3.5 h-3.5 text-cyan-400" />
                <span>Origin Time (UTC)</span>
              </span>
              <span className="text-white font-medium">{event.time}</span>
            </div>

            <div className="flex items-center justify-between text-slate-400">
              <span className="flex items-center space-x-1.5">
                <MapPin className="w-3.5 h-3.5 text-cyan-400" />
                <span>Coordinates</span>
              </span>
              <span className="text-white font-medium">
                {event.latitude.toFixed(4)}°, {event.longitude.toFixed(4)}°
              </span>
            </div>

            <div className="flex items-center justify-between text-slate-400">
              <span className="flex items-center space-x-1.5">
                <Layers className="w-3.5 h-3.5 text-cyan-400" />
                <span>Hypocentral Depth</span>
              </span>
              <span className="text-white font-medium">{event.depth.toFixed(1)} km</span>
            </div>
          </div>

          {/* Inter-Agency Agreement */}
          {event.source_label === 'both' && (
            <div className="glass-panel p-3.5 rounded-lg space-y-2.5 text-xs font-mono">
              <div className="text-[11px] font-bold text-slate-300 uppercase tracking-wider flex items-center space-x-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span>Cross-Catalogue Reconciliation</span>
              </div>

              <div className="flex justify-between text-slate-400">
                <span>Origin Time Diff (Δt):</span>
                <span className="text-emerald-400 font-bold">{event.time_diff_s?.toFixed(2)} s</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Epicenter Distance (Δdist):</span>
                <span className="text-emerald-400 font-bold">{event.dist_km?.toFixed(2)} km</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Magnitude Difference (ΔM):</span>
                <span className="text-emerald-400 font-bold">{event.mag_diff?.toFixed(2)} units</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* External Links */}
      <div className="pt-4 border-t border-tremor-border flex space-x-2">
        {event.usgs_id && (
          <a
            href={`https://earthquake.usgs.gov/earthquakes/eventpage/${event.usgs_id}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 flex items-center justify-center space-x-1.5 py-2 px-3 rounded-lg bg-tremor-surface hover:bg-tremor-card border border-tremor-border text-xs font-mono text-cyan-400 transition-colors"
          >
            <span>USGS Portal</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        )}
        {event.emsc_id && (
          <a
            href={`https://www.seismicportal.eu/event/${event.emsc_id}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 flex items-center justify-center space-x-1.5 py-2 px-3 rounded-lg bg-tremor-surface hover:bg-tremor-card border border-tremor-border text-xs font-mono text-blue-400 transition-colors"
          >
            <span>EMSC Portal</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        )}
      </div>
    </div>
  );
};
