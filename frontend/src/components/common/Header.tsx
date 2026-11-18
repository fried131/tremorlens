import React, { useState } from 'react';
import { Activity, Search, Menu, Shield, LogOut, Lock } from 'lucide-react';

interface HeaderProps {
  onToggleSidebar: () => void;
  onSearch?: (term: string) => void;
  currentUser?: string | null;
  onLogout?: () => void;
  onLockSite?: () => void;
  onOpenSecurity?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  onToggleSidebar,
  onSearch,
  currentUser,
  onLogout,
  onLockSite,
  onOpenSecurity,
}) => {
  const [searchTerm, setSearchTerm] = useState('');

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchTerm(e.target.value);
    if (onSearch) onSearch(e.target.value);
  };

  return (
    <header className="h-16 border-b border-tremor-border bg-tremor-darkest/95 backdrop-blur-md sticky top-0 z-40 px-4 lg:px-8 flex items-center justify-between">
      {/* Left branding */}
      <div className="flex items-center space-x-3.5">
        <button
          onClick={onToggleSidebar}
          className="p-2 rounded-lg hover:bg-tremor-surface text-tremor-subtle hover:text-white transition-colors lg:hidden cursor-pointer"
          title="Toggle Navigation"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center space-x-3">
          <div className="relative">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-tremor-olive to-tremor-lime flex items-center justify-center text-slate-950 font-black shadow-md shadow-tremor-lime/20">
              <Activity className="w-4 h-4 stroke-[2.5]" />
            </div>
            <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-tremor-lime animate-ping opacity-75" />
          </div>

          <div>
            <div className="flex items-center space-x-2">
              <span className="font-bold text-base tracking-tight text-white font-sans">
                Tremor<span className="text-tremor-lime">Lens</span>
              </span>
              <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-tremor-surface text-tremor-lime border border-tremor-border">
                PROD v2.0
              </span>
            </div>
            <p className="text-[10px] text-tremor-subtle font-medium hidden sm:block">
              Global Seismic Intelligence & Data Pipeline
            </p>
          </div>
        </div>
      </div>

      {/* Middle search bar */}
      <div className="hidden md:flex items-center flex-1 max-w-md mx-6">
        <div className="relative w-full">
          <Search className="w-4 h-4 text-tremor-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={handleSearchChange}
            placeholder="Search regions, event IDs, faults (e.g. Hindu Kush, Chaman)..."
            className="w-full bg-tremor-surface border border-tremor-border rounded-lg pl-9 pr-4 py-1.5 text-xs text-white placeholder-tremor-muted focus:outline-none focus:border-tremor-lime/60 focus:ring-1 focus:ring-tremor-lime/30 transition-all font-mono"
          />
        </div>
      </div>

      {/* Right controls: Operator session and Lock Site */}
      <div className="flex items-center space-x-3">
        {/* Operator Session Badge & Logout */}
        {currentUser && (
          <div className="flex items-center space-x-2">
            <div className="flex items-center space-x-1.5 px-2.5 py-1 rounded-md bg-tremor-surface border border-tremor-border text-tremor-lime text-xs font-mono">
              <Shield className="w-3.5 h-3.5 text-tremor-lime" />
              <span className="font-semibold">{currentUser}</span>
            </div>
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                className="p-1.5 rounded-md hover:bg-rose-500/20 text-tremor-subtle hover:text-rose-300 border border-transparent hover:border-rose-500/30 transition-all cursor-pointer"
                title="Lock Operator Controls"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        {/* Security / Lock Site Settings Button */}
        {(onOpenSecurity || onLockSite) && (
          <button
            type="button"
            onClick={onOpenSecurity || onLockSite}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-tremor-surface hover:bg-[#1E2621] text-tremor-subtle hover:text-[#D7FF52] border border-tremor-border hover:border-[#D7FF52]/40 text-xs font-mono transition-all cursor-pointer shadow-sm"
            title="Security Settings & Passwords"
          >
            <Lock className="w-3.5 h-3.5 text-tremor-lime" />
            <span>Lock Site</span>
          </button>
        )}
      </div>
    </header>
  );
};
