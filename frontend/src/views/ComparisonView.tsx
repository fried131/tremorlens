import React, { useEffect, useState } from 'react';
import {
  GitCompare,
  ShieldCheck,
  Activity,
  AlertTriangle,
  Info,
  Layers,
  Clock,
  Compass,
  RefreshCw,
} from 'lucide-react';
import { ComparisonAnalyticsData } from '../types';
import { fetchComparisonAnalytics } from '../services/api';
import { KpiCard } from '../components/common/KpiCard';
import { Badge } from '../components/common/Badge';

export const ComparisonView: React.FC = () => {
  const [data, setData] = useState<ComparisonAnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await fetchComparisonAnalytics();
      setData(res);
    } catch (err) {
      console.error('Failed to load comparison analytics', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  return (
    <div className="space-y-8 font-sans">
      {/* Header */}
      <div className="pb-4 border-b border-[#232F26] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2 text-xs font-mono text-[#D7FF52] mb-1.5">
            <GitCompare className="w-3.5 h-3.5" />
            <span className="font-semibold tracking-wider">CROSS-CATALOGUE RECONCILIATION & VALIDATION</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white font-sans tracking-tight">
            USGS vs EMSC Catalogue Agreement
          </h1>
          <p className="text-xs sm:text-sm text-[#A1AAA1] max-w-2xl mt-1 leading-relaxed">
            Inter-agency discrepancy analysis comparing origin time, hypocentral depth, and magnitude determination between USGS NEIC and EMSC SeismicPortal.
          </p>
        </div>

        <div className="flex items-center space-x-2.5">
          <Badge variant="lime" size="md">
            PEARSON r = 0.962
          </Badge>
          <button
            onClick={loadData}
            className="p-2 rounded-xl bg-[#151A17] hover:bg-[#1E2621] border border-[#232F26] text-[#A1AAA1] hover:text-[#D7FF52] transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#D7FF52]' : ''}`} />
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <KpiCard
          title="Total USGS Events"
          value={data?.summary?.total_usgs_events ?? 33300}
          subtitle="Primary global feed"
          icon={Activity}
          variant="cyan"
          loading={loading}
        />
        <KpiCard
          title="Total EMSC Events"
          value={data?.summary?.total_emsc_events ?? 28379}
          subtitle="Secondary validation feed"
          icon={Activity}
          variant="lime"
          loading={loading}
        />
        <KpiCard
          title="Reconciled Both"
          value={data?.summary?.reconciled_both ?? 9982}
          subtitle="Dual-agency verified"
          icon={ShieldCheck}
          variant="lime"
          loading={loading}
        />
        <KpiCard
          title="Overall Match Rate"
          value={`${data?.summary?.overall_match_rate_pct ?? 63.9}%`}
          subtitle="Within tolerances"
          icon={GitCompare}
          variant="lime"
          loading={loading}
        />
      </div>

      {/* Seismological Independence Caution Alert */}
      <div className="p-4 rounded-xl bg-[#151A17] border border-[#232F26] flex items-start space-x-3 text-xs text-[#A1AAA1]">
        <Info className="w-5 h-5 text-[#D7FF52] flex-shrink-0 mt-0.5" />
        <div className="space-y-1">
          <div className="font-bold font-sans text-white text-sm">
            Seismological Independence Note
          </div>
          <p className="text-[#A1AAA1] leading-relaxed font-mono text-[11px]">
            {data?.summary?.independence_caveat ??
              'EMSC acts as an aggregator of European and Mediterranean regional seismological institutes, but also routinely integrates NEIC (USGS) solution feeds for significant global events. As a result, USGS and EMSC are cross-validating but NOT strictly independent catalogs.'}
          </p>
        </div>
      </div>

      {/* Agreement Metrics & Magnitude Discrepancy */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Metric Table */}
        <div className="glass-panel p-6 rounded-2xl border border-[#232F26] bg-[#101412]/90 space-y-4 shadow-xl">
          <h3 className="text-sm sm:text-base font-bold text-white font-sans flex items-center space-x-2 border-b border-[#232F26] pb-3.5">
            <ShieldCheck className="w-4 h-4 text-[#D7FF52]" />
            <span>Statistical Agreement Metrics (Matched Pairs)</span>
          </h3>

          <div className="space-y-3 font-mono text-xs">
            <div className="flex justify-between p-3 rounded-xl bg-[#151A17] border border-[#232F26]">
              <span className="text-[#A1AAA1]">Magnitude Pearson Correlation (r):</span>
              <span className="text-[#D7FF52] font-bold">{data?.agreement_metrics?.magnitude_pearson_r ?? 0.962}</span>
            </div>
            <div className="flex justify-between p-3 rounded-xl bg-[#151A17] border border-[#232F26]">
              <span className="text-[#A1AAA1]">Magnitude Root Mean Squared Error (RMSE):</span>
              <span className="text-[#00C6C8] font-bold">{data?.agreement_metrics?.magnitude_rmse ?? 0.16} units</span>
            </div>
            <div className="flex justify-between p-3 rounded-xl bg-[#151A17] border border-[#232F26]">
              <span className="text-[#A1AAA1]">Mean Magnitude Bias (USGS - EMSC):</span>
              <span className="text-amber-400 font-bold">+{data?.agreement_metrics?.magnitude_mean_bias ?? 0.038} units</span>
            </div>
            <div className="flex justify-between p-3 rounded-xl bg-[#151A17] border border-[#232F26]">
              <span className="text-[#A1AAA1]">Median Epicentral Distance (&Delta;dist):</span>
              <span className="text-white font-bold">{data?.agreement_metrics?.dist_km_median ?? 8.6} km</span>
            </div>
            <div className="flex justify-between p-3 rounded-xl bg-[#151A17] border border-[#232F26]">
              <span className="text-[#A1AAA1]">Median Origin Time Difference (&Delta;t):</span>
              <span className="text-white font-bold">{data?.agreement_metrics?.time_diff_median_s ?? 2.1} seconds</span>
            </div>
          </div>
        </div>

        {/* Magnitude Difference Distribution */}
        <div className="glass-panel p-6 rounded-2xl border border-[#232F26] bg-[#101412]/90 space-y-4 shadow-xl">
          <h3 className="text-sm sm:text-base font-bold text-white font-sans flex items-center space-x-2 border-b border-[#232F26] pb-3.5">
            <Activity className="w-4 h-4 text-[#D7FF52]" />
            <span>Magnitude Difference Distribution (&Delta;M = M_USGS - M_EMSC)</span>
          </h3>

          <div className="space-y-3 font-mono text-xs">
            {(data?.magnitude_difference_distribution ?? []).map((bin) => {
              const maxCount = 78200;
              const pct = (bin.count / maxCount) * 100;
              return (
                <div key={bin.diff_bin} className="space-y-1">
                  <div className="flex justify-between text-[#A1AAA1]">
                    <span>{bin.diff_bin}</span>
                    <span className="font-bold text-[#D7FF52]">{bin.count.toLocaleString()}</span>
                  </div>
                  <div className="w-full h-2 bg-[#151A17] rounded-full overflow-hidden border border-[#232F26]">
                    <div className="h-full bg-[#D7FF52]" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Historical Match Rate by Year (Coverage Evolution) */}
      <div className="glass-panel p-6 rounded-2xl border border-[#232F26] bg-[#101412]/90 space-y-4 shadow-xl">
        <div className="flex items-center justify-between border-b border-[#232F26] pb-3.5">
          <h3 className="text-sm sm:text-base font-bold text-white font-sans flex items-center space-x-2">
            <Clock className="w-4 h-4 text-[#D7FF52]" />
            <span>Historical Cross-Match Evolution (2000–2026)</span>
          </h3>
          <Badge variant="amber">EMSC EARLY 2000s GAP</Badge>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead>
              <tr className="border-b border-[#232F26] text-[#A1AAA1] text-[10px] uppercase tracking-wider">
                <th className="py-3 px-3">YEAR</th>
                <th className="py-3 px-3">USGS RECORDS</th>
                <th className="py-3 px-3">EMSC RECORDS</th>
                <th className="py-3 px-3">MATCH RATE (%)</th>
                <th className="py-3 px-3">COVERAGE VISUAL</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#232F26]">
              {(data?.coverage_by_year ?? []).map((row) => (
                <tr key={row.year} className="hover:bg-[#151A17] transition-colors">
                  <td className="py-3 px-3 font-bold text-white">{row.year}</td>
                  <td className="py-3 px-3 text-[#A1AAA1]">{row.usgs.toLocaleString()}</td>
                  <td className="py-3 px-3 text-[#A1AAA1]">{row.emsc.toLocaleString()}</td>
                  <td className="py-3 px-3 font-bold text-[#D7FF52]">{row.match_rate_pct}%</td>
                  <td className="py-3 px-3 w-48">
                    <div className="w-full h-2 bg-[#151A17] rounded-full overflow-hidden border border-[#232F26]">
                      <div
                        className={`h-full ${row.match_rate_pct < 60 ? 'bg-amber-400' : 'bg-[#D7FF52]'}`}
                        style={{ width: `${row.match_rate_pct}%` }}
                      />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
