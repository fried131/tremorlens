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
  Layers,
  ChevronRight,
  Filter,
  Sparkles,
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

// Absolute historical boundaries (1996-01-01 to Today)
const TIMELINE_MIN_STR = '1996-01-01';
const TIMELINE_MAX_STR = new Date().toISOString().slice(0, 10);
const TIMELINE_MIN_MS = new Date('1996-01-01T00:00:00Z').getTime();
const TIMELINE_MAX_MS = new Date().getTime();
const TOTAL_SPAN_MS = Math.max(1, TIMELINE_MAX_MS - TIMELINE_MIN_MS);

// Helper functions for continuous percentage <-> date string mapping
function dateToPercent(dateStr: string): number {
  if (!dateStr) return 0;
  const t = new Date(dateStr + (dateStr.length === 10 ? 'T00:00:00Z' : '')).getTime();
  if (isNaN(t)) return 0;
  return Math.max(0, Math.min(100, ((t - TIMELINE_MIN_MS) / TOTAL_SPAN_MS) * 100));
}

function percentToDate(pct: number): string {
  const clamped = Math.max(0, Math.min(100, pct));
  const t = TIMELINE_MIN_MS + (clamped / 100) * TOTAL_SPAN_MS;
  return new Date(t).toISOString().slice(0, 10);
}

