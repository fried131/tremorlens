import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  Shield,
  Lock,
  KeyRound,
  X,
  CheckCircle2,
  AlertTriangle,
  Globe,
  Terminal,
  LogOut,
  Eye,
  EyeOff,
  RefreshCw,
} from 'lucide-react';
import {
  isSiteProtectionEnabled,
  isOperatorProtectionEnabled,
  fetchSecurityConfig,
  updateSecurityConfig,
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
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Password confirmation sub-state for updating enable/disable toggles
  const [pendingChange, setPendingChange] = useState<{
    setting: 'site' | 'operator';
    newValue: boolean;
  } | null>(null);
  const [authPassword, setAuthPassword] = useState<string>('');
  const [showAuthPassword, setShowAuthPassword] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  useEffect(() => {
    if (isOpen) {
      setFeedbackMsg(null);
      setPendingChange(null);
      setAuthPassword('');
      setCurrentUser(getAuthUser()?.username ?? null);

      // Always fetch latest server configuration from Neon PostgreSQL
      fetchSecurityConfig()
        .then((cfg) => {
          setSiteProtection(cfg.site_password_enabled);
          setOperatorProtection(cfg.operator_password_enabled);
        })
        .catch(() => {});
    }
  }, [isOpen]);

  if (!isOpen || typeof document === 'undefined') return null;

  // Triggered when user clicks either toggle switch
  const initiateToggle = (setting: 'site' | 'operator', newValue: boolean) => {
    setFeedbackMsg(null);
    setAuthPassword('');
    setPendingChange({ setting, newValue });
  };

  // Submit password to backend to authorized modification
  const handleConfirmChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingChange) return;

    if (!authPassword.trim()) {
      setFeedbackMsg({
        type: 'error',
        text: 'Please enter your administrator password to proceed.',
      });
      return;
    }

    setIsSubmitting(true);
    setFeedbackMsg(null);

    try {
      const payload: {
        site_password_enabled?: boolean;
        operator_password_enabled?: boolean;
        password: string;
      } = {
        password: authPassword.trim(),
      };

      if (pendingChange.setting === 'site') {
        payload.site_password_enabled = pendingChange.newValue;
      } else {
        payload.operator_password_enabled = pendingChange.newValue;
      }

      const updated = await updateSecurityConfig(payload);
      setSiteProtection(updated.site_password_enabled);
      setOperatorProtection(updated.operator_password_enabled);

      const label =
        pendingChange.setting === 'site'
          ? 'Website Gatekeeper'
          : 'Ingestion Controls';
      const statusText = pendingChange.newValue ? 'enabled' : 'disabled';

      setFeedbackMsg({
        type: 'success',
        text: `${label} password successfully ${statusText} across all devices.`,
      });

      setPendingChange(null);
      setAuthPassword('');
    } catch (err: any) {
      setFeedbackMsg({
        type: 'error',
        text: err?.message || 'Access Denied: Incorrect password. Verification failed.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancelPending = () => {
    setPendingChange(null);
    setAuthPassword('');
    setFeedbackMsg(null);
  };

  const handleLogoutOperator = () => {
    clearAuthSession();
    setCurrentUser(null);
    setFeedbackMsg({
      type: 'success',
      text: 'Operator session terminated. Controls are now locked.',
    });
  };

  return createPortal(
    <div style={{ position: 'relative', zIndex: 99999 }}>
      {/* Dimmed Backdrop */}
      <div
        onClick={onClose}
        style={{ zIndex: 99998 }}
        className="fixed inset-0 bg-black/80 backdrop-blur-sm transition-opacity animate-in fade-in duration-200 cursor-pointer"
      />

      {/* Modal Dialog */}
      <div
        style={{ zIndex: 99999 }}
        className="fixed inset-0 flex items-center justify-center p-4 pointer-events-none"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-lg bg-[#0F1411] border border-[#232F26] rounded-2xl shadow-2xl p-6 sm:p-7 text-[#F2F5EF] pointer-events-auto space-y-5 relative overflow-hidden animate-in zoom-in-95 duration-200"
        >
          {/* Top Decorative Glow Line */}
          <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-[#D7FF52] to-transparent" />

          {/* Header */}
          <div className="flex items-center justify-between pb-3.5 border-b border-[#232F26]">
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

          {/* Feedback Toast */}
          {feedbackMsg && (
            <div
              className={`p-3 rounded-xl border text-xs font-mono flex items-center space-x-2 animate-in fade-in duration-200 ${
                feedbackMsg.type === 'success'
                  ? 'bg-[#D7FF52]/10 border-[#D7FF52]/30 text-[#D7FF52]'
                  : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
              }`}
            >
              {feedbackMsg.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-[#D7FF52]" />
              ) : (
                <AlertTriangle className="w-4 h-4 flex-shrink-0 text-rose-400" />
              )}
              <span>{feedbackMsg.text}</span>
            </div>
          )}

          {/* Inline Password Confirmation Form (Required for any toggle update) */}
          {pendingChange && (
            <form
              onSubmit={handleConfirmChange}
              className="p-4 rounded-xl bg-[#181F1A] border border-[#D7FF52]/40 shadow-xl space-y-3 animate-in fade-in duration-200"
            >
              <div className="flex items-center space-x-2 text-xs font-mono font-bold text-[#D7FF52]">
                <Lock className="w-3.5 h-3.5 text-[#D7FF52]" />
                <span>
                  ADMIN PASSWORD CONFIRMATION REQUIRED
                </span>
              </div>
              <p className="text-xs text-[#A1AAA1] leading-relaxed">
                Confirm your password to{' '}
                <strong className={pendingChange.newValue ? 'text-[#D7FF52]' : 'text-rose-400'}>
                  {pendingChange.newValue ? 'ENABLE' : 'DISABLE'}
                </strong>{' '}
                the{' '}
                {pendingChange.setting === 'site'
                  ? 'Website Access Gatekeeper'
                  : 'Start / Stop Ingestion Password'}
                .
              </p>

              <div className="relative">
                <input
                  type={showAuthPassword ? 'text' : 'password'}
                  autoFocus
                  placeholder="Enter administrator password..."
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  disabled={isSubmitting}
                  className="w-full bg-[#0D120F] border border-[#232F26] rounded-xl px-3.5 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#D7FF52] pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowAuthPassword(!showAuthPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#A1AAA1] hover:text-white"
                >
                  {showAuthPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>

              <div className="flex items-center justify-end space-x-2 pt-1 font-mono text-xs">
                <button
                  type="button"
                  onClick={handleCancelPending}
                  disabled={isSubmitting}
                  className="px-3 py-1.5 rounded-lg bg-[#151A17] hover:bg-[#1E2621] text-[#A1AAA1] hover:text-white border border-[#232F26] transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || !authPassword.trim()}
                  className="px-3.5 py-1.5 rounded-lg bg-[#D7FF52] hover:bg-[#E5FF7F] text-[#090C0B] font-bold transition-all shadow-md cursor-pointer disabled:opacity-50 flex items-center space-x-1.5"
                >
                  {isSubmitting ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Verifying...</span>
                    </>
                  ) : (
                    <span>Confirm & Update</span>
                  )}
                </button>
              </div>
            </form>
          )}

          {/* Setting 1: Website Access Gatekeeper */}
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
                    When enabled, visiting or reloading the platform prompts for access credentials. When disabled, anyone can enter without a password.
                  </p>
                </div>
              </div>

              {/* Protected Toggle Switch */}
              <button
                type="button"
                onClick={() => initiateToggle('site', !siteProtection)}
                className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  siteProtection ? 'bg-[#D7FF52]' : 'bg-[#232F26]'
                }`}
                role="switch"
                aria-checked={siteProtection}
                title="Click to toggle (Password required)"
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-[#0D120F] shadow-lg ring-0 transition duration-200 ease-in-out ${
                    siteProtection ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Quick Lock Action (Available only when site protection is active) */}
            <div className="pt-2.5 border-t border-[#232F26]/70 flex items-center justify-between text-xs font-mono">
              <span className="text-[#A1AAA1] text-[11px]">
                {siteProtection
                  ? 'Status: Password protection active'
                  : 'Status: Site is openly accessible'}
              </span>
              {siteProtection && (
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
              )}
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
                    When enabled, clicking <strong>START CAPTURE</strong>, <strong>STOP</strong>, or <strong>RESET DATASET</strong> prompts for operator credentials. When disabled, anyone can capture and reset without a password.
                  </p>
                </div>
              </div>

              {/* Protected Toggle Switch */}
              <button
                type="button"
                onClick={() => initiateToggle('operator', !operatorProtection)}
                className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  operatorProtection ? 'bg-[#D7FF52]' : 'bg-[#232F26]'
                }`}
                role="switch"
                aria-checked={operatorProtection}
                title="Click to toggle (Password required)"
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-[#0D120F] shadow-lg ring-0 transition duration-200 ease-in-out ${
                    operatorProtection ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Operator Session Controls */}
            <div className="pt-2.5 border-t border-[#232F26]/70 flex items-center justify-between text-xs font-mono">
              <span className="text-[#A1AAA1] text-[11px]">
                {operatorProtection
                  ? 'Status: Password protection active'
                  : 'Status: Ingestion is openly accessible'}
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
          <div className="flex items-center justify-end space-x-3 pt-1">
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
