import React, { useState } from 'react';
import { Lock, KeyRound, Eye, EyeOff, AlertCircle, X, Shield, RefreshCw } from 'lucide-react';
import { loginUser } from '../../services/api';

interface OperatorAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (username: string) => void;
  actionTitle?: string;
}

export const OperatorAuthModal: React.FC<OperatorAuthModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  actionTitle = 'Start Data Capture',
}) => {
  const [username, setUsername] = useState('ronaldo');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!username.trim() || !password) {
      setError('Please provide both username and password.');
      return;
    }

    setLoading(true);
    try {
      const user = await loginUser(username, password);
      window.dispatchEvent(new Event('tremorlens_auth_changed'));
      onSuccess(user.username);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Invalid operator credentials. Access denied.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn">
      <div
        className="w-full max-w-md bg-gradient-to-b from-[#151A17] to-[#090C0B] border border-tremor-border rounded-2xl p-6 sm:p-7 shadow-2xl relative overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top glowing ambient line */}
        <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-tremor-lime to-transparent" />

        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-tremor-subtle hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Header */}
        <div className="flex items-center space-x-3.5 mb-5">
          <div className="w-11 h-11 rounded-xl bg-tremor-lime/10 border border-tremor-lime/30 flex items-center justify-center text-tremor-lime shadow-md shadow-tremor-lime/10">
            <Lock className="w-5 h-5 stroke-[2.2]" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white font-sans flex items-center space-x-2">
              <span>Operator Authorization</span>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-tremor-lime/15 text-tremor-lime border border-tremor-lime/30 font-semibold">
                RESTRICTED
              </span>
            </h3>
            <p className="text-xs text-tremor-subtle mt-0.5">
              Credentials required to execute: <span className="text-tremor-lime font-medium">{actionTitle}</span>
            </p>
          </div>
        </div>

        {/* Error Notice */}
        {error && (
          <div className="mb-4 p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-mono text-tremor-subtle mb-1.5 flex items-center space-x-1.5">
              <Shield className="w-3.5 h-3.5 text-tremor-lime" />
              <span>Operator Username</span>
            </label>
            <input
              type="text"
              required
              autoFocus
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Operator username"
              className="w-full bg-[#101412] border border-tremor-border rounded-lg px-3.5 py-2.5 text-sm text-white placeholder-tremor-muted font-mono focus:outline-none focus:border-tremor-lime focus:ring-1 focus:ring-tremor-lime/40 transition-all"
            />
          </div>

          <div>
            <label className="block text-xs font-mono text-tremor-subtle mb-1.5 flex items-center space-x-1.5">
              <KeyRound className="w-3.5 h-3.5 text-amber-400" />
              <span>Operator Password</span>
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full bg-[#101412] border border-tremor-border rounded-lg pl-3.5 pr-10 py-2.5 text-sm text-white placeholder-tremor-muted font-mono focus:outline-none focus:border-tremor-lime focus:ring-1 focus:ring-tremor-lime/40 transition-all"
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

          {/* Action buttons */}
          <div className="pt-2 flex items-center space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 px-4 rounded-lg bg-white/5 hover:bg-white/10 text-tremor-subtle font-mono text-xs uppercase tracking-wider transition-colors border border-tremor-border cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 py-2.5 px-4 rounded-lg bg-gradient-to-r from-tremor-lime to-tremor-green text-slate-950 font-bold font-mono text-xs uppercase tracking-wider hover:brightness-110 active:scale-[0.98] transition-all shadow-lg shadow-tremor-lime/20 flex items-center justify-center space-x-2 disabled:opacity-50 cursor-pointer"
            >
              {loading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Verifying...</span>
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4 stroke-[2.5]" />
                  <span>Authorize & Run</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
