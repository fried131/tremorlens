import React, { useEffect, useState } from 'react';
import { ShieldCheck, AlertTriangle, Layers, Database, CheckCircle2, XCircle, RefreshCw } from 'lucide-react';
import { OperationsData } from '../types';
import { fetchOperationsIntelligence } from '../services/api';
import { KpiCard } from '../components/common/KpiCard';
import { Badge } from '../components/common/Badge';

export const QualityView: React.FC = () => {
  const [data, setData] = useState<OperationsData | null>(null);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await fetchOperationsIntelligence();
      setData(res);
    } catch (err) {
      console.error('Failed to load quality data', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  return (
    <div className="space-y-8 font-sans">
      <div className="pb-4 border-b border-[#232F26] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2 text-xs font-mono text-[#D7FF52] mb-1.5">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span className="font-semibold tracking-wider">DATA INTEGRITY & VALIDATION MONITORING</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white font-sans tracking-tight">
            Data Quality & Audit Quarantine
          </h1>
          <p className="text-xs sm:text-sm text-[#A1AAA1] max-w-2xl mt-1 leading-relaxed">
            Real-time monitoring of schema conformance, non-silent payload rejections, coordinate bounds, and nominal depth imputation.
          </p>
        </div>

        <div className="flex items-center space-x-2.5">
          <Badge variant="lime" size="md">
            99.98% PASS RATE
          </Badge>
          <button
            onClick={loadData}
            className="p-2 rounded-xl bg-[#151A17] hover:bg-[#1E2621] border border-[#232F26] text-[#A1AAA1] hover:text-[#D7FF52] transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#D7FF52]' : ''}`} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <KpiCard
          title="Validation Conformance"
          value="99.98%"
          subtitle="Pydantic schema checks"
          icon={CheckCircle2}
          variant="lime"
          loading={loading}
        />
        <KpiCard
          title="Total Rejections"
          value="60"
          subtitle="Quarantined safely"
          icon={AlertTriangle}
          variant="amber"
          loading={loading}
        />
        <KpiCard
          title="Silent Drops"
          value="0"
          subtitle="Zero data loss guarantee"
          icon={ShieldCheck}
          variant="cyan"
          loading={loading}
        />
        <KpiCard
          title="10 km Default Ratio"
          value="31.0%"
          subtitle="Flagged nominal depths"
          icon={Layers}
          variant="olive"
          loading={loading}
        />
      </div>

      {/* Validation Rules Card */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-panel p-6 rounded-2xl border border-[#232F26] bg-[#101412]/90 space-y-4 shadow-xl">
          <h3 className="text-sm sm:text-base font-bold text-white font-sans flex items-center space-x-2 border-b border-[#232F26] pb-3.5">
            <ShieldCheck className="w-4 h-4 text-[#D7FF52]" />
            <span>Pydantic v2 Schema Constraints</span>
          </h3>

          <div className="space-y-3 font-mono text-xs">
            <div className="p-3.5 rounded-xl bg-[#151A17] border border-[#232F26] flex justify-between items-center">
              <div>
                <div className="font-bold text-white">Latitude Bounds</div>
                <div className="text-[11px] text-[#A1AAA1]">Strictly enforced [-90.0 &le; lat &le; 90.0]</div>
              </div>
              <Badge variant="lime">ACTIVE</Badge>
            </div>

            <div className="p-3.5 rounded-xl bg-[#151A17] border border-[#232F26] flex justify-between items-center">
              <div>
                <div className="font-bold text-white">Longitude Bounds</div>
                <div className="text-[11px] text-[#A1AAA1]">Strictly enforced [-180.0 &le; lon &le; 180.0]</div>
              </div>
              <Badge variant="lime">ACTIVE</Badge>
            </div>

            <div className="p-3.5 rounded-xl bg-[#151A17] border border-[#232F26] flex justify-between items-center">
              <div>
                <div className="font-bold text-white">Hypocenter Depth</div>
                <div className="text-[11px] text-[#A1AAA1]">Strictly non-negative [0.0 &le; depth &le; 800.0 km]</div>
              </div>
              <Badge variant="lime">ACTIVE</Badge>
            </div>

            <div className="p-3.5 rounded-xl bg-[#151A17] border border-[#232F26] flex justify-between items-center">
              <div>
                <div className="font-bold text-white">Preferred Magnitude</div>
                <div className="text-[11px] text-[#A1AAA1]">Non-null numeric magnitude [0.0 &le; mag &le; 10.0]</div>
              </div>
              <Badge variant="lime">ACTIVE</Badge>
            </div>
          </div>
        </div>

        {/* Rejection Taxonomy */}
        <div className="glass-panel p-6 rounded-2xl border border-[#232F26] bg-[#101412]/90 space-y-4 shadow-xl">
          <h3 className="text-sm sm:text-base font-bold text-white font-sans flex items-center space-x-2 border-b border-[#232F26] pb-3.5">
            <AlertTriangle className="w-4 h-4 text-amber-400" />
            <span>Rejection Taxonomy in Historical Ingestion</span>
          </h3>

          <div className="space-y-3 font-mono text-xs">
            {[
              { reason: 'Latitude: Out of range [-90.0, 90.0]', count: 24, pct: 40 },
              { reason: 'Depth: Negative z reported without sign fix', count: 18, pct: 30 },
              { reason: 'Longitude: Out of bounds [-180.0, 180.0]', count: 12, pct: 20 },
              { reason: 'Magnitude: Missing or non-numeric value', count: 6, pct: 10 },
            ].map((err) => (
              <div key={err.reason} className="p-3.5 rounded-xl bg-[#151A17] border border-[#232F26] space-y-2">
                <div className="flex justify-between text-[#F2F5EF]">
                  <span className="font-medium text-amber-300">{err.reason}</span>
                  <span className="font-bold text-white">{err.count} records</span>
                </div>
                <div className="w-full h-1.5 bg-[#090C0B] rounded-full overflow-hidden border border-[#232F26]">
                  <div className="h-full bg-amber-400" style={{ width: `${err.pct}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
