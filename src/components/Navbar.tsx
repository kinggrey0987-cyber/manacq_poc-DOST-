'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Language } from '@/lib/i18n';
import { SessionUser } from '@/lib/types';
import { DEMO_ACCOUNTS, DEMO_DEFAULT_PASSWORD } from '@/lib/demoAccounts';
import {
  Anchor,
  Fish,
  Building2,
  BarChart3,
  Wifi,
  WifiOff,
  RefreshCw,
  Globe,
  ShieldCheck,
  LogOut,
  Users,
  ChevronDown,
} from 'lucide-react';

interface NavbarProps {
  currentUser: SessionUser;
  onSwitchAccount: (username: string, password: string) => Promise<void>;
  onLogout: () => Promise<void>;
  lang: Language;
  onToggleLang: () => void;
  isOfflineMode: boolean;
  onToggleOfflineMode: () => void;
  pendingSyncCount: number;
  onSync: () => void;
  isSyncing: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentUser,
  onSwitchAccount,
  onLogout,
  lang,
  onToggleLang,
  isOfflineMode,
  onToggleOfflineMode,
  pendingSyncCount,
  onSync,
  isSyncing,
}) => {
  const [switchMenuOpen, setSwitchMenuOpen] = useState(false);
  const [switching, setSwitching] = useState(false);
  const switchMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!switchMenuOpen) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (switchMenuRef.current && !switchMenuRef.current.contains(e.target as Node)) {
        setSwitchMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [switchMenuOpen]);

  const roleBadge =
    currentUser.role === 'COOPERATIVE_OFFICER'
      ? {
          icon: <Anchor className="w-3.5 h-3.5 text-ocean-600" />,
          label: lang === 'en' ? 'Cooperative Officer' : 'Opisyal sang Kooperatiba',
          scope: currentUser.cooperative?.name || currentUser.municipality || 'Coastal Port',
          style: 'bg-sky-50 text-ocean-800 border-sky-200',
        }
      : currentUser.role === 'MSME_OPERATOR'
      ? {
          icon: <Building2 className="w-3.5 h-3.5 text-crab-600" />,
          label: lang === 'en' ? 'MSME Plant Operator' : 'Operador sang Planta',
          scope: currentUser.msme?.name || currentUser.municipality || 'Processing Plant',
          style: 'bg-orange-50 text-crab-800 border-orange-200',
        }
      : {
          icon: <BarChart3 className="w-3.5 h-3.5 text-teal-600" />,
          label: lang === 'en' ? 'BFAR VI & MAO Regulator' : 'Regulador sang BFAR kag MAO',
          scope: 'Northern Negros Corridor (All 4 LGUs)',
          style: 'bg-teal-50 text-teal-800 border-teal-200',
        };

  const handleQuickSwitch = async (username: string) => {
    setSwitching(true);
    try {
      await onSwitchAccount(username, DEMO_DEFAULT_PASSWORD);
      setSwitchMenuOpen(false);
    } finally {
      setSwitching(false);
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200 shadow-sm no-print">
      {/* Top DOST Institutional Sub-Bar */}
      <div className="bg-slate-900 text-white text-xs px-4 py-1.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 font-semibold text-sky-400">
            <ShieldCheck className="w-3.5 h-3.5" /> DOST-PCAARRD / PCIEERD
          </span>
          <span className="text-slate-400 hidden sm:inline">•</span>
          <span className="text-slate-300 hidden md:inline">
            RBAC Active • Northern Negros Coastal Corridor
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-slate-300 hidden sm:inline">
            Proponent: <strong className="text-white font-medium">Rieny P. Hulleza</strong> (BSIS-4A, CHMSU)
          </span>
          <span className="text-slate-500 hidden sm:inline">|</span>
          <button
            onClick={onToggleLang}
            className="flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-amber-300 transition-colors font-medium text-xs"
            title="Toggle English / Hiligaynon"
          >
            <Globe className="w-3 h-3" />
            <span>{lang === 'en' ? 'Hiligaynon (Switch)' : 'English (Switch)'}</span>
          </button>
        </div>
      </div>

      {/* Main Navbar Bar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between py-2.5 gap-3">
          {/* Logo & Identity */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-ocean-600 via-sky-600 to-teal-500 flex items-center justify-center text-white shadow-md shadow-sky-500/20">
              <Fish className="w-6 h-6 transform -rotate-12" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-xl tracking-tight bg-gradient-to-r from-ocean-700 to-sky-600 bg-clip-text text-transparent">
                  AquaTrace
                </span>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 border border-sky-300 uppercase">
                  Demo version
                </span>
              </div>
              <p className="text-xs text-slate-500 leading-none hidden sm:block">
                Harvest Forecasting &amp; Cold Chain Traceability
              </p>
            </div>
          </div>

          {/* Authenticated User & Locked Role Pill */}
          <div
            className={`flex items-center gap-2.5 px-3 py-1.5 rounded-xl border text-xs ${roleBadge.style}`}
          >
            {roleBadge.icon}
            <div>
              <div className="font-extrabold leading-tight flex items-center gap-1.5">
                <span>{currentUser.fullName}</span>
                <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-white/80 border border-current/20">
                  {roleBadge.label}
                </span>
              </div>
              <div className="text-[10px] opacity-80 leading-tight">{roleBadge.scope}</div>
            </div>
          </div>

          {/* Actions: Offline Mode (Cooperatives), Sync, Demo Account Switcher, Sign Out */}
          <div className="flex items-center gap-2 relative">
            {currentUser.role === 'COOPERATIVE_OFFICER' && (
              <>
                <button
                  onClick={onToggleOfflineMode}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                    isOfflineMode
                      ? 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100'
                      : 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                  }`}
                  title="Toggle Offline Dock Mode"
                >
                  {isOfflineMode ? (
                    <>
                      <WifiOff className="w-3.5 h-3.5 text-amber-600 animate-pulse" />
                      <span className="font-semibold">{lang === 'en' ? 'Offline' : 'Wala Net'}</span>
                    </>
                  ) : (
                    <>
                      <Wifi className="w-3.5 h-3.5 text-emerald-600" />
                      <span className="font-semibold">{lang === 'en' ? 'Online' : 'Konektado'}</span>
                    </>
                  )}
                </button>

                {pendingSyncCount > 0 && (
                  <button
                    onClick={onSync}
                    disabled={isSyncing || isOfflineMode}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold shadow-sm transition-all ${
                      isOfflineMode
                        ? 'bg-slate-200 text-slate-500 cursor-not-allowed border border-slate-300'
                        : 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white hover:from-blue-700 hover:to-indigo-700 animate-bounce'
                    }`}
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                    <span>
                      {isSyncing
                        ? lang === 'en'
                          ? 'Syncing...'
                          : 'Ginasabay...'
                        : `${pendingSyncCount} ${lang === 'en' ? 'Pending Sync' : 'I-sync'}`}
                    </span>
                  </button>
                )}
              </>
            )}

            {/* 1-Click Demo Account Switcher */}
            <div className="relative" ref={switchMenuRef}>
              <button
                type="button"
                disabled={isOfflineMode}
                onClick={() => setSwitchMenuOpen((v) => !v)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  isOfflineMode
                    ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                    : 'bg-slate-900 text-white border-slate-900 hover:bg-slate-800'
                }`}
                title={
                  isOfflineMode
                    ? 'Switch back to Online mode before switching accounts'
                    : 'Switch Demo Role Account'
                }
              >
                <Users className="w-3.5 h-3.5 text-sky-400" />
                <span>Switch Demo Role</span>
                <ChevronDown className="w-3.5 h-3.5" />
              </button>

              {switchMenuOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl shadow-2xl border border-slate-200 py-2 z-50 text-xs">
                  <div className="px-3 py-1.5 border-b border-slate-100">
                    <p className="font-extrabold text-slate-800">1-Click Demo Account Switch</p>
                    <p className="text-[10px] text-slate-500">
                      Re-authenticates via real HTTP-only session cookie
                    </p>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                    {DEMO_ACCOUNTS.map((acc) => {
                      const isCurrent = acc.username === currentUser.username;
                      return (
                        <button
                          key={acc.username}
                          type="button"
                          disabled={switching || isCurrent}
                          onClick={() => handleQuickSwitch(acc.username)}
                          className={`w-full text-left px-3 py-2 flex items-center justify-between gap-2 transition-colors ${
                            isCurrent ? 'bg-slate-100 opacity-70 cursor-default' : 'hover:bg-sky-50'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900 truncate">
                              {acc.fullName} {isCurrent && '(Active)'}
                            </p>
                            <p className="text-[10px] text-slate-500 truncate">{acc.scopeLabel}</p>
                          </div>
                          <span
                            className={`text-[9px] font-bold px-1.5 py-0.5 rounded border shrink-0 ${acc.badgeColor}`}
                          >
                            {acc.roleLabel.split(' ')[0]}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onLogout}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-red-50 hover:border-red-200 text-slate-600 hover:text-red-700 text-xs font-semibold transition-colors"
              title="Sign Out"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
