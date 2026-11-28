'use client';

import React from 'react';
import { Language, translations } from '@/lib/i18n';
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
} from 'lucide-react';

export type ActiveRole = 'coop' | 'msme' | 'institutional';

interface NavbarProps {
  currentRole: ActiveRole;
  onSelectRole: (role: ActiveRole) => void;
  lang: Language;
  onToggleLang: () => void;
  isOfflineMode: boolean;
  onToggleOfflineMode: () => void;
  pendingSyncCount: number;
  onSync: () => void;
  isSyncing: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentRole,
  onSelectRole,
  lang,
  onToggleLang,
  isOfflineMode,
  onToggleOfflineMode,
  pendingSyncCount,
  onSync,
  isSyncing,
}) => {
  const t = translations[lang];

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
            Northern Negros Coastal Corridor (E.B. Magalona • Silay • Victorias • Cadiz)
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-slate-300">
            Proponent: <strong className="text-white font-medium">Rieny P. Hulleza</strong> (BSIS-4A, CHMSU Talisay)
          </span>
          <span className="text-slate-500">|</span>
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
        <div className="flex items-center justify-between h-16 gap-4">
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
                  DOST POC
                </span>
              </div>
              <p className="text-xs text-slate-500 leading-none hidden sm:block">
                Harvest Forecasting & Cold Chain Traceability System
              </p>
            </div>
          </div>

          {/* Role Navigation Pills */}
          <nav className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
            <button
              onClick={() => onSelectRole('coop')}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                currentRole === 'coop'
                  ? 'bg-white text-ocean-700 shadow-sm border border-slate-200/80'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Anchor className="w-3.5 h-3.5 text-ocean-600" />
              <span>{lang === 'en' ? 'Cooperative' : 'Kooperatiba'}</span>
            </button>

            <button
              onClick={() => onSelectRole('msme')}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                currentRole === 'msme'
                  ? 'bg-white text-crab-700 shadow-sm border border-slate-200/80'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Building2 className="w-3.5 h-3.5 text-crab-600" />
              <span>{lang === 'en' ? 'MSME Plant' : 'Planta sang MSME'}</span>
            </button>

            <button
              onClick={() => onSelectRole('institutional')}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                currentRole === 'institutional'
                  ? 'bg-white text-teal-700 shadow-sm border border-slate-200/80'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5 text-teal-600" />
              <span>{lang === 'en' ? 'BFAR & MAO' : 'BFAR kag MAO'}</span>
            </button>
          </nav>

          {/* Network Simulator & Sync Actions */}
          <div className="flex items-center gap-2">
            <button
              onClick={onToggleOfflineMode}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                isOfflineMode
                  ? 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100'
                  : 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
              }`}
              title="Click to toggle network simulation (Online / Offline mode)"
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

            {/* Offline Sync Badge & Button */}
            {pendingSyncCount > 0 && (
              <button
                onClick={onSync}
                disabled={isSyncing || isOfflineMode}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold shadow-sm transition-all ${
                  isOfflineMode
                    ? 'bg-slate-200 text-slate-500 cursor-not-allowed border border-slate-300'
                    : 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white hover:from-blue-700 hover:to-indigo-700 shadow-blue-500/20 animate-bounce'
                }`}
                title={
                  isOfflineMode
                    ? 'Switch to Online mode to synchronize offline catches'
                    : 'Synchronize offline catches to SQLite database'
                }
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                <span>
                  {isSyncing
                    ? (lang === 'en' ? 'Syncing...' : 'Ginasabay...')
                    : `${pendingSyncCount} ${lang === 'en' ? 'Pending Sync' : 'I-sync'}`}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
