import React, { useEffect, useRef, useState, useMemo } from 'react';
import L from 'leaflet';
import {
  Play,
  Pause,
  RotateCcw,
  Layers,
  Filter,
  Search,
  Crosshair,
  Compass,
  Clock,
  Activity,
  ChevronDown,
  Info,
  MapPin,
} from 'lucide-react';
import { Earthquake } from '../../types';

interface EarthquakeMapProps {
  events: Earthquake[];
  onSelectEvent: (event: Earthquake) => void;
  selectedEvent: Earthquake | null;
  center?: [number, number]; // [lat, lon]
  zoom?: number;
  interactivePlayback?: boolean;
}

const CARTO_KEY = 'cb1_5a4h_1_d1a2c4f8bbcc8025234a17ff';
const CARTO_KEY_2 = 'cb1_5a4i_1_a0224729052542857b08f87b';

// Major tectonic fault coordinates for Ring of Fire & Oceanic Ridges
const RING_OF_FIRE_COORDS: [number, number][] = [
  [-45, -75], [-30, -71], [-15, -75], [0, -80], [15, -92],
  [20, -105], [35, -120], [50, -130], [55, -160], [52, -175],
  [52, 175], [50, 160], [40, 142], [30, 138], [15, 145],
  [0, 130], [-10, 120], [-15, 167], [-25, 178], [-40, 175],
  [-50, 165]
];

const ALPINE_HIMALAYAN_COORDS: [number, number][] = [
  [38, -10], [36, 0], [38, 15], [39, 22], [38, 30],
  [38, 45], [34, 50], [30, 65], [34, 73], [30, 80],
  [28, 90], [24, 95], [15, 98], [5, 100], [-5, 105],
  [-8, 115], [-8, 125]
];

const MID_ATLANTIC_COORDS: [number, number][] = [
  [75, 5], [65, -18], [52, -32], [35, -35], [20, -42],
  [0, -20], [-15, -13], [-30, -14], [-45, -16], [-55, -5]
];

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

