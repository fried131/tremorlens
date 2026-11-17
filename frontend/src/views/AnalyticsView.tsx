import React, { useEffect, useState } from 'react';
import {
  LineChart,
  Layers,
  Calendar,
  Activity,
  TrendingDown,
  Info,
  Flame,
  RefreshCw,
} from 'lucide-react';
import {
  MagnitudeFrequencyData,
  DepthAnalyticsData,
  TemporalAnalyticsData,
} from '../types';
import {
  fetchMagnitudeFrequency,
  fetchDepthAnalytics,
  fetchTemporalAnalytics,
} from '../services/api';
import { Badge } from '../components/common/Badge';

export const AnalyticsView: React.FC = () => {
  const [mfData, setMfData] = useState<MagnitudeFrequencyData | null>(null);
  const [depthData, setDepthData] = useState<DepthAnalyticsData | null>(null);
  const [temporalData, setTemporalData] = useState<TemporalAnalyticsData | null>(null);
  const [depthFilterMode, setDepthFilterMode] = useState<'all' | 'reliable'>('reliable');
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    try {
      const [mf, depth, temp] = await Promise.all([
        fetchMagnitudeFrequency(),
        fetchDepthAnalytics(),
        fetchTemporalAnalytics(),
      ]);
      setMfData(mf);
      setDepthData(depth);
      setTemporalData(temp);
    } catch (err) {
      console.error('Failed to load scientific analytics', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  return (
    <div className="space-y-8 font-sans">
      {/* Banner */}
      <div className="pb-4 border-b border-[#232F26] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2 text-xs font-mono text-[#D7FF52] mb-1.5">
            <LineChart className="w-3.5 h-3.5" />
            <span className="font-semibold tracking-wider">STATISTICAL SEISMOLOGY & GEOPHYSICAL MODELLING</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white font-sans tracking-tight">
            Global Scientific Seismology Analytics
          </h1>
          <p className="text-xs sm:text-sm text-[#A1AAA1] max-w-2xl mt-1 leading-relaxed">
            Gutenberg-Richter scaling relations, hypocentral depth structures, temporal stationarity, and Omori aftershock sequence dynamics.
          </p>
        </div>

        <div className="flex items-center space-x-2.5 text-xs font-mono">
          <Badge variant="lime">GLOBAL b = 1.02</Badge>
          <Badge variant="cyan">R² = 0.998</Badge>
          <button
            onClick={loadData}
            className="p-2 rounded-xl bg-[#151A17] hover:bg-[#1E2621] border border-[#232F26] text-[#A1AAA1] hover:text-[#D7FF52] transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#D7FF52]' : ''}`} />
          </button>
        </div>
      </div>

      {/* 1. Gutenberg-Richter Magnitude-Frequency Analysis */}
      <div className="glass-panel p-6 rounded-2xl border border-[#232F26] bg-[#101412]/90 space-y-5 shadow-2xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#232F26] pb-3.5">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-white font-sans flex items-center space-x-2">
              <Activity className="w-4 h-4 text-[#D7FF52]" />
              <span>Gutenberg-Richter Relation: log₁₀ N(&ge; M) = a - bM</span>
            </h2>
            <p className="text-xs text-[#A1AAA1] font-mono mt-0.5">
              Empirical earthquake frequency-magnitude power law &middot; Global b-value &asymp; 1.0 indicates a tenfold decrease in frequency for every 1.0 magnitude increase.
            </p>
          </div>
          <Badge variant="lime">M_c = 4.5</Badge>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-1">
          {/* Curve Visualization Simulation */}
          <div className="lg:col-span-2 glass-panel p-5 rounded-xl space-y-3 font-mono text-xs border border-[#232F26] bg-[#151A17]/60">
            <div className="flex justify-between text-[#A1AAA1] text-[10px] uppercase tracking-wider pb-2 border-b border-[#232F26]">
              <span>MAGNITUDE THRESHOLD (M)</span>
              <span>CUMULATIVE EVENTS N(&ge; M)</span>
              <span>log₁₀ N</span>
            </div>
            <div className="space-y-2.5">
              {(mfData?.curve ?? []).slice(0, 8).map((pt) => {
                const maxCount = mfData?.curve[0]?.cumulative_count || 188200;
                const pct = (pt.cumulative_count / maxCount) * 100;
                return (
                  <div key={pt.magnitude} className="space-y-1">
                    <div className="flex justify-between items-center text-[#E2E8F0]">
                      <span className="font-bold text-[#D7FF52]">M &ge; {pt.magnitude.toFixed(1)}</span>
                      <span>{pt.cumulative_count.toLocaleString()}</span>
                      <span className="text-[#68756B] font-medium">{pt.log_count}</span>
                    </div>
                    <div className="w-full h-1.5 bg-[#090C0B] rounded-full overflow-hidden border border-[#232F26]">
                      <div className="h-full bg-[#D7FF52] transition-all duration-300" style={{ width: `${Math.max(2, pct)}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Regional b-values */}
          <div className="glass-panel p-5 rounded-xl space-y-3.5 font-mono text-xs border border-[#232F26] bg-[#151A17]/60">
            <div className="text-xs font-bold text-[#F2F5EF] uppercase tracking-wider border-b border-[#232F26] pb-2">
              Regional b-value Variations
            </div>
            <div className="space-y-3">
              {(mfData?.regional_b_values ?? []).map((reg) => (
                <div key={reg.region} className="p-3 rounded-lg bg-[#090C0B] border border-[#232F26] space-y-1">
                  <div className="flex justify-between text-[#F2F5EF]">
                    <span className="font-sans font-medium">{reg.region}</span>
                    <span className="font-bold text-[#D7FF52]">b = {reg.b_value}</span>
                  </div>
                  <div className="text-[11px] text-[#A1AAA1] leading-tight">{reg.note}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 2. Hypocentral Depth Analysis & 10 km Nominal Default Spike */}
      <div className="glass-panel p-6 rounded-2xl border border-[#232F26] bg-[#101412]/90 space-y-5 shadow-2xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#232F26] pb-3.5">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-white font-sans flex items-center space-x-2">
              <Layers className="w-4 h-4 text-amber-400" />
              <span>Hypocentral Depth Distribution & The 10 km Nominal Depth Spike</span>
            </h2>
            <p className="text-xs text-[#A1AAA1] font-mono mt-0.5">
              31.0% of records in the global catalog have an imputed default depth of exactly 10.0 km.
            </p>
          </div>

          <div className="flex items-center space-x-1 bg-[#151A17] p-1 rounded-xl border border-[#232F26] text-xs font-mono">
            <button
              onClick={() => setDepthFilterMode('reliable')}
              className={`px-3 py-1 rounded-lg transition-colors ${
                depthFilterMode === 'reliable'
                  ? 'bg-[#D7FF52] text-[#090C0B] font-bold'
                  : 'text-[#A1AAA1] hover:text-white'
              }`}
            >
              Reliable Depths Only
            </button>
            <button
              onClick={() => setDepthFilterMode('all')}
              className={`px-3 py-1 rounded-lg transition-colors ${
                depthFilterMode === 'all'
                  ? 'bg-amber-400 text-[#090C0B] font-bold'
                  : 'text-[#A1AAA1] hover:text-white'
              }`}
            >
              All Records (+10km Spike)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-1">
          {/* Depth Histogram Grid */}
          <div className="lg:col-span-2 glass-panel p-5 rounded-xl space-y-2.5 font-mono text-xs border border-[#232F26] bg-[#151A17]/60">
            <div className="text-[10px] font-bold text-[#A1AAA1] uppercase tracking-wider pb-2 border-b border-[#232F26] flex justify-between">
              <span>DEPTH INTERVAL</span>
              <span>EVENT COUNT {depthFilterMode === 'all' ? '(RAW)' : '(FILTERED)'}</span>
            </div>
            {(depthFilterMode === 'all'
              ? depthData?.depth_histogram_all
              : depthData?.depth_histogram_reliable_only
            )?.map((bin) => {
              const maxBin = 68400;
              const pct = (bin.count / maxBin) * 100;
              const isSpike = bin.bin_km === '0-10' && depthFilterMode === 'all';
              return (
                <div key={bin.bin_km} className="space-y-1">
                  <div className="flex justify-between items-center text-[#E2E8F0]">
                    <span className={isSpike ? 'text-amber-400 font-bold' : ''}>
                      {bin.bin_km} km {isSpike ? '(Includes 10km spike)' : ''}
                    </span>
                    <span className="font-bold">{bin.count.toLocaleString()}</span>
                  </div>
                  <div className="w-full h-2 bg-[#090C0B] rounded-full overflow-hidden border border-[#232F26]">
                    <div
                      className={`h-full ${isSpike ? 'bg-amber-400' : 'bg-[#D7FF52]'}`}
                      style={{ width: `${Math.max(2, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Depth Zones Breakdown */}
          <div className="glass-panel p-5 rounded-xl space-y-3 font-mono text-xs border border-[#232F26] bg-[#151A17]/60">
            <div className="text-xs font-bold text-[#F2F5EF] uppercase tracking-wider border-b border-[#232F26] pb-2">
              Tectonic Depth Zones
            </div>
            {(depthData?.depth_zones ?? []).map((z) => (
              <div key={z.zone} className="p-3 rounded-lg bg-[#090C0B] border border-[#232F26] space-y-1">
                <div className="flex justify-between text-[#F2F5EF]">
                  <span className="font-bold text-[#D7FF52]">{z.zone}</span>
                  <span className="text-white font-bold">{z.pct}%</span>
                </div>
                <div className="text-[#A1AAA1] text-[11px] leading-snug">{z.description}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 3. Omori's Law Megathrust Aftershock Sequences */}
      <div className="glass-panel p-6 rounded-2xl border border-[#232F26] bg-[#101412]/90 space-y-5 shadow-2xl">
        <div className="border-b border-[#232F26] pb-3.5">
          <h2 className="text-base sm:text-lg font-bold text-white font-sans flex items-center space-x-2">
            <Flame className="w-4 h-4 text-red-400" />
            <span>Aftershock Sequences: Modified Omori Law (n(t) &prop; K / (t + c)^p)</span>
          </h2>
          <p className="text-xs text-[#A1AAA1] font-mono mt-0.5">
            Empirical power-law decay of aftershock frequency over time following great megathrust earthquakes.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 font-mono text-xs">
          {(temporalData?.aftershock_case_studies ?? []).map((study) => (
            <div key={study.event} className="glass-panel p-5 rounded-xl space-y-3 border border-[#232F26] bg-[#151A17]/60">
              <div className="flex items-center justify-between">
                <div className="font-sans font-bold text-white text-sm">{study.event}</div>
                <Badge variant="red">p = {study.omori_p_value}</Badge>
              </div>

              <div className="text-[#A1AAA1] text-[11px]">
                Mainshock date: <span className="text-[#F2F5EF]">{study.date}</span> &middot; First 30 days aftershocks: <span className="text-[#D7FF52] font-bold">{study.first_30_days_aftershocks}</span>
              </div>

              {/* Decay Bars */}
              <div className="space-y-1.5 pt-2">
                <div className="text-[10px] text-[#A1AAA1] flex justify-between uppercase">
                  <span>DAY 1 TO 30 DECAY</span>
                  <span>AFTERSHOCKS / DAY</span>
                </div>
                {study.decay_curve.slice(0, 6).map((dc) => (
                  <div key={dc.day} className="flex items-center space-x-2 text-[11px]">
                    <span className="w-14 text-[#A1AAA1]">Day {dc.day}:</span>
                    <div className="flex-1 h-2 bg-[#090C0B] rounded-full overflow-hidden border border-[#232F26]">
                      <div
                        className="h-full bg-red-500/80"
                        style={{ width: `${(dc.aftershocks / study.decay_curve[0].aftershocks) * 100}%` }}
                      />
                    </div>
                    <span className="w-10 text-right font-bold text-[#E2E8F0]">{dc.aftershocks}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
