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
    { id: 'monitor', label: 'Pipeline Monitor', icon: Server, badge: 'ACTIVE' },
    { id: 'about', label: 'About TremorLens', icon: Info, section: 'DOCUMENTATION' },
  ];

  const handleSelect = (tab: NavigationTab) => {
    onSelectTab(tab);
    onCloseMobile();
  };

  return (
    <>
      {/* Mobile Backdrop - High z-index to overlay Leaflet and WebGL layers */}
      {isMobileOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[9998] lg:hidden"
        />
      )}

      {/* Sidebar Container - Top z-index ensures it renders above all maps, badges, and controls */}
      <aside
        className={`fixed lg:static top-0 bottom-0 left-0 z-[9999] lg:z-30 bg-tremor-darkest border-r border-tremor-border flex flex-col transition-all duration-300 ease-in-out shadow-2xl ${
          isCollapsed ? 'w-16' : 'w-64'
        } ${isMobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        {/* Navigation list */}
        <div className="flex-1 overflow-y-auto py-5 px-2.5 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentTab === item.id;

            return (
              <React.Fragment key={item.id}>
                {item.section && !isCollapsed && (
                  <div className="pt-4 pb-1.5 px-3 text-[10px] font-mono tracking-wider font-semibold text-tremor-muted uppercase">
                    {item.section}
                  </div>
                )}
                <button
                  onClick={() => handleSelect(item.id)}
                  title={isCollapsed ? item.label : undefined}
                  className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-lg text-xs font-medium transition-all group cursor-pointer relative ${
                    isActive
                      ? 'bg-tremor-surface text-tremor-lime border border-tremor-border font-semibold shadow-[0_0_12px_rgba(215,255,82,0.12)]'
                      : 'text-tremor-subtle hover:text-white hover:bg-tremor-surface/70 border border-transparent'
                  }`}
                >
                  {/* Active indicator bar */}
                  {isActive && (
                    <span className="absolute left-0 top-1.5 bottom-1.5 w-1 bg-tremor-lime rounded-r" />
                  )}

                  <Icon
                    className={`w-4 h-4 flex-shrink-0 transition-colors ${
                      isActive ? 'text-tremor-lime' : 'text-tremor-muted group-hover:text-tremor-subtle'
                    }`}
                  />
                  {!isCollapsed && (
                    <div className="flex-1 text-left truncate flex items-center justify-between">
                      <span className="truncate">{item.label}</span>
                      {item.badge && (
                        <span
                          className={`text-[9px] font-mono font-bold px-1.5 py-0.5 rounded border ${
                            item.badge === 'LIVE'
                              ? 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                              : item.badge === 'HOT'
                              ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                              : 'bg-tremor-lime/15 text-tremor-lime border-tremor-lime/30'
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

        {/* Footer with collapse toggle (Persistent Neon PostgreSQL status text removed per Ref Image 6) */}
        <div className="p-3 border-t border-tremor-border flex items-center justify-center">
          <button
            onClick={onToggleCollapse}
            className="p-1.5 rounded-md hover:bg-tremor-surface text-tremor-subtle hover:text-tremor-lime transition-colors hidden lg:block cursor-pointer"
            title={isCollapsed ? 'Expand Navigation' : 'Collapse Navigation'}
          >
            {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>
      </aside>
    </>
  );
};