export const EarthquakeMap: React.FC<EarthquakeMapProps> = ({
  events,
  onSelectEvent,
  selectedEvent,
  center = [20, 15],
  zoom = 2,
  interactivePlayback = true,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const canvasRendererRef = useRef<L.Canvas | null>(null);
  const tileLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const platesLayerRef = useRef<L.LayerGroup | null>(null);

  // Filters & Customization
  const [basemapMode, setBasemapMode] = useState<'carto' | 'esri'>('carto');
  const [wheelZoom, setWheelZoom] = useState<boolean>(false);
  const [regionSearch, setRegionSearch] = useState('');
  const [selectedPreset, setSelectedPreset] = useState('Global Overview');
  const [minMag, setMinMag] = useState<number>(4.5);
  const [depthTier, setDepthTier] = useState<'all' | 'shallow' | 'intermediate' | 'deep'>('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'both' | 'usgs_only' | 'emsc_only'>('all');
  const [colorMode, setColorMode] = useState<'depth' | 'magnitude'>('depth');
  const [showPlates, setShowPlates] = useState<boolean>(true);

  // Playback Timeline
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [replaySpeed, setReplaySpeed] = useState<number>(1);
  const [timelineIndex, setTimelineIndex] = useState<number>(0);

  // Chronologically sorted events
  const sortedEvents = useMemo(() => {
    return [...events].sort(
      (a, b) => new Date(a.time).getTime() - new Date(b.time).getTime()
    );
  }, [events]);

  // Filtered dataset
  const filteredEvents = useMemo(() => {
    let list = sortedEvents;

    if (interactivePlayback && isPlaying) {
      list = sortedEvents.slice(0, timelineIndex + 1);
    }

    return list.filter((e) => {
      if (e.magnitude < minMag) return false;

      if (depthTier === 'shallow' && e.depth > 70) return false;
      if (depthTier === 'intermediate' && (e.depth <= 70 || e.depth > 300)) return false;
      if (depthTier === 'deep' && e.depth <= 300) return false;

      if (sourceFilter !== 'all' && e.source_label !== sourceFilter) return false;

      if (regionSearch.trim()) {
        const query = regionSearch.toLowerCase();
        const reg = (e.region || '').toLowerCase();
        const uId = (e.usgs_id || '').toLowerCase();
        const eId = (e.emsc_id || '').toLowerCase();
        if (!reg.includes(query) && !uId.includes(query) && !eId.includes(query)) {
          return false;
        }
      }

      return true;
    });
  }, [sortedEvents, interactivePlayback, isPlaying, timelineIndex, minMag, depthTier, sourceFilter, regionSearch]);

  // Initialize Leaflet Map with Canvas Renderer (Hardware-Accelerated 60 FPS)
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    // Create high-performance Canvas renderer
    const canvasRenderer = L.canvas({ padding: 0.5 });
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
      scrollWheelZoom: false, // CRITICAL: Disabled by default so mouse wheel scrolls webpage freely!
    });

    const tileGroup = L.layerGroup().addTo(map);
    tileLayerGroupRef.current = tileGroup;

    // Zoom controls at top right
    L.control.zoom({ position: 'topright' }).addTo(map);

    const markersGroup = L.layerGroup().addTo(map);
    const platesGroup = L.layerGroup().addTo(map);

    markersLayerRef.current = markersGroup;
    platesLayerRef.current = platesGroup;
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

  // Switch Basemap Tiles (CARTO Dark Matter with authenticated ?key= vs Esri Dark Gray)
  useEffect(() => {
    const tileGroup = tileLayerGroupRef.current;
    if (!tileGroup) return;
    tileGroup.clearLayers();

    if (basemapMode === 'carto') {
      // CARTO Dark Matter using authenticated ?key= (NO WATERMARK!)
      L.tileLayer(
        `https://{s}.basemaps.cartocdn.com/rastertiles/dark_all/{z}/{x}/{y}{r}.png?key=${CARTO_KEY}`,
        {
          attribution: '&copy; <a href="https://carto.com/">CARTO</a> &copy; OpenStreetMap',
          subdomains: 'abcd',
          maxZoom: 19,
        }
      ).addTo(tileGroup);
    } else {
      // Esri World Dark Gray Base + Reference Labels (100% Free, Zero Key, Zero Watermarks)
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
        {
          attribution: '&copy; Esri, DeLorme, NAVTEQ',
          maxZoom: 16,
        }
      ).addTo(tileGroup);

      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
        {
          attribution: '',
          maxZoom: 16,
          opacity: 0.95,
        }
      ).addTo(tileGroup);
    }
  }, [basemapMode]);

  // Update center when preset changes or prop updates
  const centerLat = center[0];
  const centerLon = center[1];
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    map.setView([centerLat, centerLon], zoom, { animate: true });
  }, [centerLat, centerLon, zoom]);

  // Draw Tectonic Boundaries & Ring of Fire
  useEffect(() => {
    const plates = platesLayerRef.current;
    if (!plates) return;
    plates.clearLayers();

    if (!showPlates) return;

    // Circum-Pacific Belt ("Ring of Fire")
    L.polyline(RING_OF_FIRE_COORDS, {
      color: '#F59E0B',
      weight: 1.8,
      dashArray: '6, 8',
      opacity: 0.7,
    }).addTo(plates).bindTooltip('<div class="text-[11px] font-mono text-amber-300 font-semibold">Circum-Pacific Belt (Ring of Fire)</div>', {
      sticky: true,
      className: 'glass-panel text-xs',
    });

    // Alpine-Himalayan Belt (Includes Pakistan collision front)
    L.polyline(ALPINE_HIMALAYAN_COORDS, {
      color: '#EF4444',
      weight: 1.8,
      dashArray: '5, 6',
      opacity: 0.7,
    }).addTo(plates).bindTooltip('<div class="text-[11px] font-mono text-rose-300 font-semibold">Alpine-Himalayan Orogenic Belt</div>', {
      sticky: true,
      className: 'glass-panel text-xs',
    });

    // Mid-Atlantic Ridge
    L.polyline(MID_ATLANTIC_COORDS, {
      color: '#38BDF8',
      weight: 1.5,
      dashArray: '4, 8',
      opacity: 0.6,
    }).addTo(plates).bindTooltip('<div class="text-[11px] font-mono text-sky-300 font-semibold">Mid-Atlantic Ridge Divergent Boundary</div>', {
      sticky: true,
      className: 'glass-panel text-xs',
    });
  }, [showPlates]);

  // Render Earthquake Epicenter Markers on Single Shared Canvas Buffer (Silky 60 FPS)
  useEffect(() => {
    const markersGroup = markersLayerRef.current;
    if (!markersGroup) return;
    markersGroup.clearLayers();

    const renderer = canvasRendererRef.current || undefined;

    filteredEvents.forEach((ev) => {
      let radius = 3.2;
      if (ev.magnitude >= 7.0) radius = 8.5;
      else if (ev.magnitude >= 6.0) radius = 5.8;
      else if (ev.magnitude >= 5.0) radius = 4.2;

      let strokeColor = '#38BDF8';
      let fillColor = '#38BDF8';

      if (colorMode === 'depth') {
        if (ev.depth > 300) {
          strokeColor = '#A855F7';
          fillColor = '#C084FC';
        } else if (ev.depth > 70) {
          strokeColor = '#F59E0B';
          fillColor = '#FBBF24';
        } else {
          strokeColor = '#06B6D4';
          fillColor = '#22D3EE';
        }
      } else {
        if (ev.magnitude >= 7.0) {
          strokeColor = '#F43F5E';
          fillColor = '#E11D48';
        } else if (ev.magnitude >= 6.0) {
          strokeColor = '#FB923C';
          fillColor = '#EA580C';
        } else {
          strokeColor = '#38BDF8';
          fillColor = '#0284C7';
        }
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

      const popupHtml = `
        <div class="p-3 font-sans min-w-[220px]">
          <div class="flex items-center justify-between gap-2 mb-2 pb-1.5 border-b border-white/10">
            <span class="inline-flex items-center px-2 py-0.5 rounded text-xs font-mono font-bold ${
              ev.magnitude >= 7.0 ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30' :
              ev.magnitude >= 6.0 ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' :
              'bg-sky-500/20 text-sky-300 border border-sky-500/30'
            }">
              M ${ev.magnitude.toFixed(1)}
            </span>
            <span class="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded ${
              ev.source_label === 'both' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-slate-700/50 text-slate-300'
            }">
              ${ev.source_label === 'both' ? 'RECONCILED' : ev.source_label.toUpperCase()}
            </span>
          </div>
          <div class="text-xs font-semibold text-white mb-1.5 leading-snug">
            ${ev.region || 'Unspecified Epicenter'}
          </div>
          <div class="space-y-1 text-[11px] font-mono text-slate-300">
            <div class="flex justify-between">
              <span class="text-slate-400">Depth:</span>
              <span class="text-white">${ev.depth.toFixed(1)} km ${ev.is_default_depth ? '<span class="text-amber-400">(Nominal)</span>' : ''}</span>
            </div>
            <div class="flex justify-between">
              <span class="text-slate-400">Coordinates:</span>
              <span>${ev.latitude.toFixed(2)}°, ${ev.longitude.toFixed(2)}°</span>
            </div>
            <div class="flex justify-between">
              <span class="text-slate-400">UTC Time:</span>
              <span>${ev.time ? ev.time.replace('T', ' ').slice(0, 19) : 'N/A'}</span>
            </div>
          </div>
          <div class="mt-2.5 pt-2 border-t border-white/10 text-right">
            <span class="text-[10px] font-mono text-sky-400 hover:underline cursor-pointer">Click marker to inspect →</span>
          </div>
        </div>
      `;

      marker.bindPopup(popupHtml, { closeButton: false });
      marker.on('click', () => onSelectEvent(ev));
      marker.addTo(markersGroup);
    });
  }, [filteredEvents, colorMode, selectedEvent, onSelectEvent]);

  // Timeline Animation Loop
  useEffect(() => {
    if (!isPlaying || sortedEvents.length === 0) return;
    const interval = setInterval(() => {
      setTimelineIndex((prev) => {
        if (prev >= sortedEvents.length - 1) {
          setIsPlaying(false);
          return 0;
        }
        return prev + 1;
      });
    }, 150 / replaySpeed);
    return () => clearInterval(interval);
  }, [isPlaying, replaySpeed, sortedEvents.length]);

  const handleSelectPreset = (presetName: string) => {
    const preset = REGIONAL_PRESETS.find((p) => p.name === presetName);
    if (!preset || !mapInstanceRef.current) return;
    setSelectedPreset(preset.name);
    mapInstanceRef.current.flyTo(preset.center, preset.zoom, { duration: 1.4 });
  };

  const handleResetMap = () => {
    if (!mapInstanceRef.current) return;
    setSelectedPreset('Global Overview');
    setRegionSearch('');
    setMinMag(4.5);
    setDepthTier('all');
    setSourceFilter('all');
    mapInstanceRef.current.flyTo([20, 15], 2, { duration: 1.0 });
  };

  return (
    <div id="live-map-section" className="relative w-full h-[520px] lg:h-[600px] rounded-xl overflow-hidden glass-panel border border-white/10 flex flex-col">
      {/* Top Controls & Multi-Filter Bar */}
      <div className="z-10 p-3 bg-tremor-darkest/95 backdrop-blur-md border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
        {/* Left: Regional Focus & Search */}
        <div className="flex items-center space-x-2 flex-1 min-w-[300px]">
          <div className="relative min-w-[200px]">
            <select
              value={selectedPreset}
              onChange={(e) => handleSelectPreset(e.target.value)}
              className="w-full bg-tremor-surface/90 border border-white/10 rounded-lg px-3 py-1.5 text-xs font-mono text-white focus:outline-none focus:border-amber-400 transition-colors pr-8 appearance-none cursor-pointer"
            >
              {REGIONAL_PRESETS.map((preset) => (
                <option key={preset.name} value={preset.name} className="bg-tremor-surface text-white">
                  {preset.name}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          <div className="relative flex-1 max-w-xs">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Filter country / ocean / place..."
              value={regionSearch}
              onChange={(e) => setRegionSearch(e.target.value)}
              className="w-full bg-tremor-surface/90 border border-white/10 rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400 font-mono transition-colors"
            />
          </div>
        </div>

        {/* Right: Basemap Switcher & Quick Filters */}
        <div className="flex items-center space-x-2 text-xs">
          {/* Basemap Provider Switcher (CARTO vs ESRI) */}
          <div className="flex items-center bg-tremor-surface/90 rounded-lg p-0.5 border border-white/10 font-mono text-[11px]">
            <button
              onClick={() => setBasemapMode('carto')}
              className={`px-2 py-1 rounded transition-colors ${
                basemapMode === 'carto'
                  ? 'bg-amber-400 text-slate-950 font-bold shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
              title="CARTO Dark Matter with authenticated API Key"
            >
              CARTO HD
            </button>
            <button
              onClick={() => setBasemapMode('esri')}
              className={`px-2 py-1 rounded transition-colors ${
                basemapMode === 'esri'
                  ? 'bg-amber-400 text-slate-950 font-bold shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
              title="Esri World Dark Gray Canvas"
            >
              Esri Dark
            </button>
          </div>

          {/* Magnitude Filter Pills */}
          <div className="hidden sm:flex items-center bg-tremor-surface/80 rounded-lg p-0.5 border border-white/10 font-mono">
            {[4.5, 5.0, 6.0, 7.0].map((m) => (
              <button
                key={m}
                onClick={() => setMinMag(m)}
                className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-all ${
                  minMag === m ? 'bg-sky-500 text-slate-950 shadow' : 'text-slate-400 hover:text-white'
                }`}
              >
                M≥{m}
              </button>
            ))}
          </div>

          {/* Depth Tier Filter */}
          <select
            value={depthTier}
            onChange={(e) => setDepthTier(e.target.value as any)}
            className="bg-tremor-surface/90 border border-white/10 rounded-lg px-2.5 py-1.5 text-[11px] font-mono text-slate-300 focus:outline-none focus:border-amber-400 cursor-pointer"
          >
            <option value="all">All Depths</option>
            <option value="shallow">Shallow (≤70km)</option>
            <option value="intermediate">Interm (70-300km)</option>
            <option value="deep">Deep Mantle (&gt;300km)</option>
          </select>

          {/* Tectonic Plates Toggle */}
          <button
            onClick={() => setShowPlates(!showPlates)}
            className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-mono transition-colors flex items-center space-x-1.5 ${
              showPlates
                ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                : 'bg-tremor-surface border-white/10 text-slate-400 hover:text-white'
            }`}
            title="Toggle Ring of Fire & Tectonic Boundaries"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Plates: {showPlates ? 'ON' : 'OFF'}</span>
          </button>

          {/* Wheel Zoom Toggle (Keeps page scrolling free) */}
          <button
            onClick={() => setWheelZoom(!wheelZoom)}
            className={`px-2 py-1.5 rounded-lg border text-[11px] font-mono transition-colors flex items-center space-x-1 ${
              wheelZoom
                ? 'bg-sky-500/20 border-sky-500/40 text-sky-300'
                : 'bg-tremor-surface border-white/10 text-slate-400 hover:text-white'
            }`}
            title={wheelZoom ? "Mouse wheel zooms map" : "Mouse wheel scrolls the page freely"}
          >
            <span>Zoom: {wheelZoom ? 'WHEEL ON' : 'WHEEL OFF'}</span>
          </button>

          {/* Reset View */}
          <button
            onClick={handleResetMap}
            className="p-1.5 rounded-lg bg-tremor-surface border border-white/10 text-slate-400 hover:text-white hover:border-white/20 transition-colors"
            title="Reset Map to Global View"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main Map Viewport */}
      <div className="relative flex-1 w-full h-full min-h-0 bg-[#080C14]">
        <div ref={mapContainerRef} className="w-full h-full" />

        {/* Floating Map Legend (Bottom-Left) */}
        <div className="absolute bottom-16 left-4 z-[400] glass-panel rounded-lg p-3 text-xs space-y-2 pointer-events-auto border border-white/10 max-w-[240px]">
          <div className="flex items-center justify-between text-[11px] font-mono font-semibold text-slate-300 border-b border-white/10 pb-1">
            <span className="flex items-center space-x-1.5">
              <Compass className="w-3.5 h-3.5 text-amber-400" />
              <span>HYPOCENTER DEPTH</span>
            </span>
            <button
              onClick={() => setColorMode(colorMode === 'depth' ? 'magnitude' : 'depth')}
              className="text-[10px] text-amber-400 hover:underline uppercase"
            >
              Mode: {colorMode}
            </button>
          </div>

          <div className="space-y-1.5 text-[11px] font-mono">
            <div className="flex items-center justify-between">
              <span className="flex items-center space-x-2">
                <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 inline-block shadow-sm shadow-cyan-400/50" />
                <span className="text-slate-300">Shallow Crust</span>
              </span>
              <span className="text-slate-400">≤ 70 km</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center space-x-2">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block shadow-sm shadow-amber-400/50" />
                <span className="text-slate-300">Intermediate</span>
              </span>
              <span className="text-slate-400">70–300 km</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center space-x-2">
                <span className="w-2.5 h-2.5 rounded-full bg-purple-400 inline-block shadow-sm shadow-purple-400/50" />
                <span className="text-slate-300">Deep Slab</span>
              </span>
              <span className="text-slate-400">&gt; 300 km</span>
            </div>
          </div>

          <div className="pt-2 border-t border-white/10 text-[10px] text-slate-400 flex items-center justify-between">
            <span>Canvas GPU Accel: 60 FPS</span>
            <span className="text-amber-400 font-mono">--- Faults</span>
          </div>
        </div>

        {/* Live Map Counter Badge (Top-Left) */}
        <div className="absolute top-3 left-3 z-[400] glass-panel px-3 py-1.5 rounded-lg border border-white/10 flex items-center space-x-2">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-xs font-mono font-medium text-slate-200">
            {filteredEvents.length} <span className="text-slate-400">events displayed</span>
          </span>
          {filteredEvents.length < events.length && (
            <span className="text-[10px] font-mono text-amber-400">
              (of {events.length} total)
            </span>
          )}
        </div>
      </div>

      {/* Historical Seismic Replay Timeline Slider (Bottom Bar) */}
      {interactivePlayback && sortedEvents.length > 0 && (
        <div className="z-10 p-3 bg-tremor-darkest/95 backdrop-blur-md border-t border-white/10 flex items-center justify-between gap-4">
          <div className="flex items-center space-x-3">
            <button
              onClick={() => setIsPlaying(!isPlaying)}
              className={`p-2 rounded-lg font-mono text-xs font-bold transition-all flex items-center space-x-1.5 ${
                isPlaying
                  ? 'bg-rose-500 text-slate-950 shadow-lg shadow-rose-500/20'
                  : 'bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-lg shadow-amber-400/20'
              }`}
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
              <span>{isPlaying ? 'PAUSE' : 'REPLAY'}</span>
            </button>

            <button
              onClick={() => setReplaySpeed(replaySpeed === 1 ? 2 : replaySpeed === 2 ? 5 : 1)}
              className="px-2 py-1 rounded bg-tremor-surface border border-white/10 text-[11px] font-mono text-slate-300 hover:text-white"
            >
              {replaySpeed}x
            </button>
          </div>

          <div className="flex-1 flex items-center space-x-3 max-w-xl">
            <input
              type="range"
              min="0"
              max={Math.max(sortedEvents.length - 1, 0)}
              value={isPlaying ? timelineIndex : sortedEvents.length - 1}
              onChange={(e) => {
                setIsPlaying(false);
                setTimelineIndex(Number(e.target.value));
              }}
              className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-amber-400"
            />
          </div>

          <div className="text-right min-w-[140px] text-xs font-mono text-slate-300">
            <span className="text-amber-400 font-bold">
              {sortedEvents[timelineIndex]?.time
                ? sortedEvents[timelineIndex].time.slice(0, 10)
                : 'Current'}
            </span>
            <span className="text-slate-500 text-[10px] block">
              {isPlaying ? `Event ${timelineIndex + 1} of ${sortedEvents.length}` : 'All Reconciled Quakes'}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
