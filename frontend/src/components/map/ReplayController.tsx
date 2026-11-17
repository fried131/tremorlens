import React, { useEffect, useState, useMemo, useRef, useCallback } from 'react';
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
  onTimelineUpdate: (visibleEvents: Earthquake[], currentDateStr: string, visibleCount: number) => void;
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
  // 1. Chronologically sort events (oldest -> newest) for true historical progression
  const sortedEvents = useMemo(() => {
    return [...events].sort((a, b) => new Date(a.time).getTime() - new Date(b.time).getTime());
  }, [events]);

  // Current playback progress index (0 = earliest event, sortedEvents.length - 1 = latest event)
  const [currentIndex, setCurrentIndex] = useState<number>(sortedEvents.length > 0 ? sortedEvents.length - 1 : 0);
  const currentIndexRef = useRef(currentIndex);
  currentIndexRef.current = currentIndex;

  // Pre-calculate cumulative energy prefix sum for instantaneous O(1) energy lookup
  const energyPrefixSums = useMemo(() => {
    const prefix = new Float64Array(sortedEvents.length);
    let sum = 0;
    for (let i = 0; i < sortedEvents.length; i++) {
      sum += Math.pow(10, 1.5 * sortedEvents[i].magnitude + 4.8);
      prefix[i] = sum;
    }
    return prefix;
  }, [sortedEvents]);

  // If events list changes and not playing, set current index to latest
  useEffect(() => {
    if (!isPlaying && sortedEvents.length > 0) {
      setCurrentIndex(sortedEvents.length - 1);
    }
  }, [sortedEvents.length, isPlaying]);

  // Current event timestamp
  const currentEvent = sortedEvents[currentIndex] || sortedEvents[sortedEvents.length - 1] || null;
  const currentTimestamp = currentEvent?.time ? currentEvent.time.slice(0, 19).replace('T', ' ') + ' UTC' : 'N/A';

  // High-performance RAF playback loop
  useEffect(() => {
    if (!isPlaying || sortedEvents.length === 0) return;

    let animId: number;
    let lastTime = performance.now();
    let accumulatedFraction = 0;

    const tick = (now: number) => {
      const deltaSec = (now - lastTime) / 1000;
      lastTime = now;

      // Base rate: 10 events per second at 1x speed
      const eventsPerSec = 8 * playbackSpeed;
      accumulatedFraction += deltaSec * eventsPerSec;

      if (accumulatedFraction >= 1) {
        const step = Math.floor(accumulatedFraction);
        accumulatedFraction -= step;

        const next = currentIndexRef.current + step;
        if (next >= sortedEvents.length - 1) {
          setCurrentIndex(sortedEvents.length - 1);
          onTogglePlay();
          return;
        } else {
          setCurrentIndex(next);
        }
      }

      animId = requestAnimationFrame(tick);
    };

    animId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animId);
  }, [isPlaying, playbackSpeed, sortedEvents.length, onTogglePlay]);

  // Notify parent with visible slice and count
  useEffect(() => {
    if (sortedEvents.length === 0) return;
    const clampedIndex = Math.min(Math.max(0, currentIndex), sortedEvents.length - 1);
    const visibleCount = clampedIndex + 1;
    const visibleSlice = sortedEvents.slice(0, visibleCount);
    const dateStr = sortedEvents[clampedIndex]?.time || '';
    onTimelineUpdate(visibleSlice, dateStr, visibleCount);
  }, [currentIndex, sortedEvents, onTimelineUpdate]);

  const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const idx = Number(e.target.value);
    setCurrentIndex(idx);
  };

  const handleStepForward = () => {
    setCurrentIndex((prev) => Math.min(sortedEvents.length - 1, prev + Math.max(5, Math.floor(sortedEvents.length * 0.05))));
  };

  const handleStepBackward = () => {
    setCurrentIndex((prev) => Math.max(0, prev - Math.max(5, Math.floor(sortedEvents.length * 0.05))));
  };

  const handleResetReplay = () => {
    setCurrentIndex(0);
    onReset();
  };

  // Instantaneous O(1) energy formatted string
  const formattedEnergy = useMemo(() => {
    if (sortedEvents.length === 0 || currentIndex < 0) return '0 Joules';
    const totalJoules = energyPrefixSums[currentIndex] || 0;
    if (totalJoules > 1e18) return `${(totalJoules / 1e18).toFixed(2)} Exajoules`;
    if (totalJoules > 1e15) return `${(totalJoules / 1e15).toFixed(2)} Petajoules`;
    if (totalJoules > 1e12) return `${(totalJoules / 1e12).toFixed(2)} Terajoules`;
    return `${(totalJoules / 1e9).toFixed(2)} Gigajoules`;
  }, [energyPrefixSums, currentIndex, sortedEvents.length]);

  const progressPercent = sortedEvents.length > 0 ? ((currentIndex + 1) / sortedEvents.length) * 100 : 100;

  return (
    <div className="glass-panel p-4 rounded-2xl border border-[#232F26] bg-[#101412]/95 text-xs font-mono space-y-3.5 shadow-2xl">
      {/* Top Bar: Playback Date, Current Event Metrics, and Energy Release */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#232F26]">
        <div className="flex items-center space-x-3">
          <div className="flex items-center space-x-2 text-[#D7FF52]">
            <Clock className="w-4 h-4 animate-pulse" />
            <span className="font-bold tracking-wider">HISTORICAL REPLAY</span>
          </div>
          <div className="h-4 w-[1px] bg-[#232F26] hidden sm:block" />
          <div className="flex items-center space-x-2 text-white">
            <span className="text-[#A1AAA1]">Event Timestamp:</span>
            <span className="font-bold text-[#D7FF52] bg-[#151A17] px-2.5 py-1 rounded-lg border border-[#232F26]">
              {currentTimestamp}
            </span>
          </div>
        </div>

        {/* Live Replay Energy Accumulation Counter */}
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-1.5 text-[#F2F5EF]">
            <Zap className="w-3.5 h-3.5 text-[#D7FF52]" />
            <span className="text-[#A1AAA1]">Cumulative Energy:</span>
            <span className="font-bold text-[#D7FF52]">{formattedEnergy}</span>
          </div>

          <div className="text-[#A1AAA1]">
            <span>Events: </span>
            <span className="text-white font-bold">{Math.min(currentIndex + 1, sortedEvents.length)}</span>
            <span> / {sortedEvents.length}</span>
          </div>
        </div>
      </div>

      {/* Middle Bar: Interactive Time Scrubber Slider */}
      <div className="space-y-1.5">
        <div className="flex justify-between text-[11px] text-[#A1AAA1]">
          <span>{sortedEvents[0]?.time?.slice(0, 10) || startDate} (Earliest)</span>
          <span className="text-[#D7FF52] font-bold">
            {progressPercent.toFixed(1)}% of Catalog Replayed
          </span>
          <span>{sortedEvents[sortedEvents.length - 1]?.time?.slice(0, 10) || endDate} (Latest)</span>
        </div>

        <input
          type="range"
          min={0}
          max={Math.max(0, sortedEvents.length - 1)}
          value={currentIndex}
          onChange={handleSliderChange}
          className="w-full h-2 bg-[#151A17] rounded-lg appearance-none cursor-pointer accent-[#D7FF52] border border-[#232F26]"
        />
      </div>

      {/* Bottom Transport Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        {/* Playback Action Buttons */}
        <div className="flex items-center space-x-2">
          {/* Reset / Rewind to Start */}
          <button
            type="button"
            onClick={handleResetReplay}
            className="p-2 rounded-xl bg-[#151A17] hover:bg-[#1E2621] border border-[#232F26] text-[#A1AAA1] hover:text-white transition-all cursor-pointer"
            title="Reset to Earliest Recorded Event"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          {/* Step Backward */}
          <button
            type="button"
            onClick={handleStepBackward}
            className="p-2 rounded-xl bg-[#151A17] hover:bg-[#1E2621] border border-[#232F26] text-[#A1AAA1] hover:text-white transition-all cursor-pointer"
            title="Step Backward (5%)"
          >
            <Rewind className="w-3.5 h-3.5" />
          </button>

          {/* PLAY / PAUSE BUTTON */}
          <button
            type="button"
            onClick={onTogglePlay}
            className={`px-4 py-2 rounded-xl font-bold flex items-center space-x-2 transition-all cursor-pointer ${
              isPlaying
                ? 'bg-amber-400 hover:bg-amber-300 text-[#090C0B] shadow-[0_0_12px_rgba(251,191,36,0.3)]'
                : 'bg-[#D7FF52] hover:bg-[#E5FF7F] text-[#090C0B] shadow-[0_0_15px_rgba(215,255,82,0.3)]'
            }`}
          >
            {isPlaying ? (
              <>
                <Pause className="w-4 h-4 fill-current" />
                <span>PAUSE</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4 fill-current" />
                <span>PLAY REPLAY</span>
              </>
            )}
          </button>

          {/* Step Forward */}
          <button
            type="button"
            onClick={handleStepForward}
            className="p-2 rounded-xl bg-[#151A17] hover:bg-[#1E2621] border border-[#232F26] text-[#A1AAA1] hover:text-white transition-all cursor-pointer"
            title="Step Forward (5%)"
          >
            <FastForward className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Speed Controls Selector */}
        <div className="flex items-center space-x-1 bg-[#151A17] p-1 rounded-xl border border-[#232F26]">
          <span className="text-[#A1AAA1] text-[10px] uppercase px-2">Speed:</span>
          {SPEED_OPTIONS.map((speed) => (
            <button
              key={speed}
              type="button"
              onClick={() => onChangeSpeed(speed)}
              className={`px-2 py-1 rounded-lg text-[11px] transition-all cursor-pointer ${
                playbackSpeed === speed
                  ? 'bg-[#D7FF52] text-[#090C0B] font-bold shadow-[0_0_8px_rgba(215,255,82,0.3)]'
                  : 'text-[#A1AAA1] hover:text-white'
              }`}
            >
              {speed}x
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
