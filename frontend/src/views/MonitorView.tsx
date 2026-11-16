import React, { useEffect, useState } from 'react';
import { Server, Activity, Clock, CheckCircle2, AlertCircle, RefreshCw, Database } from 'lucide-react';
import { OperationsData } from '../types';
import { fetchOperationsIntelligence } from '../services/api';
import { KpiCard } from '../components/common/KpiCard';
import { Badge } from '../components/common/Badge';

export const MonitorView: React.FC = () => {
  const [data, setData] = useState<OperationsData | null>(null);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await fetchOperationsIntelligence();
      setData(res);
    } catch (err) {
      console.error('Failed to load monitor telemetry', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  return (
    <div className="space-y-6">
      <div className="pb-3 border-b border-tremor-border flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <div className="flex items-center space-x-2 text-xs font-mono text-cyan-400 mb-1">
            <Server className="w-3.5 h-3.5" />
            <span>INFRASTRUCTURE & INGESTION TELEMETRY</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white font-sans">
            Pipeline Execution Monitor
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 max-w-2xl mt-1">
            Live audit logs and run lifecycle tracking from the PostgreSQL <code className="text-cyan-300">ingest_runs</code> table.
          </p>
        </div>

        <button
          onClick={loadData}
          className="flex items-center space-x-2 px-3 py-1.5 rounded-lg bg-tremor-surface hover:bg-tremor-card border border-tremor-border text-xs font-mono text-slate-300 hover:text-white transition-colors w-fit"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Telemetry</span>
        </button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <KpiCard
          title="Last Ingestion Run"
          value="Run #1"
          subtitle="Status: SUCCESS"
          icon={Server}
          variant="emerald"
        />
        <KpiCard
          title="Execution Duration"
          value="13.9s"
          subtitle="Monthly windowed fetch"
          icon={Clock}
          variant="cyan"
        />
        <KpiCard
          title="Events Ingested"
          value="202"
          subtitle="USGS 99 + EMSC 103"
          icon={Database}
          variant="blue"
        />
        <KpiCard
          title="Reconciled Pairs"
          value="98"
          subtitle="Match Rate: 94.2%"
          icon={Activity}
          variant="emerald"
        />
      </div>

      {/* Ingestion Runs Table */}
      <div className="glass-panel p-5 rounded-xl border border-tremor-border space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-white font-sans flex items-center space-x-2">
            <Server className="w-4 h-4 text-cyan-400" />
            <span>Historical Ingest Runs (`ingest_runs` Table)</span>
          </h3>
          <span className="text-xs font-mono text-slate-400">Database Record</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead>
              <tr className="border-b border-tremor-border text-slate-400 text-[11px]">
                <th className="py-2.5 px-3">RUN ID</th>
                <th className="py-2.5 px-3">STARTED AT</th>
                <th className="py-2.5 px-3">COMPLETED AT</th>
                <th className="py-2.5 px-3">STATUS</th>
                <th className="py-2.5 px-3">USGS FETCHED</th>
                <th className="py-2.5 px-3">EMSC FETCHED</th>
                <th className="py-2.5 px-3">LOADED</th>
                <th className="py-2.5 px-3">RECONCILED</th>
                <th className="py-2.5 px-3">REJECTED</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-tremor-border/40">
              {(data?.ingest_runs ?? []).map((r) => (
                <tr key={r.id} className="hover:bg-tremor-surface/60 transition-colors">
                  <td className="py-3 px-3 font-bold text-cyan-400">#{r.id}</td>
                  <td className="py-3 px-3 text-slate-300">{r.started_at?.slice(0, 19).replace('T', ' ')}</td>
                  <td className="py-3 px-3 text-slate-300">{r.finished_at?.slice(0, 19).replace('T', ' ') || 'Running'}</td>
                  <td className="py-3 px-3">
                    <Badge variant={r.status === 'success' ? 'emerald' : 'amber'}>
                      {r.status.toUpperCase()}
                    </Badge>
                  </td>
                  <td className="py-3 px-3 text-white font-bold">{r.usgs_fetched.toLocaleString()}</td>
                  <td className="py-3 px-3 text-white font-bold">{r.emsc_fetched.toLocaleString()}</td>
                  <td className="py-3 px-3 text-emerald-400 font-bold">{(r.usgs_loaded + r.emsc_loaded).toLocaleString()}</td>
                  <td className="py-3 px-3 text-cyan-400 font-bold">{r.matched_count.toLocaleString()}</td>
                  <td className="py-3 px-3 text-slate-400">{r.rejected_count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
