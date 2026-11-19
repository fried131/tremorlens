import React, { useState, useEffect } from 'react';
import { NavigationTab } from './types';
import { Sidebar } from './components/common/Sidebar';
import { Header } from './components/common/Header';
import { SecuritySettingsModal } from './components/common/SecuritySettingsModal';
import { fetchHealth, fetchKPIs, getAuthUser, clearAuthSession, isSiteUnlocked, lockSiteAccess, isSiteProtectionEnabled, fetchSecurityConfig } from './services/api';

// Views
import { SiteGateView } from './views/SiteGateView';
import { OverviewView } from './views/OverviewView';
import { GlobalMapView } from './views/GlobalMapView';
import { PakistanView } from './views/PakistanView';
import { ExplorerView } from './views/ExplorerView';
import { AnalyticsView } from './views/AnalyticsView';
import { ComparisonView } from './views/ComparisonView';
import { OperationsView } from './views/OperationsView';
import { QualityView } from './views/QualityView';
import { MonitorView } from './views/MonitorView';
import { AboutView } from './views/AboutView';

export const App: React.FC = () => {
  const [currentTab, setCurrentTab] = useState<NavigationTab>('overview');
  const [isCollapsed, setIsCollapsed] = useState<boolean>(false);
  const [isMobileOpen, setIsMobileOpen] = useState<boolean>(false);
  const [dbStatus, setDbStatus] = useState<{ connected: boolean; count: number }>({
    connected: true,
    count: 104,
  });
  const [currentUser, setCurrentUser] = useState<string | null>(() => getAuthUser()?.username ?? null);
  const [isSiteAuthenticated, setIsSiteAuthenticated] = useState<boolean>(() => isSiteUnlocked());
  const [isSecurityModalOpen, setIsSecurityModalOpen] = useState<boolean>(false);

  const handleLockSite = () => {
    if (isSiteProtectionEnabled()) {
      lockSiteAccess();
      setIsSiteAuthenticated(false);
    }
  };

  useEffect(() => {
    fetchSecurityConfig()
      .then((cfg) => {
        if (!cfg.site_password_enabled) {
          setIsSiteAuthenticated(true);
        } else if (!isSiteUnlocked()) {
          setIsSiteAuthenticated(false);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const handleAuth = () => {
      setCurrentUser(getAuthUser()?.username ?? null);
    };
    const handleSecurityConfig = () => {
      setIsSiteAuthenticated(isSiteUnlocked());
      setCurrentUser(getAuthUser()?.username ?? null);
    };
    window.addEventListener('tremorlens_auth_changed', handleAuth);
    window.addEventListener('tremorlens_security_config_changed', handleSecurityConfig);
    return () => {
      window.removeEventListener('tremorlens_auth_changed', handleAuth);
      window.removeEventListener('tremorlens_security_config_changed', handleSecurityConfig);
    };
  }, []);

  const handleLogout = () => {
    clearAuthSession();
    setCurrentUser(null);
    window.dispatchEvent(new Event('tremorlens_auth_changed'));
  };

  useEffect(() => {
    async function checkStatus() {
      try {
        const [health, kpis] = await Promise.all([
          fetchHealth().catch(() => ({ status: 'error' })),
          fetchKPIs().catch(() => null),
        ]);
        const connected = health.status === 'ok';
        const count = kpis?.total_earthquakes ?? 104;
        setDbStatus({ connected, count });
      } catch (err) {
        console.warn('Backend status check failed, using fallback display', err);
      }
    }
    checkStatus();
  }, []);

  const renderActiveView = () => {
    switch (currentTab) {
      case 'overview':
        return <OverviewView />;
      case 'map':
        return <GlobalMapView />;
      case 'pakistan':
        return <PakistanView />;
      case 'explorer':
        return <ExplorerView />;
      case 'analytics':
        return <AnalyticsView />;
      case 'comparison':
        return <ComparisonView />;
      case 'operations':
        return <OperationsView />;
      case 'quality':
        return <QualityView />;
      case 'monitor':
        return <MonitorView />;
      case 'about':
        return <AboutView />;
      default:
        return <OverviewView />;
    }
  };

  if (!isSiteAuthenticated && isSiteProtectionEnabled()) {
    return <SiteGateView onUnlock={() => setIsSiteAuthenticated(true)} />;
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-tremor-bg text-tremor-text">
      {/* Sidebar Navigation */}
      <Sidebar
        currentTab={currentTab}
        onSelectTab={setCurrentTab}
        isCollapsed={isCollapsed}
        onToggleCollapse={() => setIsCollapsed(!isCollapsed)}
        isMobileOpen={isMobileOpen}
        onCloseMobile={() => setIsMobileOpen(false)}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col h-full overflow-hidden min-w-0">
        {/* Persistent Top Header */}
        <Header
          onToggleSidebar={() => setIsMobileOpen(!isMobileOpen)}
          currentUser={currentUser}
          onLogout={handleLogout}
          onLockSite={handleLockSite}
          onOpenSecurity={() => setIsSecurityModalOpen(true)}
          onSearch={(term) => {
            if (term.trim() && currentTab !== 'explorer') {
              setCurrentTab('explorer');
            }
          }}
        />

        {/* Scrollable Main Viewport (Unrestricted, 100% Free Natural Scrolling & Mobile Smoothness) */}
        <main
          id="main-content-scroll"
          className="flex-1 overflow-y-auto p-2.5 sm:p-4 md:p-6 lg:p-8 bg-radial-gradient focus:outline-none scroll-smooth [overscroll-behavior-y:contain] [-webkit-overflow-scrolling:touch]"
        >
          <div className="max-w-7xl mx-auto space-y-6">
            {renderActiveView()}
          </div>
        </main>
      </div>

      {/* Security & Access Controls Modal */}
      <SecuritySettingsModal
        isOpen={isSecurityModalOpen}
        onClose={() => setIsSecurityModalOpen(false)}
        onLockSiteNow={handleLockSite}
      />
    </div>
  );
};

export default App;
