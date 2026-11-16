import React from 'react';
import { LucideIcon } from 'lucide-react';

interface KpiCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon?: LucideIcon;
  badge?: string;
  variant?: 'cyan' | 'blue' | 'amber' | 'red' | 'emerald' | 'gold';
  badgeVariant?: 'cyan' | 'blue' | 'amber' | 'red' | 'emerald' | 'gold';
  trend?: string;
  loading?: boolean;
}

export const KpiCard: React.FC<KpiCardProps> = ({
  title,
  value,
  subtitle,
  icon: Icon,
  badge,
  variant,
  badgeVariant = 'cyan',
  trend,
  loading = false,
}) => {
  const chosenVariant = variant || badgeVariant;

  const glowColors: Record<string, string> = {
    cyan: 'hover:border-sky-500/40 hover:shadow-[0_0_20px_rgba(56,189,248,0.12)]',
    blue: 'hover:border-blue-500/40 hover:shadow-[0_0_20px_rgba(59,130,246,0.12)]',
    amber: 'hover:border-amber-500/40 hover:shadow-[0_0_20px_rgba(245,158,11,0.15)]',
    gold: 'hover:border-amber-400/40 hover:shadow-[0_0_20px_rgba(251,191,36,0.15)]',
    red: 'hover:border-rose-500/40 hover:shadow-[0_0_20px_rgba(244,63,94,0.15)]',
    emerald: 'hover:border-emerald-500/40 hover:shadow-[0_0_20px_rgba(16,185,129,0.15)]',
  };

  const iconColors: Record<string, string> = {
    cyan: 'text-sky-400 bg-sky-500/10 border-sky-500/20',
    blue: 'text-blue-400 bg-blue-500/10 border-blue-500/20',
    amber: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
    gold: 'text-amber-300 bg-amber-400/10 border-amber-400/20',
    red: 'text-rose-400 bg-rose-500/10 border-rose-500/20',
    emerald: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
  };

  const badgeColors: Record<string, string> = {
    cyan: 'text-sky-300 bg-sky-950/50 border-sky-500/30',
    blue: 'text-blue-300 bg-blue-950/50 border-blue-500/30',
    amber: 'text-amber-300 bg-amber-950/50 border-amber-500/30',
    gold: 'text-amber-300 bg-amber-950/60 border-amber-400/40',
    red: 'text-rose-300 bg-rose-950/50 border-rose-500/30',
    emerald: 'text-emerald-300 bg-emerald-950/50 border-emerald-500/30',
  };

  return (
    <div
      className={`glass-panel rounded-xl p-4 sm:p-5 transition-all duration-300 relative overflow-hidden group border border-white/10 ${
        glowColors[chosenVariant] || glowColors.cyan
      }`}
    >
      {/* Top subtle metallic bevel highlight */}
      <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-white/15 to-transparent" />

      <div className="flex items-center justify-between mb-2.5">
        <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-slate-400 font-sans">
          {title}
        </span>
        {Icon && (
          <div className={`p-1.5 rounded-lg border ${iconColors[chosenVariant] || iconColors.cyan}`}>
            <Icon className="w-3.5 h-3.5" />
          </div>
        )}
      </div>

      <div className="flex items-baseline space-x-2">
        {loading ? (
          <div className="h-8 w-20 bg-slate-800 animate-pulse rounded" />
        ) : (
          <div className="text-xl sm:text-2xl font-black font-mono tracking-tight text-white group-hover:text-amber-300 transition-colors">
            {typeof value === 'number' ? value.toLocaleString() : value}
          </div>
        )}
        {badge && (
          <span
            className={`text-[10px] font-mono px-1.5 py-0.5 rounded border font-semibold ${
              badgeColors[chosenVariant] || badgeColors.cyan
            }`}
          >
            {badge}
          </span>
        )}
      </div>

      {(subtitle || trend) && (
        <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400 font-mono">
          {subtitle && <span className="truncate">{subtitle}</span>}
          {trend && <span className="text-emerald-400 font-semibold">{trend}</span>}
        </div>
      )}
    </div>
  );
};
