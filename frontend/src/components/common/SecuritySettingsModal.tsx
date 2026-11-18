import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  Shield,
  Lock,
  Unlock,
  KeyRound,
  X,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Globe,
  Terminal,
  LogOut,
  Sparkles,
} from 'lucide-react';
import {
  isSiteProtectionEnabled,
  setSiteProtectionEnabled,
  isOperatorProtectionEnabled,
  setOperatorProtectionEnabled,
  lockSiteAccess,
  clearAuthSession,
  getAuthUser,
} from '../../services/api';

interface SecuritySettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLockSiteNow: () => void;
}

export const SecuritySettingsModal: React.FC<SecuritySettingsModalProps> = ({
  isOpen,
  onClose,
  onLockSiteNow,
}) => {
  const [siteProtection, setSiteProtection] = useState<boolean>(() => isSiteProtectionEnabled());
  const [operatorProtection, setOperatorProtection] = useState<boolean>(() => isOperatorProtectionEnabled());
  const [currentUser, setCurrentUser] = useState<string | null>(() => getAuthUser()?.username ?? null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setSiteProtection(isSiteProtectionEnabled());
      setOperatorProtection(isOperatorProtectionEnabled());
      setCurrentUser(getAuthUser()?.username ?? null);
      setFeedbackMsg(null);
    }
  }, [isOpen]);

  if (!isOpen || typeof document === 'undefined') return null;

  const handleToggleSite = (enabled: boolean) => {
    setSiteProtection(enabled);
    setSiteProtectionEnabled(enabled);
    if (enabled) {
      setFeedbackMsg('Site password enabled. Reload the site or click "Lock Site Now" to require password.');
    } else {
      setFeedbackMsg('Site password disabled. Visitors can now access the site directly without password.');
    }
  };

  const handleToggleOperator = (enabled: boolean) => {
    setOperatorProtection(enabled);
    setOperatorProtectionEnabled(enabled);
    if (enabled) {
      setFeedbackMsg('Operator password enabled. Starting or stopping data capture now requires password.');
    } else {
      setFeedbackMsg('Operator password disabled. Start/Stop/Reset buttons can now be used without password.');
    }
  };

  const handleLogoutOperator = () => {
    clearAuthSession();
    setCurrentUser(null);
    setFeedbackMsg('Operator session ended. Ingestion controls are now locked.');
  };

  const handleReloadSite = () => {
    window.location.reload();
  };

  return createPortal(
    <div style={{ position: 'relative', zIndex: 99999 }}>
      {/* Dimmed Backdrop */}
      <div
        onClick={onClose}
        style={{ zIndex: 99998 }}
        className="fixed inset-0 bg-black/75 backdrop-blur-sm transition-opacity animate-in fade-in duration-200 cursor-pointer"
      />

      {/* Modal Dialog */}
      <div
        style={{ zIndex: 99999 }}
        className="fixed inset-0 flex items-center justify-center p-4 pointer-events-none"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-lg bg-[#0F1411] border border-[#232F26] rounded-2xl shadow-2xl p-6 sm:p-7 text-[#F2F5EF] pointer-events-auto space-y-6 relative overflow-hidden animate-in zoom-in-95 duration-200"
        >
          {/* Top Decorative Glow Line */}
          <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-[#D7FF52] to-transparent" />

          {/* Header */}
          <div className="flex items-center justify-between pb-4 border-b border-[#232F26]">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl bg-[#D7FF52]/10 border border-[#D7FF52]/30 flex items-center justify-center text-[#D7FF52]">
                <Shield className="w-5 h-5 stroke-[2.2]" />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-bold text-white font-sans tracking-wide">
                  Security & Access Controls
                </h2>
                <p className="text-xs text-[#A1AAA1] font-mono mt-0.5">
                  Manage website gatekeeper and ingestion control passwords
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg bg-[#151A17] hover:bg-[#1E2621] border border-[#232F26] text-[#A1AAA1] hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Feedback Message Toast */}
          {feedbackMsg && (
            <div className="p-3 rounded-xl bg-[#D7FF52]/10 border border-[#D7FF52]/30 text-xs font-mono text-[#D7FF52] flex items-center space-x-2 animate-in fade-in duration-200">
              <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-[#D7FF52]" />
              <span>{feedbackMsg}</span>
            </div>
          )}

          {/* Setting 1: Website Access Password */}
          <div className="glass-panel p-4 rounded-xl border border-[#232F26] space-y-3 bg-[#131915]">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start space-x-3">
                <div className="w-8 h-8 rounded-lg bg-[#00C6C8]/10 border border-[#00C6C8]/30 flex items-center justify-center text-[#00C6C8] mt-0.5">
                  <Globe className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center space-x-2">
                    <span className="font-bold text-white text-sm font-sans">
                      Website Access Gatekeeper
                    </span>
                    <span
                      className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded uppercase ${
                        siteProtection
                          ? 'bg-[#D7FF52]/15 text-[#D7FF52] border border-[#D7FF52]/30'
                          : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                      }`}
                    >
                      {siteProtection ? 'PASSWORD ENABLED' : 'DISABLED (OPEN)'}
                    </span>
                  </div>
                  <p className="text-xs text-[#A1AAA1] mt-1 leading-relaxed">
                    When enabled, visiting or reloading the platform prompts for credentials (<code className="text-[#D7FF52]">bugatti</code> / <code className="text-[#D7FF52]">microchironn0</code>). When disabled, anyone can enter without a password.
                  </p>
                </div>
              </div>

              {/* Toggle Switch */}
              <button
                type="button"
                onClick={() => handleToggleSite(!siteProtection)}
                className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  siteProtection ? 'bg-[#D7FF52]' : 'bg-[#232F26]'
                }`}
                role="switch"
                aria-checked={siteProtection}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-[#0D120F] shadow-lg ring-0 transition duration-200 ease-in-out ${
                    siteProtection ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Quick Action: Lock or Reload */}
            <div className="pt-2.5 border-t border-[#232F26]/70 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
              <span className="text-[#A1AAA1] text-[11px]">
                Credentials: <strong className="text-white">bugatti</strong> : <strong className="text-white">microchironn0</strong>
              </span>
              <div className="flex items-center space-x-2">
                {siteProtection && (
                  <button
                    type="button"
                    onClick={handleReloadSite}
                    className="px-2.5 py-1 rounded-lg bg-[#151A17] hover:bg-[#1E2621] border border-[#232F26] text-xs text-[#A1AAA1] hover:text-white transition-colors cursor-pointer"
                  >
                    Reload Site
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onLockSiteNow();
                    onClose();
                  }}
                  className="px-2.5 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 text-xs transition-colors flex items-center space-x-1 cursor-pointer"
                >
                  <Lock className="w-3 h-3" />
                  <span>Lock Site Now</span>
                </button>
              </div>
            </div>
          </div>

          {/* Setting 2: Start / Stop Ingestion Password */}
          <div className="glass-panel p-4 rounded-xl border border-[#232F26] space-y-3 bg-[#131915]">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start space-x-3">
                <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 mt-0.5">
                  <Terminal className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center space-x-2">
                    <span className="font-bold text-white text-sm font-sans">
                      Start / Stop Ingestion Password
                    </span>
                    <span
                      className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded uppercase ${
                        operatorProtection
                          ? 'bg-[#D7FF52]/15 text-[#D7FF52] border border-[#D7FF52]/30'
                          : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                      }`}
                    >
                      {operatorProtection ? 'PASSWORD ENABLED' : 'DISABLED (OPEN)'}
                    </span>
                  </div>
                  <p className="text-xs text-[#A1AAA1] mt-1 leading-relaxed">
                    When enabled, clicking <strong>START CAPTURE</strong>, <strong>STOP</strong>, or <strong>RESET DATASET</strong> prompts for operator credentials (<code className="text-[#D7FF52]">ronaldo</code> / <code className="text-[#D7FF52]">messi9899</code>). When disabled, anyone can capture and reset without a password.
                  </p>
                </div>
              </div>

              {/* Toggle Switch */}
              <button
                type="button"
                onClick={() => handleToggleOperator(!operatorProtection)}
                className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  operatorProtection ? 'bg-[#D7FF52]' : 'bg-[#232F26]'
                }`}
                role="switch"
                aria-checked={operatorProtection}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-[#0D120F] shadow-lg ring-0 transition duration-200 ease-in-out ${
                    operatorProtection ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Operator Status & Controls */}
            <div className="pt-2.5 border-t border-[#232F26]/70 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
              <span className="text-[#A1AAA1] text-[11px]">
                Credentials: <strong className="text-white">ronaldo</strong> : <strong className="text-white">messi9899</strong>
              </span>
              {currentUser && (
                <button
                  type="button"
                  onClick={handleLogoutOperator}
                  className="px-2.5 py-1 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 text-xs transition-colors flex items-center space-x-1 cursor-pointer"
                >
                  <LogOut className="w-3 h-3" />
                  <span>Lock Controls ({currentUser})</span>
                </button>
              )}
            </div>
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end space-x-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl bg-[#D7FF52] hover:bg-[#E5FF7F] text-[#090C0B] font-bold text-xs font-mono uppercase tracking-wider transition-all cursor-pointer shadow-lg shadow-[#D7FF52]/20"
            >
              Done / Close
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
