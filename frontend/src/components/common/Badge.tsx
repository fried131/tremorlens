import React from 'react';

interface BadgeProps {
  children: React.ReactNode;
  variant?: 'lime' | 'cyan' | 'blue' | 'amber' | 'red' | 'emerald' | 'gray' | 'olive';
  size?: 'sm' | 'md';
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'lime',
  size = 'sm',
  className = '',
}) => {
  const variantStyles = {
    lime: 'bg-tremor-lime/10 text-tremor-lime border-tremor-lime/30 shadow-[0_0_8px_rgba(215,255,82,0.1)]',
    olive: 'bg-tremor-olive/30 text-tremor-green border-tremor-olive/50',
    cyan: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/25',
    blue: 'bg-blue-500/10 text-blue-400 border-blue-500/25',
    amber: 'bg-amber-500/10 text-amber-400 border-amber-500/25',
    red: 'bg-rose-500/10 text-rose-400 border-rose-500/25',
    emerald: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25',
    gray: 'bg-slate-500/10 text-tremor-subtle border-slate-500/20',
  };

  const sizeStyles = {
    sm: 'text-[10px] px-2 py-0.5',
    md: 'text-xs px-2.5 py-1',
  };

  return (
    <span
      className={`inline-flex items-center font-mono font-medium rounded-full border ${variantStyles[variant]} ${sizeStyles[size]} ${className}`}
    >
      {children}
    </span>
  );
};
