import React from 'react';
import { createPortal } from 'react-dom';
import { X, ExternalLink, Activity, Clock, Layers, AlertTriangle, ShieldCheck, Compass } from 'lucide-react';
import { Earthquake } from '../../types';
import { Badge } from '../common/Badge';

interface EventDetailDrawerProps {
  event: Earthquake | null;
  onClose: () => void;
}

export const EventDetailDrawer: React.FC<EventDetailDrawerProps> = ({ event, onClose }) => {
  if (!event || typeof document === 'undefined') return null;

  const mag = event.magnitude;
  const magColor =
    mag >= 7.0
      ? 'text-red-400 bg-red-500/10 border-red-500/30 shadow-[0_0_15px_rgba(239,68,68,0.2)]'
      : mag >= 6.0
      ? 'text-amber-400 bg-amber-500/10 border-amber-500/30 shadow-[0_0_15px_rgba(245,158,11,0.2)]'
      : mag >= 5.5
      ? 'text-yellow-300 bg-yellow-500/10 border-yellow-500/30'
      : 'text-[#D7FF52] bg-[#D7FF52]/10 border-[#D7FF52]/30 shadow-[0_0_15px_rgba(215,255,82,0.15)]';

  const depthCategory =
    event.depth <= 70
      ? { label: 'Shallow (0-70 km)', variant: 'lime' as const }
      : event.depth <= 300
      ? { label: 'Intermediate (70-300 km)', variant: 'amber' as const }
      : { label: 'Deep Mantle (300-700 km)', variant: 'red' as const };

  return createPortal(
    <div style={{ position: 'relative', zIndex: 99999 }}>
      {/* Dimmed backdrop - sits above maps, controls, and canvas */}
      <div
        onClick={onClose}
        style={{ zIndex: 99998 }}
        className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity animate-in fade-in duration-200 cursor-pointer"
      />

      {/* Drawer Container - guaranteed to render on top of all maps, controls, and headers */}
      <div
        style={{ zIndex: 99999 }}
        className="fixed inset-y-0 right-0 w-full sm:w-[420px] bg-[#0D120F] border-l border-[#232F26] p-6 overflow-y-auto backdrop-blur-2xl shadow-2xl flex flex-col justify-between text-[#F2F5EF] animate-in slide-in-from-right duration-300"
      >
        <div>
          {/* Header */}
          <div className="flex items-center justify-between pb-4 border-b border-[#232F26]">
            <div className="flex items-center space-x-2.5">
              <div className="w-6 h-6 rounded bg-[#D7FF52]/10 border border-[#D7FF52]/30 flex items-center justify-center">
                <Activity className="w-3.5 h-3.5 text-[#D7FF52]" />
              </div>
              <span className="text-xs font-mono font-bold uppercase tracking-wider text-[#A1AAA1]">
                Event Telemetry
              </span>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg bg-[#151A17] hover:bg-[#1E2621] border border-[#232F26] text-[#A1AAA1] hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Magnitude & Title */}
          <div className="my-6">
            <div className="flex items-center space-x-4 mb-4">
              <div className={`px-4 py-2.5 rounded-xl border text-3xl font-mono font-black ${magColor}`}>
                M{mag.toFixed(1)}
              </div>
              <div>
                <div className="text-lg font-bold text-white font-sans leading-tight">
                  {event.region || 'Global Seismicity Zone'}
                </div>
                <div className="text-xs text-[#A1AAA1] font-mono mt-1">
                  Event ID: {event.usgs_id || event.emsc_id || `#${event.id}`}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Badge
                variant={
                  event.source_label === 'both'
                    ? 'lime'
                    : event.source_label === 'usgs_only'
                    ? 'cyan'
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
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 mb-6 flex items-start space-x-2.5">
              <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5 text-amber-400" />
              <p>
                Hypocenter at <strong>10.0 km</strong>: default nominal depth assigned due to limited local station data.
              </p>
            </div>
          )}

          {/* Spatial & Temporal Parameters */}
          <div className="space-y-4 mb-6">
            <div className="glass-panel p-4 rounded-xl space-y-3 text-xs font-mono border border-[#232F26]">
              <div className="flex items-center justify-between text-[#A1AAA1]">
                <span className="flex items-center space-x-2">
                  <Clock className="w-3.5 h-3.5 text-[#D7FF52]" />
                  <span>Origin Time (UTC)</span>
                </span>
                <span className="text-white font-medium">{event.time}</span>
              </div>

              <div className="flex items-center justify-between text-[#A1AAA1]">
                <span className="flex items-center space-x-2">
                  <Compass className="w-3.5 h-3.5 text-[#00C6C8]" />
                  <span>Coordinates</span>
                </span>
                <span className="text-white font-medium">
                  {event.latitude.toFixed(4)}°, {event.longitude.toFixed(4)}°
                </span>
              </div>

              <div className="flex items-center justify-between text-[#A1AAA1]">
                <span className="flex items-center space-x-2">
                  <Layers className="w-3.5 h-3.5 text-[#A8E65A]" />
                  <span>Hypocentral Depth</span>
                </span>
                <span className="text-white font-medium">{event.depth.toFixed(1)} km</span>
              </div>
            </div>

            {/* Inter-Agency Agreement */}
            {event.source_label === 'both' && (
              <div className="glass-panel p-4 rounded-xl space-y-2.5 text-xs font-mono border border-[#232F26]">
                <div className="text-[11px] font-bold text-[#A8E65A] uppercase tracking-wider flex items-center space-x-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#D7FF52]" />
                  <span>Cross-Catalogue Reconciliation</span>
                </div>

                <div className="flex justify-between text-[#A1AAA1]">
                  <span>Origin Time Diff (Δt):</span>
                  <span className="text-[#D7FF52] font-bold">{event.time_diff_s?.toFixed(2)} s</span>
                </div>
                <div className="flex justify-between text-[#A1AAA1]">
                  <span>Epicenter Distance (Δdist):</span>
                  <span className="text-[#D7FF52] font-bold">{event.dist_km?.toFixed(2)} km</span>
                </div>
                <div className="flex justify-between text-[#A1AAA1]">
                  <span>Magnitude Difference (ΔM):</span>
                  <span className="text-[#D7FF52] font-bold">{event.mag_diff?.toFixed(2)} units</span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* External Links */}
        <div className="pt-4 border-t border-[#232F26] flex space-x-2.5">
          {event.usgs_id && (
            <a
              href={`https://earthquake.usgs.gov/earthquakes/eventpage/${event.usgs_id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 flex items-center justify-center space-x-1.5 py-2.5 px-3 rounded-lg bg-[#151A17] hover:bg-[#1E2621] border border-[#232F26] hover:border-[#D7FF52]/40 text-xs font-mono text-[#D7FF52] transition-colors"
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
              className="flex-1 flex items-center justify-center space-x-1.5 py-2.5 px-3 rounded-lg bg-[#151A17] hover:bg-[#1E2621] border border-[#232F26] hover:border-[#00C6C8]/40 text-xs font-mono text-[#00C6C8] transition-colors"
            >
              <span>EMSC Portal</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
