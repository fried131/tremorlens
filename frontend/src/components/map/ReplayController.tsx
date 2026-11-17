import React, { useEffect, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  FastForward,
  Rewind,
  Clock,
  Calendar,
  Activity,
  Zap,
} from 'lucide-react';
import { Earthquake } from '../../types';

interface ReplayControllerProps {
  events: Earthquake[];
  currentFilteredCount: number;
  totalHistoricalCount: number;
  onTimelineUpdate: (visibleEvents: Earthquake[], currentDateStr: string) => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onReset: () => void;
  playbackSpeed: number;
  onChangeSpeed: (speed: number) => void;
  startDate: string;
  endDate: string;
  onStartDateChange: (date: string) => void;
  onEndDateChange: (date: string) => void;
}

const SPEED_OPTIONS = [0.5, 1, 2, 5, 10, 25, 50, 100];

export const ReplayController: React.FC<ReplayControllerProps> = ({
  events,
  currentFilteredCount,
  totalHistoricalCount,
  onTimelineUpdate,
  isPlaying,
  onTogglePlay,
  onReset,
  playbackSpeed,
  onChangeSpeed,
  startDate,
  endDate,
  onStartDateChange,
  onEndDateChange,
}) => {
  // Current playback progress index in the sorted events array
  const [currentIndex, setCurrentIndex] = useState<number>(events.length > 0 ? events.length - 1 : 0);

  // If events list changes and not playing, set current index to latest
  useEffect(() => {
    if (!isPlaying && events.length > 0) {
      setCurrentIndex(events.length - 1);
    }
  }, [events.length, isPlaying]);

  // Current event timestamp
  const currentEvent = events[currentIndex] || events[events.length - 1] || null;
  const currentTimestamp = currentEvent?.time ? currentEvent.time.slice(0, 19).replace('T', ' ') : 'N/A';

  // Playback timer loop
  useEffect(() => {
    if (!isPlaying || events.length === 0) return;

    // Step calculation: higher speed steps multiple events per tick for smooth 60fps playback
    const stepSize = Math.max(1, Math.floor(playbackSpeed / 4));
    const intervalMs = Math.max(30, Math.floor(150 / Math.min(playbackSpeed, 20)));

    const interval = setInterval(() => {
      setCurrentIndex((prev) => {
        const next = prev + stepSize;
        if (next >= events.length) {
          onTogglePlay(); // Reached end
          return events.length - 1;
        }
        return next;
      });
    }, intervalMs);

    return () => clearInterval(interval);
  }, [isPlaying, playbackSpeed, events.length, onTogglePlay]);

  // Notify parent of timeline update
  useEffect(() => {
    if (events.length === 0) return;
    const clampedIndex = Math.min(Math.max(0, currentIndex), events.length - 1);
    const visibleEvents = events.slice(0, clampedIndex + 1);
    const dateStr = events[clampedIndex]?.time || '';
    onTimelineUpdate(visibleEvents, dateStr);
  }, [currentIndex, events, onTimelineUpdate]);

  const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const idx = Number(e.target.value);
    setCurrentIndex(idx);
  };

  const handleStepForward = () => {
    setCurrentIndex((prev) => Math.min(events.length - 1, prev + Math.max(10, Math.floor(events.length * 0.05))));
  };

  const handleStepBackward = () => {
    setCurrentIndex((prev) => Math.max(0, prev - Math.max(10, Math.floor(events.length * 0.05))));
  };

  const handleResetReplay = () => {
    setCurrentIndex(0);
    onReset();
  };

  // Approximate seismic energy released so far: E = 10^(1.5 * M + 4.8) Joules
  const approximateEnergyReleased = React.useMemo(() => {
    if (events.length === 0) return '0 J';
    const subset = events.slice(0, currentIndex + 1);
    let totalJoules = 0;
    for (let i = 0; i < subset.length; i++) {
      const m = subset[i].magnitude;
      totalJoules += Math.pow(10, 1.5 * m + 4.8);
    }
    if (totalJoules > 1e18) return `${(totalJoules / 1e18).toFixed(1)} Exajoules`;
    if (totalJoules > 1e15) return `${(totalJoules / 1e15).toFixed(1)} Petajoules`;
    if (totalJoules > 1e12) return `${(totalJoules / 1e12).toFixed(1)} Terajoules`;
    return `${(totalJoules / 1e9).toFixed(1)} Gigajoules`;
  }, [events, currentIndex]);

  return (
    <div className="glass-panel p-4 rounded-xl border border-tremor-border bg-gradient-to-b from-[#101412]/95 to-[#090C0B]/98 text-xs font-mono space-y-3">
      {/* Top Bar: Playback Date, Current Event Metrics, and Energy Release */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2.5 border-b border-white/5">
        <div className="flex items-center space-x-3">
          <div className="flex items-center space-x-2 text-tremor-lime">
            <Clock className="w-4 h-4 animate-pulse" />
            <span className="font-bold tracking-wider">HISTORICAL REPLAY</span>
          </div>
          <div className="h-4 w-[1px] bg-white/10 hidden sm:block" />
          <div className="flex items-center space-x-1.5 text-white">
            <span className="text-tremor-subtle">Replay UTC:</span>
            <span className="font-bold text-tremor-lime bg-tremor-surface px-2 py-0.5 rounded border border-tremor-border">
              {currentTimestamp}
            </span>
          </div>
        </div>

        {/* Dynamic Event & Energy Counters */}
        <div className="flex flex-wrap items-center gap-3 text-[11px]">
          <div>
            <span className="text-tremor-subtle">Events In Frame: </span>
            <span className="text-white font-bold">{(currentIndex + 1).toLocaleString()}</span>
            <span className="text-tremor-muted"> / {events.length.toLocaleString()}</span>
          </div>
          <div className="h-3 w-[1px] bg-white/10 hidden md:block" />
          <div className="hidden md:flex items-center space-x-1 text-tremor-subtle">
            <Zap className="w-3.5 h-3.5 text-amber-400" />
            <span>Energy: </span>
            <span className="text-white font-medium">{approximateEnergyReleased}</span>
          </div>
        </div>
      </div>

      {/* Main Scrubber Slider */}
      <div className="space-y-1">
        <div className="relative flex items-center">
          <input
            type="range"
            min={0}
            max={Math.max(0, events.length - 1)}
            value={currentIndex}
            onChange={handleSliderChange}
            className="w-full h-2 bg-tremor-surface rounded-lg appearance-none cursor-pointer accent-tremor-lime focus:outline-none"
          />
        </div>
        <div className="flex justify-between text-[10px] text-tremor-muted font-mono pt-0.5">
          <span>{events[0]?.time ? events[0].time.slice(0, 10) : startDate}</span>
          <span className="text-tremor-lime font-bold">
            {Math.round(((currentIndex + 1) / Math.max(1, events.length)) * 100)}% Timeline
          </span>
          <span>{events[events.length - 1]?.time ? events[events.length - 1].time.slice(0, 10) : endDate}</span>
        </div>
      </div>

      {/* Control Buttons & Speed Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        {/* Playback Transport Buttons */}
        <div className="flex items-center space-x-2">
          <button
            type="button"
            onClick={handleResetReplay}
            className="p-2 rounded-lg bg-tremor-surface hover:bg-white/10 text-tremor-subtle hover:text-white border border-tremor-border transition-colors cursor-pointer"
            title="Reset to beginning"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleStepBackward}
            className="p-2 rounded-lg bg-tremor-surface hover:bg-white/10 text-tremor-subtle hover:text-white border border-tremor-border transition-colors cursor-pointer"
            title="Step backward (5%)"
          >
            <Rewind className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onTogglePlay}
            className={`px-4 py-2 rounded-lg font-bold uppercase tracking-wider text-xs flex items-center space-x-2 transition-all cursor-pointer ${
              isPlaying
                ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40 shadow-lg shadow-rose-500/10'
                : 'bg-gradient-to-r from-tremor-lime to-tremor-green text-slate-950 shadow-md shadow-tremor-lime/20 hover:brightness-110'
            }`}
          >
            {isPlaying ? (
              <>
                <Pause className="w-3.5 h-3.5 fill-current" />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Play Replay</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleStepForward}
            className="p-2 rounded-lg bg-tremor-surface hover:bg-white/10 text-tremor-subtle hover:text-white border border-tremor-border transition-colors cursor-pointer"
            title="Step forward (5%)"
          >
            <FastForward className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Playback Speed Segmented Buttons */}
        <div className="flex items-center space-x-1 bg-tremor-surface p-1 rounded-lg border border-tremor-border overflow-x-auto">
          <span className="text-[10px] text-tremor-muted uppercase px-1.5 hidden lg:inline">Speed:</span>
          {SPEED_OPTIONS.map((spd) => (
            <button
              key={spd}
              type="button"
              onClick={() => onChangeSpeed(spd)}
              className={`px-2 py-0.5 rounded text-[10px] font-mono transition-colors cursor-pointer ${
                playbackSpeed === spd
                  ? 'bg-tremor-lime text-slate-950 font-bold'
                  : 'text-tremor-subtle hover:text-white'
              }`}
            >
              {spd}x
            </button>
          ))}
        </div>

        {/* Date Window Bounds Inputs */}
        <div className="flex items-center space-x-2 text-[11px]">
          <div className="flex items-center space-x-1.5 bg-tremor-surface px-2 py-1 rounded border border-tremor-border">
            <span className="text-tremor-muted">From:</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => onStartDateChange(e.target.value)}
              className="bg-transparent text-white focus:outline-none w-28 text-[11px]"
            />
          </div>
          <div className="flex items-center space-x-1.5 bg-tremor-surface px-2 py-1 rounded border border-tremor-border">
            <span className="text-tremor-muted">To:</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => onEndDateChange(e.target.value)}
              className="bg-transparent text-white focus:outline-none w-28 text-[11px]"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
