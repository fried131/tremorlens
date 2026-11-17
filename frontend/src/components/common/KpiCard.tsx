import React from 'react';
import { LucideIcon } from 'lucide-react';

interface KpiCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon?: LucideIcon;
  badge?: string;
  variant?: 'lime' | 'olive' | 'cyan' | 'blue' | 'amber' | 'red' | 'emerald' | 'gold';
  badgeVariant?: 'lime' | 'olive' | 'cyan' | 'blue' | 'amber' | 'red' | 'emerald' | 'gold';
  trend?: string;
  loading?: boolean;
}

export const KpiCard: React.FC<KpiCardProps> = ({
  title,
  value,
  subtitle,
  icon: Icon,
  badge,
  variant = 'lime',
  badgeVariant,
  trend,
  loading = false,
}) => {
  const chosenVariant = badgeVariant || variant;

  const glowColors: Record<string, string> = {
    lime: 'hover:border-tremor-lime/50 hover:shadow-[0_0_25px_rgba(215,255,82,0.18)]',
    olive: 'hover:border-[#A8E65A]/50 hover:shadow-[0_0_25px_rgba(168,230,90,0.18)]',
    cyan: 'hover:border-sky-500/40 hover:shadow-[0_0_20px_rgba(56,189,248,0.12)]',
    blue: 'hover:border-blue-500/40 hover:shadow-[0_0_20px_rgba(59,130,246,0.12)]',
    amber: 'hover:border-amber-500/40 hover:shadow-[0_0_20px_rgba(245,158,11,0.15)]',
    gold: 'hover:border-amber-400/40 hover:shadow-[0_0_20px_rgba(251,191,36,0.15)]',
    red: 'hover:border-rose-500/40 hover:shadow-[0_0_20px_rgba(244,63,94,0.15)]',
    emerald: 'hover:border-emerald-500/40 hover:shadow-[0_0_20px_rgba(16,185,129,0.15)]',
  };

  const iconColors: Record<string, string> = {
    lime: 'text-tremor-lime bg-tremor-lime/10 border-tremor-lime/25',
    olive: 'text-[#A8E65A] bg-[#A8E65A]/10 border-[#A8E65A]/25',
    cyan: 'text-sky-400 bg-sky-500/10 border-sky-500/20',
    blue: 'text-blue-400 bg-blue-500/10 border-blue-500/20',
    amber: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
    gold: 'text-amber-300 bg-amber-400/10 border-amber-400/20',
    red: 'text-rose-400 bg-rose-500/10 border-rose-500/20',
    emerald: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
  };

  const badgeColors: Record<string, string> = {
    lime: 'text-tremor-lime bg-tremor-lime/10 border-tremor-lime/30',
    olive: 'text-[#A8E65A] bg-[#A8E65A]/10 border-[#A8E65A]/30',
    cyan: 'text-sky-300 bg-sky-950/50 border-sky-500/30',
    blue: 'text-blue-300 bg-blue-950/50 border-blue-500/30',
    amber: 'text-amber-300 bg-amber-950/50 border-amber-500/30',
    gold: 'text-amber-300 bg-amber-950/60 border-amber-400/40',
    red: 'text-rose-300 bg-rose-950/50 border-rose-500/30',
    emerald: 'text-emerald-300 bg-emerald-950/50 border-emerald-500/30',
  };

  return (
    <div
      className={`glass-panel rounded-xl p-5 sm:p-6 transition-all duration-300 relative overflow-hidden group border border-tremor-border ${
        glowColors[chosenVariant] || glowColors.lime
      }`}
    >
      {/* Top subtle highlight */}
      <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-tremor-lime/30 to-transparent" />

      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-tremor-subtle font-sans">
          {title}
        </span>
        {Icon && (
          <div className={`p-2 rounded-lg border ${iconColors[chosenVariant] || iconColors.lime} transition-transform group-hover:scale-105`}>
            <Icon className="w-4 h-4" />
          </div>
        )}
      </div>

      <div className="flex items-baseline space-x-2.5">
        {loading ? (
          <div className="h-9 w-24 bg-tremor-surface animate-pulse rounded" />
        ) : (
          <div className="text-2xl sm:text-3xl font-extrabold font-mono tracking-tight text-white group-hover:text-tremor-lime transition-colors">
            {typeof value === 'number' ? value.toLocaleString() : value}
          </div>
        )}
        {badge && (
          <span
            className={`text-[10px] font-mono px-2 py-0.5 rounded border font-semibold ${
              badgeColors[chosenVariant] || badgeColors.lime
            }`}
          >
            {badge}
          </span>
        )}
      </div>

      {(subtitle || trend) && (
        <div className="mt-3 flex items-center justify-between text-xs text-tremor-subtle font-mono pt-2 border-t border-white/5">
          {subtitle && <span className="truncate">{subtitle}</span>}
          {trend && <span className="text-tremor-lime font-semibold">{trend}</span>}
        </div>
      )}
    </div>
  );
};
