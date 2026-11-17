import React from 'react';
import { Info, Database, ShieldCheck, Activity, Layers, Code, GitFork } from 'lucide-react';
import { Badge } from '../components/common/Badge';

export const AboutView: React.FC = () => {
  return (
    <div className="space-y-8 max-w-5xl mx-auto font-sans">
      {/* Header */}
      <div className="pb-4 border-b border-[#232F26]">
        <div className="flex items-center space-x-2 text-xs font-mono text-[#D7FF52] mb-1.5">
          <Info className="w-3.5 h-3.5" />
          <span className="font-semibold tracking-wider">SCIENTIFIC SPECIFICATION & SYSTEM ARCHITECTURE</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white font-sans tracking-tight">
          About TremorLens
        </h1>
        <p className="text-xs sm:text-sm text-[#A1AAA1] mt-1 leading-relaxed">
          An open, validated global earthquake data intelligence platform reconciling public telemetry from independent international seismological agencies.
        </p>
      </div>

      {/* Core Scientific Problem */}
      <div className="glass-panel p-6 rounded-2xl border border-[#232F26] bg-[#101412]/90 space-y-3.5 shadow-xl">
        <h2 className="text-base font-bold text-white font-sans flex items-center space-x-2">
          <Activity className="w-4 h-4 text-[#D7FF52]" />
          <span>The Scientific Problem</span>
        </h2>
        <p className="text-xs text-[#A1AAA1] leading-relaxed font-mono">
          Global earthquake catalogs from separate governmental and academic agencies frequently disagree on hypocentral depth, preferred magnitude scale, exact origin time, and even the existence of seismic events. Without automated, rigorous cross-agency validation, downstream hazard maps and machine learning forecasting models suffer from biased or missing telemetry.
        </p>
      </div>

      {/* Dual Data Sources */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 font-mono text-xs">
        <div className="glass-panel p-6 rounded-2xl border border-[#232F26] bg-[#101412]/90 space-y-3.5 shadow-xl">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-white text-sm">1. USGS Earthquake Hazards Catalog</h3>
            <Badge variant="cyan">PRIMARY SOURCE</Badge>
          </div>
          <p className="text-[#A1AAA1] leading-relaxed text-[11px]">
            Provided by the United States Geological Survey via FDSN Web Services (earthquake.usgs.gov). Authoritative government agency providing global coverage for all events M &ge; 4.5 from 2000 to 2026.
          </p>
          <div className="text-[10px] text-[#00C6C8] pt-1">
            Endpoint: /fdsnws/event/1/query &middot; Monthly windows
          </div>
        </div>

        <div className="glass-panel p-6 rounded-2xl border border-[#232F26] bg-[#101412]/90 space-y-3.5 shadow-xl">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-white text-sm">2. EMSC SeismicPortal</h3>
            <Badge variant="lime">CROSS-VALIDATION</Badge>
          </div>
          <p className="text-[#A1AAA1] leading-relaxed text-[11px]">
            Provided by the European-Mediterranean Seismological Centre (seismicportal.eu). Aggregates observational telemetry across 84 international seismological institutes for independent verification.
          </p>
          <div className="text-[10px] text-[#D7FF52] pt-1">
            Sign normalization: abs(depth) &middot; Provenance tracking
          </div>
        </div>
      </div>

      {/* Mathematical Reconciliation Algorithm */}
      <div className="glass-panel p-6 rounded-2xl border border-[#232F26] bg-[#101412]/90 space-y-4 shadow-xl">
        <h2 className="text-base font-bold text-white font-sans flex items-center space-x-2">
          <ShieldCheck className="w-4 h-4 text-[#D7FF52]" />
          <span>1-to-1 Greedy Reconciliation Algorithm</span>
        </h2>
        <p className="text-xs text-[#A1AAA1] leading-relaxed font-mono">
          An EMSC candidate event is matched to a USGS reference event if and only if all three seismological constraints are simultaneously satisfied:
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 font-mono text-xs">
          <div className="p-4 rounded-xl bg-[#151A17] border border-[#232F26] space-y-1.5">
            <div className="text-[#A1AAA1] text-[11px]">Temporal Constraint</div>
            <div className="text-base font-bold text-[#D7FF52]">|&Delta;t| &le; 60 seconds</div>
            <div className="text-[10px] text-[#A1AAA1]">P-wave arrival travel-time margin</div>
          </div>

          <div className="p-4 rounded-xl bg-[#151A17] border border-[#232F26] space-y-1.5">
            <div className="text-[#A1AAA1] text-[11px]">Spatial Constraint</div>
            <div className="text-base font-bold text-[#D7FF52]">&Delta;dist &le; 100 km</div>
            <div className="text-[10px] text-[#A1AAA1]">Haversine great-circle distance</div>
          </div>

          <div className="p-4 rounded-xl bg-[#151A17] border border-[#232F26] space-y-1.5">
            <div className="text-[#A1AAA1] text-[11px]">Magnitude Constraint</div>
            <div className="text-base font-bold text-[#D7FF52]">|&Delta;M| &le; 0.5 units</div>
            <div className="text-[10px] text-[#A1AAA1]">Inter-agency station calibration tolerance</div>
          </div>
        </div>
      </div>

      {/* Downstream Roadmap */}
      <div className="glass-panel p-6 rounded-2xl border border-[#232F26] bg-[#101412]/90 space-y-3.5 font-mono text-xs shadow-xl">
        <h2 className="text-base font-bold text-white font-sans flex items-center space-x-2">
          <Code className="w-4 h-4 text-[#D7FF52]" />
          <span>Downstream Scientific Modeling Roadmap</span>
        </h2>
        <div className="space-y-2 text-[#A1AAA1] leading-relaxed text-[11px]">
          <div>
            <strong className="text-[#D7FF52]">Phase 1 (Complete):</strong> Robust ETL pipeline, Pydantic validation, PostgreSQL on Neon, automated pytest suite, and 6 Jupyter EDA notebooks.
          </div>
          <div>
            <strong className="text-[#D7FF52]">Phase 2 (Current):</strong> Global Earthquake Intelligence Platform frontend with interactive WebGL geospatial exploration, Pakistan seismic intelligence, and pipeline operations transparency.
          </div>
          <div>
            <strong className="text-[#D7FF52]">Phase 3 (Next):</strong> Scikit-learn hazard estimation baseline model and PyTorch deep spatiotemporal graph neural network (GNN) for aftershock grid prediction.
          </div>
        </div>
      </div>
    </div>
  );
};