// Milestone years for track marks
const MILESTONE_YEARS = [1996, 2000, 2004, 2008, 2012, 2016, 2020, 2024, 2026];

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

  // When events dataset changes (e.g. initial load or new window filter), default current index to latest
  const prevEventsLengthRef = useRef(sortedEvents.length);
  useEffect(() => {
    if (sortedEvents.length !== prevEventsLengthRef.current) {
      prevEventsLengthRef.current = sortedEvents.length;
      if (!isPlaying) {
        setCurrentIndex(sortedEvents.length > 0 ? sortedEvents.length - 1 : 0);
      }
    }
  }, [sortedEvents.length, isPlaying]);

  // Toggle Play / Pause with automatic rewind to start if at the end of the timeline
  const handlePlayToggle = () => {
    if (!isPlaying) {
      if (currentIndex >= sortedEvents.length - 1) {
        setCurrentIndex(0);
        currentIndexRef.current = 0;
      }
    }
    onTogglePlay();
  };

  // Current event timestamp
  const currentEvent = sortedEvents[currentIndex] || sortedEvents[sortedEvents.length - 1] || null;
  const currentTimestamp = currentEvent?.time
    ? currentEvent.time.slice(0, 19).replace('T', ' ') + ' UTC'
    : (sortedEvents.length === 0 ? 'No events in selected window' : 'N/A');

  // High-performance RAF playback loop
  useEffect(() => {
    if (!isPlaying || sortedEvents.length === 0) return;

    let animId: number;
    let lastTime = performance.now();
    let accumulatedFraction = 0;

    const tick = (now: number) => {
      const deltaSec = (now - lastTime) / 1000;
      lastTime = now;

      // Base rate: 8 events per second at 1x speed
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
    if (sortedEvents.length === 0) {
      onTimelineUpdate([], '', 0);
      return;
    }
    const clampedIndex = Math.min(Math.max(0, currentIndex), sortedEvents.length - 1);
    const visibleCount = clampedIndex + 1;
    const visibleSlice = sortedEvents.slice(0, visibleCount);
    const dateStr = sortedEvents[clampedIndex]?.time || '';
    onTimelineUpdate(visibleSlice, dateStr, visibleCount);
  }, [currentIndex, sortedEvents, onTimelineUpdate]);

  const handleScrubberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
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

  const progressPercent = sortedEvents.length > 0 ? ((currentIndex + 1) / sortedEvents.length) * 100 : 0;

  // Active range percentages for the 1996 - Today timeline track
  const activeStartPct = dateToPercent(startDate || TIMELINE_MIN_STR);
  const activeEndPct = dateToPercent(endDate || TIMELINE_MAX_STR);

  // Preset Era Selectors
  const applyPreset = (presetStart: string, presetEnd: string) => {
    onStartDateChange(presetStart);
    onEndDateChange(presetEnd);
  };

  const applyPastYears = (years: number) => {
    const d = new Date();
    d.setFullYear(d.getFullYear() - years);
    onStartDateChange(d.toISOString().slice(0, 10));
    onEndDateChange(TIMELINE_MAX_STR);
  };

  const applyPastDays = (days: number) => {
    const d = new Date();
    d.setDate(d.getDate() - days);
    onStartDateChange(d.toISOString().slice(0, 10));
    onEndDateChange(TIMELINE_MAX_STR);
  };

  return (
    <div className="glass-panel p-4 sm:p-5 rounded-2xl border border-[#232F26] bg-[#101412]/95 text-xs font-mono space-y-4 shadow-2xl">
      {/* Top Bar: Timeline Title, Active Window, Metrics, and Energy Release */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-[#232F26]">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center space-x-2 text-[#D7FF52]">
            <Clock className="w-4 h-4 text-[#D7FF52] animate-pulse" />
            <span className="font-bold tracking-wider uppercase">HISTORICAL TIMELINE (1996 – TODAY)</span>
          </div>

          <div className="h-4 w-[1px] bg-[#232F26] hidden sm:block" />

          {/* Active Window Pill */}
          <div className="flex items-center space-x-1.5 px-2.5 py-1 rounded-lg bg-[#151A17] border border-[#232F26] text-white">
            <span className="text-[#A1AAA1] text-[11px]">Active Window:</span>
            <span className="font-bold text-[#D7FF52]">{startDate || '1996-01-01'}</span>
            <span className="text-[#A1AAA1]">➔</span>
            <span className="font-bold text-[#D7FF52]">{endDate || TIMELINE_MAX_STR}</span>
          </div>
        </div>

        {/* Right Metric Badges */}
        <div className="flex flex-wrap items-center gap-4 text-[11px]">
          <div className="flex items-center space-x-1.5 text-[#F2F5EF]">
            <Zap className="w-3.5 h-3.5 text-[#D7FF52]" />
            <span className="text-[#A1AAA1]">Cumulative Energy:</span>
            <span className="font-bold text-[#D7FF52]">{formattedEnergy}</span>
          </div>

          <div className="text-[#A1AAA1] flex items-center space-x-1">
            <Layers className="w-3.5 h-3.5 text-[#00C6C8]" />
            <span>Visible Events: </span>
            <span className="text-white font-bold">{sortedEvents.length.toLocaleString()}</span>
            <span> / {totalHistoricalCount.toLocaleString()} total</span>
          </div>
        </div>
      </div>

      {/* SECTION A: QUICK ERA PRESETS (1996 to Today) */}
      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
        <span className="text-[#A1AAA1] mr-1 flex items-center space-x-1">
          <Filter className="w-3 h-3 text-[#D7FF52]" />
          <span>Timeline Presets:</span>
        </span>

        <button
          type="button"
          onClick={() => applyPreset('1996-01-01', TIMELINE_MAX_STR)}
          className={`px-2.5 py-1 rounded-lg border transition-all cursor-pointer font-bold ${
            startDate === '1996-01-01' && endDate >= TIMELINE_MAX_STR.slice(0, 4)
              ? 'bg-[#D7FF52] text-[#090C0B] border-[#D7FF52] shadow-[0_0_10px_rgba(215,255,82,0.3)]'
              : 'bg-[#151A17] hover:bg-[#1E2621] text-[#D7FF52] border-[#232F26]'
          }`}
        >
          ⚡ All (1996 – Today)
        </button>

        <button
          type="button"
          onClick={() => applyPreset('1996-01-01', '2004-12-31')}
          className="px-2.5 py-1 rounded-lg bg-[#151A17] hover:bg-[#1E2621] text-[#A1AAA1] hover:text-white border border-[#232F26] transition-all cursor-pointer"
        >
          1996 – 2004
        </button>

        <button
          type="button"
          onClick={() => applyPreset('2004-01-01', '2011-12-31')}
          className="px-2.5 py-1 rounded-lg bg-[#151A17] hover:bg-[#1E2621] text-[#A1AAA1] hover:text-white border border-[#232F26] transition-all cursor-pointer"
        >
          2004 – 2011 (Sumatra / Tohoku)
        </button>

        <button
          type="button"
          onClick={() => applyPreset('2011-01-01', '2018-12-31')}
          className="px-2.5 py-1 rounded-lg bg-[#151A17] hover:bg-[#1E2621] text-[#A1AAA1] hover:text-white border border-[#232F26] transition-all cursor-pointer"
        >
          2011 – 2018
        </button>

        <button
          type="button"
          onClick={() => applyPreset('2018-01-01', '2023-12-31')}
          className="px-2.5 py-1 rounded-lg bg-[#151A17] hover:bg-[#1E2621] text-[#A1AAA1] hover:text-white border border-[#232F26] transition-all cursor-pointer"
        >
          2018 – 2023 (Turkey / Pamir)
        </button>

        <button
          type="button"
          onClick={() => applyPreset('2023-01-01', TIMELINE_MAX_STR)}
          className="px-2.5 py-1 rounded-lg bg-[#151A17] hover:bg-[#1E2621] text-[#A1AAA1] hover:text-white border border-[#232F26] transition-all cursor-pointer"
        >
          2023 – Today (Recent)
        </button>

        <button
          type="button"
          onClick={() => applyPastYears(1)}
          className="px-2.5 py-1 rounded-lg bg-[#151A17] hover:bg-[#1E2621] text-[#A1AAA1] hover:text-white border border-[#232F26] transition-all cursor-pointer"
        >
          Past 1 Year
        </button>

        <button
          type="button"
          onClick={() => applyPastDays(30)}
          className="px-2.5 py-1 rounded-lg bg-[#151A17] hover:bg-[#1E2621] text-[#A1AAA1] hover:text-white border border-[#232F26] transition-all cursor-pointer"
        >
          Past 30 Days
        </button>
      </div>

      {/* SECTION B: THE INTERACTIVE 30-YEAR TIMELINE RANGE SCROLL BAR (1996 to Today) */}
      <div className="space-y-2 bg-[#090C0B] p-3 sm:p-4 rounded-xl border border-[#232F26] relative">
        <div className="flex items-center justify-between text-[11px] text-[#A1AAA1] font-mono">
          <span className="flex items-center space-x-1.5">
            <span className="w-2 h-2 rounded-full bg-[#D7FF52]" />
            <strong className="text-white">Timeline Range Scroll Bar</strong> (Drag from wherever to wherever)
          </span>
          <span className="text-[#D7FF52] font-semibold">
            Range: {startDate || '1996-01-01'} to {endDate || TIMELINE_MAX_STR}
          </span>
        </div>

        {/* Visual Timeline Bar Track with Glow & Milestone Ticks */}
        <div className="relative pt-3 pb-5">
          {/* Background Track */}
          <div className="w-full h-3 bg-[#151A17] rounded-full border border-[#232F26] relative overflow-hidden">
            {/* Active Highlighted Range Bar */}
            <div
              className="absolute top-0 bottom-0 bg-gradient-to-r from-[#A8E65A] via-[#D7FF52] to-[#00C6C8] shadow-[0_0_12px_rgba(215,255,82,0.6)] transition-all"
              style={{
                left: `${Math.min(activeStartPct, activeEndPct)}%`,
                width: `${Math.max(1, Math.abs(activeEndPct - activeStartPct))}%`,
              }}
            />
          </div>

          {/* Dual Sliders: Start Date Range Handle and End Date Range Handle */}
          <div className="relative w-full h-3 -mt-3 pointer-events-none">
            {/* Start Date Slider Handle */}
            <input
              type="range"
              min={0}
              max={100}
              step={0.2}
              value={activeStartPct}
              onChange={(e) => {
                const val = Number(e.target.value);
                if (val <= activeEndPct) {
                  onStartDateChange(percentToDate(val));
                }
              }}
              className="absolute top-0 left-0 w-full h-3 appearance-none bg-transparent pointer-events-auto cursor-pointer accent-[#D7FF52]"
              title={`Drag Start Date (Current: ${startDate})`}
            />

            {/* End Date Slider Handle */}
            <input
              type="range"
              min={0}
              max={100}
              step={0.2}
              value={activeEndPct}
              onChange={(e) => {
                const val = Number(e.target.value);
                if (val >= activeStartPct) {
                  onEndDateChange(percentToDate(val));
                }
              }}
              className="absolute top-0 left-0 w-full h-3 appearance-none bg-transparent pointer-events-auto cursor-pointer accent-[#00C6C8]"
              title={`Drag End Date (Current: ${endDate})`}
            />
          </div>

          {/* Milestone Year Tick Marks along the Timeline */}
          <div className="relative w-full mt-2.5 h-4 text-[10px] text-[#A1AAA1] select-none">
            {MILESTONE_YEARS.map((yr) => {
              const yrPct = dateToPercent(`${yr}-01-01`);
              const isToday = yr === 2026;
              return (
                <div
                  key={yr}
                  onClick={() => {
                    // Click tick to set start or end date
                    if (Math.abs(yrPct - activeStartPct) < Math.abs(yrPct - activeEndPct)) {
                      onStartDateChange(`${yr}-01-01`);
                    } else {
                      onEndDateChange(isToday ? TIMELINE_MAX_STR : `${yr}-12-31`);
                    }
                  }}
                  className="absolute -translate-x-1/2 flex flex-col items-center cursor-pointer hover:text-[#D7FF52] transition-colors"
                  style={{ left: `${yrPct}%` }}
                  title={`Click to snap window to year ${yr}`}
                >
                  <div className="w-[1px] h-1.5 bg-[#232F26] mb-0.5" />
                  <span className={`text-[8px] sm:text-[9px] font-mono ${isToday ? 'text-[#00C6C8] font-bold' : ''} ${[2000, 2008, 2016].includes(yr) ? 'hidden sm:inline' : ''}`}>
                    {isToday ? 'Today' : yr}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Direct Date Input Controls Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-[#232F26]/60 text-[11px]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[#A1AAA1]">Custom Window:</span>
            <div className="flex items-center space-x-1.5 bg-[#151A17] px-2 py-1 rounded-lg border border-[#232F26]">
              <span className="text-[#A1AAA1] text-[10px]">From:</span>
              <input
                type="date"
                min={TIMELINE_MIN_STR}
                max={endDate || TIMELINE_MAX_STR}
                value={startDate}
                onChange={(e) => onStartDateChange(e.target.value)}
                className="bg-transparent text-white text-[11px] font-mono focus:outline-none focus:text-[#D7FF52]"
              />
            </div>

            <div className="flex items-center space-x-1.5 bg-[#151A17] px-2 py-1 rounded-lg border border-[#232F26]">
              <span className="text-[#A1AAA1] text-[10px]">To:</span>
              <input
                type="date"
                min={startDate || TIMELINE_MIN_STR}
                max={TIMELINE_MAX_STR}
                value={endDate}
                onChange={(e) => onEndDateChange(e.target.value)}
                className="bg-transparent text-white text-[11px] font-mono focus:outline-none focus:text-[#00C6C8]"
              />
            </div>

            <button
              type="button"
              onClick={() => onEndDateChange(TIMELINE_MAX_STR)}
              className="text-[10px] text-[#00C6C8] hover:underline px-1.5 py-0.5 rounded bg-[#00C6C8]/10 border border-[#00C6C8]/30"
            >
              Set Today
            </button>
          </div>

          <div className="text-[10px] text-[#A1AAA1]">
            <span>Active Range: </span>
            <strong className="text-white">
              {startDate || '1996-01-01'} to {endDate || TIMELINE_MAX_STR}
            </strong>
          </div>
        </div>
      </div>

      {/* SECTION C: IN-WINDOW HISTORICAL PLAYBACK SCRUBBER */}
      <div className="space-y-1.5 pt-1">
        <div className="flex justify-between text-[11px] text-[#A1AAA1]">
          <span className="flex items-center space-x-1">
            <span>Playhead: </span>
            <strong className="text-[#D7FF52]">{currentTimestamp}</strong>
          </span>
          <span className="text-[#D7FF52] font-bold">
            {progressPercent.toFixed(1)}% of window events replayed ({Math.min(currentIndex + 1, sortedEvents.length)} / {sortedEvents.length})
          </span>
        </div>

        <input
          type="range"
          min={0}
          max={Math.max(0, sortedEvents.length - 1)}
          value={currentIndex}
          onChange={handleScrubberChange}
          className="w-full h-2 bg-[#151A17] rounded-lg appearance-none cursor-pointer accent-[#D7FF52] border border-[#232F26]"
          title="Scrub historical playback"
        />
      </div>

      {/* SECTION D: TRANSPORT PLAYBACK & SPEED CONTROLS */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        {/* Playback Action Buttons */}
        <div className="flex items-center space-x-2">
          {/* Reset to Start */}
          <button
            type="button"
            onClick={handleResetReplay}
            className="p-2 rounded-xl bg-[#151A17] hover:bg-[#1E2621] border border-[#232F26] text-[#A1AAA1] hover:text-white transition-all cursor-pointer"
            title="Rewind to start of window"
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
            onClick={handlePlayToggle}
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
                <span>PLAY TIMELINE</span>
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
        <div className="flex items-center space-x-1 bg-[#151A17] p-1 rounded-xl border border-[#232F26] overflow-x-auto max-w-full">
          <span className="text-[#A1AAA1] text-[10px] uppercase px-1.5 sm:px-2 shrink-0">Speed:</span>
          {SPEED_OPTIONS.map((speed) => (
            <button
              key={speed}
              type="button"
              onClick={() => onChangeSpeed(speed)}
              className={`px-1.5 sm:px-2 py-1 rounded-lg text-[10px] sm:text-[11px] transition-all cursor-pointer shrink-0 ${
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
