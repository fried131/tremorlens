import React, { useState, useEffect } from 'react';
import { Activity, Lock, KeyRound, Eye, EyeOff, AlertCircle, ArrowRight, RefreshCw, Shield, Globe2 } from 'lucide-react';
import { loginSiteGate, fetchSecurityConfig, isSiteProtectionEnabled } from '../services/api';

interface SiteGateViewProps {
  onUnlock: () => void;
}

export const SiteGateView: React.FC<SiteGateViewProps> = ({ onUnlock }) => {
  const [username, setUsername] = useState('bugatti');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isSiteProtectionEnabled()) {
      onUnlock();
      return;
    }
    fetchSecurityConfig().then((cfg) => {
      if (!cfg.site_password_enabled) {
        onUnlock();
      }
    }).catch(() => {});
  }, [onUnlock]);

  // If site protection is not enabled, NEVER display the login gatekeeper UI
  if (!isSiteProtectionEnabled()) {
    return null;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!username.trim() || !password) {
      setError('Please provide both username and password.');
      return;
    }

    setLoading(true);
    try {
      await loginSiteGate(username, password);
      onUnlock();
    } catch (err: any) {
      setError(err.message || 'Invalid credentials. Access denied.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-screen bg-[#090C0B] text-tremor-text flex flex-col justify-between p-4 sm:p-6 relative overflow-hidden font-sans select-none">
      {/* Background Decorative Ambient Grids & Lime Glows */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_80%_at_50%_-20%,rgba(215,255,82,0.12),rgba(0,0,0,0))]" />
      <div className="absolute -top-40 -right-40 w-96 h-96 bg-tremor-lime/8 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-emerald-500/8 rounded-full blur-3xl pointer-events-none" />

      {/* Subtle Grid Overlay */}
      <div
        className="absolute inset-0 opacity-[0.025] pointer-events-none"
        style={{
          backgroundImage: `linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)`,
          backgroundSize: '40px 40px',
        }}
      />

      {/* Top Branding Navigation */}
      <header className="relative z-10 max-w-5xl mx-auto w-full flex items-center justify-between py-2 border-b border-tremor-border">
        <div className="flex items-center space-x-2.5">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-tremor-olive to-tremor-lime flex items-center justify-center text-slate-950 font-black shadow-lg shadow-tremor-lime/20">
            <Activity className="w-4 h-4 stroke-[2.5]" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="font-bold text-base tracking-tight text-white font-sans">
                Tremor<span className="text-tremor-lime">Lens</span>
              </span>
              <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-tremor-surface text-tremor-lime border border-tremor-border font-medium">
                PROD v2.0
              </span>
            </div>
            <p className="text-[10px] text-tremor-subtle font-medium hidden sm:block">
              Global Seismic Intelligence & Data Pipeline
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2 text-xs font-mono text-tremor-lime">
          <span className="w-2 h-2 rounded-full bg-tremor-lime animate-pulse" />
          <span>GATEKEEPER ACTIVE</span>
        </div>
      </header>

      {/* Central Card */}
      <main className="relative z-10 flex items-center justify-center py-8">
        <div className="w-full max-w-md bg-gradient-to-b from-[#151A17]/95 to-[#090C0B]/98 border border-tremor-border rounded-2xl p-6 sm:p-8 shadow-2xl backdrop-blur-xl relative overflow-hidden">
          {/* Glowing Top Ambient Accent */}
          <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-tremor-lime to-transparent" />

          {/* Security Header */}
          <div className="text-center mb-6">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-tremor-lime/10 border border-tremor-lime/30 flex items-center justify-center text-tremor-lime shadow-lg shadow-tremor-lime/10 mb-3">
              <Lock className="w-6 h-6 stroke-[2.2]" />
            </div>
            <div className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-tremor-surface border border-tremor-border text-[10px] font-mono text-tremor-lime font-semibold uppercase tracking-wider mb-2">
              <Shield className="w-3 h-3 text-tremor-lime" />
              <span>Restricted Access Portal</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              Site Verification Required
            </h1>
            <p className="text-xs text-tremor-subtle mt-1.5 max-w-xs mx-auto leading-relaxed">
              Please enter access credentials to view global seismicity analytics and pipelines.
            </p>
          </div>

          {/* Error Message */}
          {error && (
            <div className="mb-5 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center space-x-2 animate-shake">
              <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          {/* Login Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-mono text-tremor-subtle mb-1.5 flex items-center space-x-1.5">
                <Globe2 className="w-3.5 h-3.5 text-tremor-lime" />
                <span>Username</span>
              </label>
              <input
                type="text"
                required
                autoFocus
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter username"
                className="w-full bg-[#101412] border border-tremor-border rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-tremor-muted font-mono focus:outline-none focus:border-tremor-lime focus:ring-1 focus:ring-tremor-lime/40 transition-all"
              />
            </div>

            <div>
              <label className="block text-xs font-mono text-tremor-subtle mb-1.5 flex items-center space-x-1.5">
                <KeyRound className="w-3.5 h-3.5 text-amber-400" />
                <span>Password</span>
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full bg-[#101412] border border-tremor-border rounded-xl pl-3.5 pr-10 py-2.5 text-sm text-white placeholder-tremor-muted font-mono focus:outline-none focus:border-tremor-lime focus:ring-1 focus:ring-tremor-lime/40 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-tremor-muted hover:text-white transition-colors cursor-pointer"
                  title={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-3 px-4 rounded-xl bg-gradient-to-r from-tremor-lime to-tremor-green text-slate-950 font-bold font-mono text-xs uppercase tracking-wider hover:brightness-110 active:scale-[0.98] transition-all shadow-lg shadow-tremor-lime/20 flex items-center justify-center space-x-2 disabled:opacity-50 cursor-pointer"
            >
              {loading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Verifying Credentials...</span>
                </>
              ) : (
                <>
                  <span>Enter TremorLens Platform</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Privacy Note */}
          <div className="mt-6 pt-4 border-t border-tremor-border text-center text-[11px] text-tremor-muted font-mono">
            Authorized Geodetic & Seismic Surveillance Access Only
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 text-center py-2 text-[11px] font-mono text-tremor-muted">
        TremorLens &copy; {new Date().getFullYear()} • Multi-Catalog FDSN Ingestion & Scientific Analytics
      </footer>
    </div>
  );
};
