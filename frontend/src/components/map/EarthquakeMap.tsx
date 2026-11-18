import React, { useEffect, useRef, useState, useMemo } from 'react';
import L from 'leaflet';
import {
  Layers,
  Filter,
  Search,
  Crosshair,
  Compass,
  MapPin,
  RefreshCw,
  Eye,
  EyeOff,
} from 'lucide-react';
import { Earthquake } from '../../types';

interface EarthquakeMapProps {
  events: Earthquake[];
  onSelectEvent: (event: Earthquake) => void;
  selectedEvent: Earthquake | null;
  center?: [number, number]; // [lat, lon]
  zoom?: number;
  className?: string;
  densityLimit?: number;
  onDensityChange?: (limit: number) => void;
}

const CARTO_KEY = 'cb1_5a4h_1_d1a2c4f8bbcc8025234a17ff';

const REGIONAL_PRESETS: Array<{
  name: string;
  center: [number, number];
  zoom: number;
  description: string;
}> = [
  { name: 'Global Overview', center: [20, 15], zoom: 2, description: 'Worldwide seismicity' },
  { name: 'Pakistan & Hindu Kush', center: [30.5, 69.5], zoom: 6, description: 'Chaman Fault & Pamir Deep Mantle' },
  { name: 'Pacific Ring of Fire', center: [10, 160], zoom: 3, description: 'Circum-Pacific Subduction Zone' },
  { name: 'Japan & Kuril Trench', center: [36.5, 140.0], zoom: 5, description: 'Triple Junction Megathrust' },
  { name: 'Indonesia & Sunda Arc', center: [-2.0, 118.0], zoom: 5, description: 'Indo-Australian Subduction Trench' },
  { name: 'South America (Chile/Peru)', center: [-22.0, -70.0], zoom: 4, description: 'Nazca Plate Megathrust Zone' },
  { name: 'North America (Cascadia)', center: [46.0, -125.0], zoom: 4, description: 'Juan de Fuca & San Andreas Fault' },
  { name: 'Europe & Mediterranean', center: [38.0, 24.0], zoom: 5, description: 'Aegean & Anatolian Strike-Slip Faults' },
  { name: 'Tonga & Kermadec Trench', center: [-23.0, -176.0], zoom: 5, description: 'Deep Mantle Wadati-Benioff Zone' },
];

function renderPopupHtml(ev: Earthquake): string {
  return `
    <div class="p-3 font-sans min-w-[220px]">
      <div class="flex items-center justify-between gap-2 mb-2 pb-1.5 border-b border-white/10">
        <span class="inline-flex items-center px-2 py-0.5 rounded text-xs font-mono font-bold ${
          ev.magnitude >= 7.0
            ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
            : ev.magnitude >= 5.5
            ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
            : 'bg-tremor-lime/20 text-tremor-lime border border-tremor-lime/30'
        }">
          M ${ev.magnitude.toFixed(1)}
        </span>
        <span class="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-tremor-surface text-tremor-lime border border-tremor-border">
          ${ev.source_label === 'both' ? 'RECONCILED' : ev.source_label.toUpperCase()}
        </span>
      </div>
      <div class="text-xs font-semibold text-white mb-1.5 leading-snug">
        ${ev.region || 'Unspecified Epicenter'}
      </div>
      <div class="space-y-1 text-[11px] font-mono text-tremor-subtle">
        <div class="flex justify-between">
          <span>Depth:</span>
          <span class="text-white">${ev.depth.toFixed(1)} km ${ev.is_default_depth ? '<span class="text-amber-400">(Nominal)</span>' : ''}</span>
        </div>
        <div class="flex justify-between">
          <span>Coordinates:</span>
          <span class="text-white">${ev.latitude.toFixed(2)}°, ${ev.longitude.toFixed(2)}°</span>
        </div>
        <div class="flex justify-between">
          <span>UTC Time:</span>
          <span class="text-white">${ev.time ? ev.time.replace('T', ' ').slice(0, 19) : 'N/A'}</span>
        </div>
      </div>
      <div class="mt-2.5 pt-2 border-t border-white/10 text-right">
        <span class="text-[10px] font-mono text-tremor-lime hover:underline cursor-pointer">Click marker to inspect →</span>
      </div>
    </div>
  `;
}

