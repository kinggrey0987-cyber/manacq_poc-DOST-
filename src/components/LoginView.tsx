'use client';

import React, { useState } from 'react';
import { SessionUser } from '@/lib/types';
import { DEMO_ACCOUNTS, DEMO_DEFAULT_PASSWORD } from '@/lib/demoAccounts';
import {
  Fish,
  ShieldCheck,
  Lock,
  User,
  Anchor,
  Building2,
  BarChart3,
  AlertCircle,
  LogIn,
} from 'lucide-react';

interface LoginViewProps {
  onLoginSuccess: (user: SessionUser) => void;
}

export const LoginView: React.FC<LoginViewProps> = ({ onLoginSuccess }) => {
  const [username, setUsername] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const performLogin = async (u: string, p: string) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: u, password: p }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setErrorMsg(json.error || 'Authentication failed');
        return;
      }
      onLoginSuccess(json.user);
    } catch (err: any) {
      setErrorMsg(err.message || 'Network error while signing in.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    performLogin(username, password);
  };

  const coopAccounts = DEMO_ACCOUNTS.filter((a) => a.role === 'COOPERATIVE_OFFICER');
  const msmeAccounts = DEMO_ACCOUNTS.filter((a) => a.role === 'MSME_OPERATOR');
  const bfarAccounts = DEMO_ACCOUNTS.filter((a) => a.role === 'BFAR_ANALYST');

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-ocean-950 to-slate-900 flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl w-full mx-auto space-y-6">
        {/* Institutional Header */}
        <div className="text-center text-white space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-900/70 border border-sky-700 text-sky-300 text-xs font-semibold">
            <ShieldCheck className="w-4 h-4" />
            <span>DOST-PCAARRD / PCIEERD • Role-Based Access Control</span>
          </div>
          <div className="flex items-center justify-center gap-3 pt-1">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-ocean-500 to-teal-500 flex items-center justify-center shadow-lg">
              <Fish className="w-6 h-6 text-white transform -rotate-12" />
            </div>
            <h1 className="text-3xl font-black tracking-tight">AquaTrace</h1>
          </div>
          <p className="text-xs text-slate-300 max-w-xl mx-auto">
            Harvest Forecasting &amp; Cold Chain Traceability System for Northern Negros Occidental
            (Rieny P. Hulleza • BSIS-4A, CHMSU Talisay Campus)
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Standard Login Form (5 Cols) */}
          <div className="lg:col-span-5 bg-white rounded-2xl shadow-2xl p-6 border border-slate-200">
            <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2 pb-3 border-b border-slate-100">
              <Lock className="w-4 h-4 text-ocean-600" />
              <span>Sign In to Your Authorized Role</span>
            </h2>

            {errorMsg && (
              <div className="mt-4 bg-red-50 border border-red-200 text-red-800 rounded-xl p-3 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4 mt-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Username</label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="e.g., coop.magalona or bfar.region6"
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-slate-900 focus:outline-none focus:ring-2 focus:ring-ocean-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter account password"
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-slate-900 focus:outline-none focus:ring-2 focus:ring-ocean-500"
                  />
                </div>
                <p className="text-[10px] text-slate-400 mt-1">
                  Demo password: <code className="font-mono text-slate-600">{DEMO_DEFAULT_PASSWORD}</code>
                </p>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-ocean-600 to-sky-600 hover:from-ocean-700 hover:to-sky-700 text-white font-extrabold text-xs shadow-md flex items-center justify-center gap-2 transition-all"
              >
                <LogIn className="w-4 h-4" />
                <span>{loading ? 'Verifying session...' : 'Sign In'}</span>
              </button>
            </form>

            <div className="mt-5 pt-4 border-t border-slate-100 text-[11px] text-slate-500 space-y-1">
              <p className="font-bold text-slate-700">Strict Role Isolation Active:</p>
              <p>• Cooperatives log &amp; view catches only for their assigned landing port.</p>
              <p>• MSMEs advance cold-chain custody only for assigned batches.</p>
              <p>• Only BFAR / MAO controls official PAGASA Gale Warnings &amp; exports.</p>
            </div>
          </div>

          {/* 1-Click Demo Role Sign-In Cards (7 Cols) */}
          <div className="lg:col-span-7 bg-white/95 rounded-2xl shadow-2xl p-6 border border-slate-200 space-y-4">
            <div className="pb-2 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  1-Click Demo Accounts (For Live POC Presentation)
                </h3>
                <p className="text-[11px] text-slate-500">
                  Signs in via real HTTP-only encrypted session cookies with backend RBAC enforcement.
                </p>
              </div>
            </div>

            {/* BFAR Regulator */}
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-teal-700 flex items-center gap-1 mb-1.5">
                <BarChart3 className="w-3.5 h-3.5" /> BFAR Region VI &amp; MAO (Corridor Regulator + Gale Warning Authority)
              </span>
              <div className="grid grid-cols-1 gap-2">
                {bfarAccounts.map((acc) => (
                  <button
                    key={acc.username}
                    type="button"
                    disabled={loading}
                    onClick={() => performLogin(acc.username, DEMO_DEFAULT_PASSWORD)}
                    className="p-2.5 rounded-xl border border-teal-200 bg-teal-50/70 hover:bg-teal-100/70 text-left transition-colors flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-xs font-extrabold text-teal-950">{acc.fullName}</p>
                      <p className="text-[11px] text-teal-800">{acc.scopeLabel}</p>
                    </div>
                    <span className="text-[10px] font-mono font-bold px-2 py-1 rounded bg-white border border-teal-200 text-teal-800">
                      {acc.username} →
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* MSME Operators */}
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-crab-700 flex items-center gap-1 mb-1.5">
                <Building2 className="w-3.5 h-3.5" /> MSME Processing Plants (Forecast + QR Custody Advancement)
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {msmeAccounts.map((acc) => (
                  <button
                    key={acc.username}
                    type="button"
                    disabled={loading}
                    onClick={() => performLogin(acc.username, DEMO_DEFAULT_PASSWORD)}
                    className="p-2.5 rounded-xl border border-orange-200 bg-orange-50/50 hover:bg-orange-100/60 text-left transition-colors"
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-extrabold text-slate-900 truncate">{acc.fullName}</p>
                      <span className="text-[10px] font-mono text-crab-700 font-bold">{acc.username}</span>
                    </div>
                    <p className="text-[10px] text-slate-600 truncate mt-0.5">{acc.scopeLabel}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* Cooperative Officers */}
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-ocean-700 flex items-center gap-1 mb-1.5">
                <Anchor className="w-3.5 h-3.5" /> Cooperative Dock Officers (Offline Logging + Own-Port Forecast)
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {coopAccounts.map((acc) => (
                  <button
                    key={acc.username}
                    type="button"
                    disabled={loading}
                    onClick={() => performLogin(acc.username, DEMO_DEFAULT_PASSWORD)}
                    className="p-2.5 rounded-xl border border-sky-200 bg-sky-50/50 hover:bg-sky-100/60 text-left transition-colors"
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-extrabold text-slate-900 truncate">{acc.fullName}</p>
                      <span className="text-[10px] font-mono text-ocean-700 font-bold">{acc.username}</span>
                    </div>
                    <p className="text-[10px] text-slate-600 truncate mt-0.5">{acc.scopeLabel}</p>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
