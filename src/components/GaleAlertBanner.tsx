'use client';

import React from 'react';
import { CloudSun, Waves, Moon, ShieldAlert } from 'lucide-react';
import { Language } from '@/lib/i18n';

interface GaleAlertBannerProps {
  isGaleWarning: boolean;
  simulationPreset?: string;
  lang: Language;
}

export const GaleAlertBanner: React.FC<GaleAlertBannerProps> = ({
  isGaleWarning,
  simulationPreset = 'NORMAL_AMIHAN',
  lang,
}) => {
  const isSpringPeak = !isGaleWarning && simulationPreset === 'SPRING_TIDE_FULL_MOON';
  const isLiveApi = !isGaleWarning && simulationPreset === 'LIVE_MARINE_API';

  const weatherLabel = isLiveApi
    ? 'Live coastal conditions'
    : isSpringPeak
    ? 'Calm spring waters'
    : 'Normal Amihan breeze';
  const tideLabel = isLiveApi
    ? 'Live sea conditions'
    : isSpringPeak
    ? 'Spring tide'
    : 'Moderate tide';
  const lunarLabel = isLiveApi
    ? 'Live moon phase'
    : isSpringPeak
    ? 'Full moon — higher crab activity'
    : 'Quarter moon';

  return (
    <div className="w-full no-print">
      {isGaleWarning ? (
        <div className="bg-red-600 text-white px-4 py-3 shadow-md animate-pulse">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-red-800 rounded-lg">
                <ShieldAlert className="w-6 h-6 text-yellow-300 animate-bounce" />
              </div>
              <div>
                <p className="font-extrabold text-sm tracking-wide flex items-center gap-2 text-yellow-200 uppercase">
                  <span>🚨 PAGASA GALE WARNING #3 ACTIVE</span>
                  <span className="text-xs font-semibold px-2 py-0.5 rounded bg-red-900 border border-red-400">
                    Northern Negros Coastal Corridor
                  </span>
                </p>
                <p className="text-xs text-red-100 mt-0.5">
                  {lang === 'en'
                    ? 'Rough to very rough seas (2.8m - 4.5m swells). Small seacrafts are advised not to venture out into the sea. Harvest forecasting yield HALTED to 0 kg.'
                    : 'Mabaskog nga balod (2.8m - 4.5m). Ginadilian ang pagpalawod sang magagmay nga sakayan. Ang harvest forecast ginpauntat sa 0 kg para sa kaluwasan.'}
                </p>
              </div>
            </div>
            <span className="text-[11px] font-bold bg-white text-red-700 px-3 py-1 rounded-full shadow-sm whitespace-nowrap">
              Ws = 0.00 Override
            </span>
          </div>
        </div>
      ) : (
        <div className="bg-gradient-to-r from-sky-50 via-slate-50 to-emerald-50 border-b border-sky-100 text-slate-700 px-4 py-2 text-xs">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-4">
              <span className="flex items-center gap-1.5 font-medium text-sky-800">
                <CloudSun className="w-4 h-4 text-amber-500" />
                <span>
                  Coastal weather: <strong>{weatherLabel}</strong>
                </span>
              </span>
              <span className="hidden md:inline-flex items-center gap-1.5 text-slate-600">
                <Waves className="w-4 h-4 text-cyan-600" />
                <span>
                  Tide: <strong>{tideLabel}</strong>
                </span>
              </span>
              <span className="hidden lg:inline-flex items-center gap-1.5 text-slate-600">
                <Moon className="w-4 h-4 text-indigo-500" />
                <span>
                  Moon phase: <strong>{lunarLabel}</strong>
                </span>
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 animate-ping"></span>
              <span className="text-slate-500 font-medium">
                Forecast status:{' '}
                <span className="text-emerald-700 font-bold">
                  Adjusted for crab and oyster harvest patterns
                </span>
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
