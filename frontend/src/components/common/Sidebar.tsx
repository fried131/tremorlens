import React from 'react';
import {
  LayoutDashboard,
  Globe2,
  Compass,
  Database,
  LineChart,
  GitCompare,
  Cpu,
  ShieldCheck,
  Server,
  Info,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
} from 'lucide-react';
import { NavigationTab } from '../../types';

interface SidebarProps {
  currentTab: NavigationTab;
  onSelectTab: (tab: NavigationTab) => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  onSelectTab,
  isCollapsed,
  onToggleCollapse,
  isMobileOpen,
  onCloseMobile,
}) => {
  const navItems: Array<{
    id: NavigationTab;
    label: string;
    icon: React.ElementType;
    badge?: string;
    section?: string;
  }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard, section: 'INTELLIGENCE' },
    { id: 'map', label: 'Global Earthquake Map', icon: Globe2, badge: 'LIVE' },
    { id: 'pakistan', label: 'Pakistan Intelligence', icon: Compass, badge: 'HOT' },
    { id: 'explorer', label: 'Earthquake Explorer', icon: Database },
    { id: 'analytics', label: 'Global Analytics', icon: LineChart, section: 'SCIENTIFIC' },
    { id: 'comparison', label: 'USGS vs EMSC', icon: GitCompare },
    { id: 'operations', label: 'Data Operations', icon: Cpu, section: 'DATA ENGINEERING' },
    { id: 'quality', label: 'Data Quality', icon: ShieldCheck },
    { id: 'monitor', label: 'Pipeline Monitor', icon: Server, badge: '1 RUN' },
    { id: 'about', label: 'About TremorLens', icon: Info, section: 'DOCUMENTATION' },
  ];

  const handleSelect = (tab: NavigationTab) => {
    onSelectTab(tab);
    onCloseMobile();
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {isMobileOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden"
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed lg:static top-0 bottom-0 left-0 z-50 bg-tremor-darkest border-r border-tremor-border flex flex-col transition-all duration-300 ${
          isCollapsed ? 'w-16' : 'w-64'
        } ${isMobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        {/* Navigation list */}
        <div className="flex-1 overflow-y-auto py-4 px-2 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentTab === item.id;

            return (
              <React.Fragment key={item.id}>
                {item.section && !isCollapsed && (
                  <div className="pt-4 pb-1 px-3 text-[10px] font-mono tracking-wider font-semibold text-slate-500 uppercase">
                    {item.section}
                  </div>
                )}
                <button
                  onClick={() => handleSelect(item.id)}
                  title={isCollapsed ? item.label : undefined}
                  className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-lg text-xs font-medium transition-all group ${
                    isActive
                      ? 'bg-cyan-500/10 text-cyan-300 border border-cyan-500/30 shadow-[0_0_15px_rgba(0,242,254,0.15)] font-semibold'
                      : 'text-slate-400 hover:text-white hover:bg-tremor-surface/80 border border-transparent'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 flex-shrink-0 transition-colors ${
                      isActive ? 'text-cyan-400' : 'text-slate-400 group-hover:text-slate-200'
                    }`}
                  />
                  {!isCollapsed && (
                    <div className="flex-1 text-left truncate flex items-center justify-between">
                      <span className="truncate">{item.label}</span>
                      {item.badge && (
                        <span
                          className={`text-[9px] font-mono font-bold px-1.5 py-0.2 rounded border ${
                            item.badge === 'LIVE'
                              ? 'bg-red-500/15 text-red-400 border-red-500/30'
                              : item.badge === 'HOT'
                              ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                              : 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </div>
                  )}
                </button>
              </React.Fragment>
            );
          })}
        </div>

        {/* Footer with collapse toggle */}
        <div className="p-3 border-t border-tremor-border flex items-center justify-between">
          {!isCollapsed && (
            <div className="text-[11px] font-mono text-slate-500 truncate">
              Neon PostgreSQL Connected
            </div>
          )}
          <button
            onClick={onToggleCollapse}
            className="p-1.5 rounded-md hover:bg-tremor-surface text-slate-400 hover:text-white transition-colors hidden lg:block mx-auto"
            title={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
          >
            {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>
      </aside>
    </>
  );
};