export const EarthquakeMap: React.FC<EarthquakeMapProps> = ({
  events,
  onSelectEvent,
  selectedEvent,
  center = [20, 15],
  zoom = 2,
  className = '',
  densityLimit,
  onDensityChange,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const canvasRendererRef = useRef<L.Canvas | null>(null);
  const tileLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);

  // Basemap & Wheel Zoom
  const [wheelZoom, setWheelZoom] = useState<boolean>(false);
  const [selectedPreset, setSelectedPreset] = useState('Global Overview');
  const [isLegendOpen, setIsLegendOpen] = useState<boolean>(true);

  // Initialize Leaflet Map with Canvas Renderer
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const canvasRenderer = L.canvas({ padding: 0.5, tolerance: 8 });
    canvasRendererRef.current = canvasRenderer;

    const map = L.map(mapContainerRef.current, {
      center: center,
      zoom: zoom,
      minZoom: 2,
      maxZoom: 18,
      zoomControl: false,
      attributionControl: true,
      worldCopyJump: true,
      preferCanvas: true,
      scrollWheelZoom: false,
    });

    const tileGroup = L.layerGroup().addTo(map);
    tileLayerGroupRef.current = tileGroup;

    // Zoom controls at top right
    L.control.zoom({ position: 'topright' }).addTo(map);

    // Tiles: Carto Dark Matter
    L.tileLayer(
      `https://{s}.basemaps.cartocdn.com/rastertiles/dark_all/{z}/{x}/{y}{r}.png?key=${CARTO_KEY}`,
      {
        attribution: '&copy; <a href="https://carto.com/">CARTO</a> &copy; OpenStreetMap',
        maxZoom: 19,
        subdomains: 'abcd',
      }
    ).addTo(tileGroup);

    const markersGroup = L.layerGroup().addTo(map);
    markersLayerRef.current = markersGroup;
    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  // Toggle Scroll Wheel Zoom
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    if (wheelZoom) {
      map.scrollWheelZoom.enable();
    } else {
      map.scrollWheelZoom.disable();
    }
  }, [wheelZoom]);

  // Render Earthquake Circle Markers on Hardware-Accelerated Canvas with Batching
  useEffect(() => {
    const markersGroup = markersLayerRef.current;
    const renderer = canvasRendererRef.current;
    if (!markersGroup || !renderer) return;

    markersGroup.clearLayers();

    if (events.length === 0) return;

    const markerBatch: L.CircleMarker[] = [];
    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      let radius = Math.max(3, (ev.magnitude - 3.8) * 3.2);

      let strokeColor = '#D7FF52';
      let fillColor = '#A8E65A';

      if (ev.magnitude >= 7.0) {
        strokeColor = '#EF4444';
        fillColor = '#F43F5E';
      } else if (ev.magnitude >= 5.5) {
        strokeColor = '#FBBF24';
        fillColor = '#F59E0B';
      }

      const isSelected = selectedEvent?.id === ev.id;
      if (isSelected) {
        radius += 4;
        strokeColor = '#FFFFFF';
      }

      const marker = L.circleMarker([ev.latitude, ev.longitude], {
        renderer: renderer,
        radius: radius,
        color: strokeColor,
        weight: isSelected ? 3 : (ev.magnitude >= 7.0 ? 2 : 1.2),
        fillColor: fillColor,
        fillOpacity: isSelected ? 0.95 : 0.82,
      });

      // Lazy popup evaluation on click - avoids thousands of DOM string allocations
      marker.bindPopup(() => renderPopupHtml(ev), { closeButton: false });
      marker.on('click', () => onSelectEvent(ev));
      markerBatch.push(marker);
    }

    const batchGroup = L.layerGroup(markerBatch);
    markersGroup.addLayer(batchGroup);
  }, [events, selectedEvent, onSelectEvent]);

  const handleSelectPreset = (presetName: string) => {
    const preset = REGIONAL_PRESETS.find((p) => p.name === presetName);
    if (!preset || !mapInstanceRef.current) return;
    setSelectedPreset(preset.name);
    mapInstanceRef.current.flyTo(preset.center, preset.zoom, { duration: 1.4 });
  };

  const handleResetMap = () => {
    if (!mapInstanceRef.current) return;
    mapInstanceRef.current.setView([20, 15], 2);
    setSelectedPreset('Global Overview');
  };

  return (
    <div className={`relative w-full h-full min-h-[340px] sm:min-h-[480px] rounded-xl overflow-hidden bg-[#090C0B] ${className}`}>
      {/* 2D Leaflet Container */}
      <div ref={mapContainerRef} className="w-full h-full" />

      {/* Top Left: Regional Presets Dropdown & Scroll Zoom */}
      <div className="absolute top-2.5 left-2.5 sm:top-4 sm:left-4 z-[400] flex flex-wrap items-center gap-1.5 sm:gap-2">
        <div className="glass-panel px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg flex items-center space-x-1.5 sm:space-x-2 text-[11px] sm:text-xs font-mono">
          <MapPin className="w-3.5 h-3.5 text-tremor-lime" />
          <select
            value={selectedPreset}
            onChange={(e) => handleSelectPreset(e.target.value)}
            className="bg-transparent text-white focus:outline-none cursor-pointer max-w-[130px] sm:max-w-none truncate"
          >
            {REGIONAL_PRESETS.map((p) => (
              <option key={p.name} value={p.name} className="bg-tremor-surface text-white">
                {p.name}
              </option>
            ))}
          </select>
        </div>

        {/* Scroll Wheel Zoom Toggle */}
        <button
          type="button"
          onClick={() => setWheelZoom(!wheelZoom)}
          className={`glass-panel px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg text-[11px] sm:text-xs font-mono transition-colors flex items-center space-x-1.5 cursor-pointer ${
            wheelZoom
              ? 'text-tremor-lime border-tremor-lime/40'
              : 'text-tremor-subtle hover:text-white'
          }`}
          title={wheelZoom ? 'Disable scroll wheel zoom (scrolls page)' : 'Enable scroll wheel zoom'}
        >
          <Crosshair className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{wheelZoom ? 'Wheel Zoom: ON' : 'Wheel Zoom: OFF'}</span>
          <span className="sm:hidden">{wheelZoom ? 'Zoom ON' : 'Zoom OFF'}</span>
        </button>
      </div>

      {/* Top Right: Reset View Button */}
      <div className="absolute top-2.5 right-2.5 sm:top-16 sm:right-3 z-[400]">
        <button
          type="button"
          onClick={handleResetMap}
          className="glass-panel p-2 rounded-lg text-tremor-subtle hover:text-tremor-lime hover:border-tremor-lime/40 transition-colors shadow-lg cursor-pointer"
          title="Reset Map to Global Center"
        >
          <Compass className="w-4 h-4" />
        </button>
      </div>

      {/* Bottom Left Legend (Desktop & Mobile with Hide/Show Toggle) */}
      {isLegendOpen ? (
        <>
          {/* Desktop full legend card */}
          <div className="hidden sm:block absolute bottom-4 left-4 z-[400] glass-panel p-3 rounded-xl border border-tremor-border text-[11px] font-mono space-y-2 max-w-[200px] bg-[#101412]/95 shadow-xl animate-in fade-in duration-200">
            <div className="text-white font-bold flex items-center justify-between">
              <div className="flex items-center space-x-1.5">
                <Compass className="w-3.5 h-3.5 text-tremor-lime" />
                <span>2D SEISMIC MAP</span>
              </div>
              <button
                type="button"
                onClick={() => setIsLegendOpen(false)}
                className="text-tremor-subtle hover:text-white p-1 rounded hover:bg-[#1E2621] transition-colors cursor-pointer"
                title="Hide legend"
              >
                <EyeOff className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="space-y-1 text-tremor-subtle">
              <div className="flex items-center space-x-2">
                <span className="w-2.5 h-2.5 rounded-full bg-tremor-lime shadow-[0_0_8px_#D7FF52]" />
                <span>M 4.5 – 5.4</span>
              </div>
              <div className="flex items-center space-x-2">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400 shadow-[0_0_8px_#FBBF24]" />
                <span>M 5.5 – 6.9</span>
              </div>
              <div className="flex items-center space-x-2">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500 shadow-[0_0_8px_#EF4444]" />
                <span>M &ge; 7.0</span>
              </div>
            </div>
          </div>

          {/* Mobile compact legend pill */}
          <div className="sm:hidden absolute bottom-2 left-2 z-[400] glass-panel px-2.5 py-1.5 rounded-lg border border-tremor-border text-[9px] font-mono flex items-center space-x-2 bg-[#101412]/95 shadow-xl animate-in fade-in duration-200">
            <span className="flex items-center space-x-1"><span className="w-1.5 h-1.5 rounded-full bg-tremor-lime" /><span className="text-[#A1AAA1]">4.5+</span></span>
            <span className="flex items-center space-x-1"><span className="w-1.5 h-1.5 rounded-full bg-amber-400" /><span className="text-[#A1AAA1]">5.5+</span></span>
            <span className="flex items-center space-x-1"><span className="w-1.5 h-1.5 rounded-full bg-rose-500" /><span className="text-[#A1AAA1]">7+</span></span>
            <button
              type="button"
              onClick={() => setIsLegendOpen(false)}
              className="text-[#A1AAA1] hover:text-white p-0.5 rounded cursor-pointer pl-1 border-l border-[#232F26]"
              title="Hide legend"
            >
              <EyeOff className="w-3 h-3" />
            </button>
          </div>
        </>
      ) : (
        /* Collapsed Legend Restore Button (Both Phone and PC) */
        <button
          type="button"
          onClick={() => setIsLegendOpen(true)}
          className="absolute bottom-2 left-2 sm:bottom-4 sm:left-4 z-[400] glass-panel px-2.5 py-1.5 rounded-xl border border-tremor-border text-[10px] sm:text-xs font-mono text-tremor-subtle hover:text-tremor-lime hover:border-tremor-lime/40 transition-all flex items-center space-x-1.5 bg-[#101412]/90 shadow-xl cursor-pointer"
          title="Show Magnitude Legend"
        >
          <Eye className="w-3.5 h-3.5 text-tremor-lime" />
          <span className="font-semibold">Legend</span>
        </button>
      )}

      {/* Bottom Right: Active Rendered Count & Density Quick Toggle */}
      <div className="absolute bottom-2 right-2 sm:bottom-4 sm:right-4 z-[400] glass-panel px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-xl border border-tremor-border text-[10px] sm:text-xs font-mono text-tremor-subtle flex items-center space-x-1.5 sm:space-x-2 bg-[#101412]/90 shadow-xl">
        <div>
          <span>Rendered: </span>
          <span className="text-tremor-lime font-bold">{events.length.toLocaleString()}</span>
          <span className="hidden sm:inline"> 2D events</span>
        </div>
        {onDensityChange && (
          <div className="flex items-center space-x-1 pl-1.5 sm:pl-2 border-l border-white/10">
            {[500, 1000, 2500, 5000].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => onDensityChange(d)}
                className={`px-1.5 py-0.5 rounded text-[10px] transition-colors cursor-pointer ${
                  densityLimit === d
                    ? 'bg-[#D7FF52] text-[#090C0B] font-bold shadow-[0_0_8px_rgba(215,255,82,0.3)]'
                    : 'text-[#A1AAA1] hover:text-white'
                }`}
                title={`Render up to ${d.toLocaleString()} 2D events`}
              >
                {d >= 1000 ? `${d / 1000}k` : d}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
