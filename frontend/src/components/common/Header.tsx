import React, { useState, useEffect } from 'react';
import { Activity, Database, Search, Menu, Clock, Shield, LogOut, Lock } from 'lucide-react';

interface HeaderProps {
  onToggleSidebar: () => void;
  dbStatus?: { connected: boolean; count: number };
  onSearch?: (term: string) => void;
  currentUser?: string | null;
  onLogout?: () => void;
  onLockSite?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  onToggleSidebar,
  dbStatus = { connected: true, count: 104 },
  onSearch,
  currentUser,
  onLogout,
  onLockSite,
}) => {
  const [timeUtc, setTimeUtc] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setTimeUtc(now.toUTCString().slice(17, 25) + ' UTC');
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchTerm(e.target.value);
    if (onSearch) onSearch(e.target.value);
  };

  return (
    <header className="h-16 border-b border-tremor-border bg-tremor-darkest/90 backdrop-blur-md sticky top-0 z-40 px-4 lg:px-6 flex items-center justify-between">
      {/* Left branding */}
      <div className="flex items-center space-x-3">
        <button
          onClick={onToggleSidebar}
          className="p-2 rounded-lg hover:bg-tremor-surface text-slate-400 hover:text-white transition-colors lg:hidden"
          title="Toggle Navigation"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center space-x-2.5">
          <div className="relative">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-cyan-600 to-cyan-400 flex items-center justify-center text-slate-950 font-black shadow-lg shadow-cyan-500/20">
              <Activity className="w-4 h-4 stroke-[2.5]" />
            </div>
            <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-cyan-400 animate-ping opacity-75" />
          </div>

          <div>
            <div className="flex items-center space-x-2">
              <span className="font-bold text-base tracking-tight text-white font-sans">
                Tremor<span className="text-cyan-400">Lens</span>
              </span>
              <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-cyan-950/60 text-cyan-400 border border-cyan-800/50">
                PROD v2.0
              </span>
            </div>
            <p className="text-[10px] text-slate-400 font-medium hidden sm:block">
              Global Seismic Intelligence & Data Pipeline
            </p>
          </div>
        </div>
      </div>

      {/* Middle search bar */}
      <div className="hidden md:flex items-center flex-1 max-w-md mx-6">
        <div className="relative w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={handleSearchChange}
            placeholder="Search regions, event IDs, faults (e.g. Hindu Kush, Chaman)..."
            className="w-full bg-tremor-surface border border-tremor-border rounded-lg pl-9 pr-4 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500/50 focus:ring-1 focus:ring-cyan-500/30 transition-all font-mono"
          />
        </div>
      </div>

      {/* Right status badges */}
      <div className="flex items-center space-x-3">
        {/* UTC Clock */}
        <div className="hidden sm:flex items-center space-x-1.5 bg-tremor-surface border border-tremor-border px-2.5 py-1 rounded-md text-xs font-mono text-slate-300">
          <Clock className="w-3.5 h-3.5 text-cyan-400" />
          <span>{timeUtc || '00:00:00 UTC'}</span>
        </div>

        {/* Database Status */}
        <div className="flex items-center space-x-2 bg-tremor-surface border border-tremor-border px-3 py-1 rounded-md text-xs">
          <div className="relative flex items-center justify-center">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping absolute" />
          </div>
          <div className="flex items-center space-x-1 text-slate-300 font-mono text-[11px]">
            <Database className="w-3 h-3 text-emerald-400" />
            <span className="hidden sm:inline">NEON POSTGRESQL</span>
          </div>
        </div>

        {/* Operator Session Badge & Logout */}
        {currentUser && (
          <div className="flex items-center space-x-2 pl-2 border-l border-white/10">
            <div className="flex items-center space-x-1.5 px-2.5 py-1 rounded-md bg-cyan-950/40 border border-cyan-800/40 text-cyan-300 text-xs font-mono">
              <Shield className="w-3.5 h-3.5 text-cyan-400" />
              <span className="font-semibold">{currentUser}</span>
            </div>
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                className="p-1.5 rounded-md hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 border border-transparent hover:border-rose-500/30 transition-all cursor-pointer"
                title="Lock Session / Sign Out"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        {/* Lock Site Access Button */}
        {onLockSite && (
          <button
            type="button"
            onClick={onLockSite}
            className="flex items-center space-x-1.5 px-2.5 py-1 rounded-md bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 border border-white/10 hover:border-rose-500/30 text-xs font-mono transition-all cursor-pointer"
            title="Lock Site Access (Exit Platform)"
          >
            <Lock className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Lock Site</span>
          </button>
        )}
      </div>
    </header>
  );
};
