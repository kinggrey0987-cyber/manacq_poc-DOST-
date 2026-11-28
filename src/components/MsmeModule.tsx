'use client';

import React, { useState, useEffect } from 'react';
import {
  CatchBatchItem,
  Species,
  ForecastResult,
  SmsLogItem,
  BatchStatus,
} from '@/lib/types';
import { Language, translations } from '@/lib/i18n';
import { QrScanner } from './QrScanner';
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  AlertTriangle,
  Building2,
  Snowflake,
  Truck,
  Box,
  QrCode,
  Scan,
  ShieldAlert,
  Send,
  Thermometer,
  Clock,
  CheckCircle2,
  ArrowRight,
  TrendingUp,
  MapPin,
  Camera,
  Waves,
  Sun,
  Moon,
  Sparkles,
} from 'lucide-react';

interface MsmeModuleProps {
  batches: CatchBatchItem[];
  lang: Language;
  onRefreshBatches: () => void;
  isGaleWarning: boolean;
  simulationPreset: string;
  onSimulationUpdated: (preset: string, isGale: boolean) => void;
}

export const MsmeModule: React.FC<MsmeModuleProps> = ({
  batches,
  lang,
  onRefreshBatches,
  isGaleWarning,
  simulationPreset,
  onSimulationUpdated,
}) => {
  const t = translations[lang];

  // Filters & View Mode
  const [filterSpecies, setFilterSpecies] = useState<'ALL' | Species>('ALL');
  const [filterMuni, setFilterMuni] = useState<string>('ALL');
  const [chartViewMode, setChartViewMode] = useState<'forward' | 'backtest'>('forward');

  // Simulation preset synced with parent
  const [currentPreset, setCurrentPreset] = useState<string>(simulationPreset);

  // Forecast state
  const [forecastLoading, setForecastLoading] = useState<boolean>(true);
  const [forecastData, setForecastData] = useState<{
    simulationPreset: string;
    isGaleWarningOverride: boolean;
    iceMultiplierLabel?: string;
    summary: {
      totalProjectedYieldKg: number;
      totalRequiredIceSlurryKg: number;
      totalColdBoxesNeeded: number;
      dispatchLeadTimeAlert: boolean;
    };
    forecasts: ForecastResult[];
    chartSeries: any[];
    forwardSeries?: any[];
  } | null>(null);

  // SMS Logs
  const [smsLogs, setSmsLogs] = useState<SmsLogItem[]>([]);

  // QR Scanner / Batch Inspection state
  const [selectedBatchId, setSelectedBatchId] = useState<string>(batches[0]?.id || '');
  const [scanInputCode, setScanInputCode] = useState<string>('');
  const [isCameraActive, setIsCameraActive] = useState<boolean>(false);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState<boolean>(false);
  const [advanceStatus, setAdvanceStatus] = useState<BatchStatus>('PRE_CHILLED');
  const [inputTempC, setInputTempC] = useState<string>('2.2');
  const [inputLocation, setInputLocation] = useState<string>('Victorias Cold Chain Staging');
  const [inputIceCondition, setInputIceCondition] = useState<string>('Sub-4°C Seawater Ice Slurry Verified');
  const [inputRemarks, setInputRemarks] = useState<string>('Inspected on intake dock, ice slurry replenished.');
  const [updateFeedback, setUpdateFeedback] = useState<string | null>(null);

  // Active batch for scanner/ledger
  const activeBatch = batches.find((b) => b.id === selectedBatchId) || batches[0] || null;

  // Load Forecast & Simulation state
  const fetchForecast = async () => {
    try {
      setForecastLoading(true);
      const params = new URLSearchParams();
      if (filterSpecies !== 'ALL') params.set('species', filterSpecies);
      if (filterMuni !== 'ALL') params.set('municipality', filterMuni);

      const res = await fetch(`/api/forecast?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setForecastData(json.data);
        if (json.data.simulationPreset) {
          setCurrentPreset(json.data.simulationPreset);
        }
      }
    } catch (err) {
      console.error('Failed to fetch forecast:', err);
    } finally {
      setForecastLoading(false);
    }
  };

  const fetchSmsLogs = async () => {
    try {
      const res = await fetch('/api/sms?limit=15');
      if (res.ok) {
        const json = await res.json();
        setSmsLogs(json.data || []);
      }
    } catch (err) {
      console.error('Failed to fetch SMS logs:', err);
    }
  };

  useEffect(() => {
    fetchForecast();
  }, [filterSpecies, filterMuni, isGaleWarning, currentPreset]);

  useEffect(() => {
    fetchSmsLogs();
  }, [isGaleWarning, currentPreset]);

  useEffect(() => {
    setCurrentPreset(simulationPreset);
  }, [simulationPreset]);

  // Auto-select next logical cold-chain stage when switching active batch
  useEffect(() => {
    if (!activeBatch) return;
    if (activeBatch.status === 'LANDED') setAdvanceStatus('PRE_CHILLED');
    else if (activeBatch.status === 'PRE_CHILLED') setAdvanceStatus('IN_TRANSIT');
    else setAdvanceStatus('RECEIVED');
  }, [activeBatch?.id, activeBatch?.status]);

  // Handle Preset Switching (single clean POST without duplicate alerts)
  const handleSwitchPreset = async (preset: string) => {
    try {
      const res = await fetch('/api/settings/simulation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ preset }),
      });
      if (res.ok) {
        const json = await res.json();
        setCurrentPreset(preset);
        onSimulationUpdated(preset, Boolean(json.isGaleWarning));
        fetchForecast();
        fetchSmsLogs();
        onRefreshBatches();
      }
    } catch (err) {
      console.error('Failed to switch preset:', err);
    }
  };

  // Handle Advancing Status
  const handleAdvanceStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBatch) return;

    setIsUpdatingStatus(true);
    setUpdateFeedback(null);

    try {
      const res = await fetch(`/api/batches/${activeBatch.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: advanceStatus,
          actor: 'Negros MSME Plant QA Manager',
          location: inputLocation,
          temperatureC: parseFloat(inputTempC) || 2.2,
          iceCondition: inputIceCondition,
          remarks: inputRemarks,
        }),
      });

      if (res.ok) {
        const json = await res.json();
        setUpdateFeedback(
          json.thermalBreach
            ? `⚠️ THERMAL BREACH LOGGED: '${advanceStatus}' recorded at ${inputTempC}°C (>4.0°C limit). Automated spoilage risk SMS dispatched.`
            : lang === 'en'
            ? `Cold-chain status successfully advanced to '${advanceStatus}' with verified temperature ${inputTempC}°C!`
            : `Na-update ang batch! Ang estado subong amo ang '${advanceStatus}' nga may ${inputTempC}°C.`
        );
        onRefreshBatches();
        fetchSmsLogs();
      }
    } catch (err: any) {
      console.error('Failed to advance batch status:', err);
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handleQrDecoded = (code: string) => {
    setScanInputCode(code);
    const found = batches.find(
      (b) =>
        b.batchCode.toLowerCase() === code.trim().toLowerCase() ||
        b.id === code.trim()
    );
    if (found) {
      setSelectedBatchId(found.id);
      setUpdateFeedback(`📷 QR Scanned: Loaded batch ${found.batchCode} (${found.dockMunicipality})`);
    } else {
      setUpdateFeedback(`📷 QR Scanned (${code}), but no matching batch was found in ledger.`);
    }
  };

  // Handle Search Code
  const handleScanSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!scanInputCode.trim()) return;
    const found = batches.find(
      (b) =>
        b.batchCode.toLowerCase() === scanInputCode.trim().toLowerCase() ||
        b.id === scanInputCode.trim()
    );
    if (found) {
      setSelectedBatchId(found.id);
      setUpdateFeedback(`Loaded batch ${found.batchCode}`);
    } else {
      setUpdateFeedback(`No batch found matching "${scanInputCode}"`);
    }
  };

  const projectedVolume = forecastData?.summary.totalProjectedYieldKg || 0;
  const vanUtilizationPct = Math.min(100, Math.round((projectedVolume / 1500) * 100));

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* Simulation Control Panel (Prompt 2 Requirement) */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-extrabold text-slate-800 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-ocean-600" />
              <span>{t.simPanelTitle}</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Switch today's environmental conditions to dynamically test the DOST Form No. 2B yield model and automated MSME alerts.
            </p>
          </div>

          <span className="text-[11px] font-mono font-bold px-3 py-1 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
            Current: {currentPreset}
          </span>
        </div>

        {/* 3 Interactive Preset Switches */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4 text-xs">
          <button
            type="button"
            onClick={() => handleSwitchPreset('NORMAL_AMIHAN')}
            className={`p-3 rounded-xl border text-left transition-all ${
              currentPreset === 'NORMAL_AMIHAN' && !isGaleWarning
                ? 'border-emerald-500 bg-emerald-50/80 text-emerald-950 ring-2 ring-emerald-500/20 font-bold shadow-sm'
                : 'border-slate-200 hover:bg-slate-50 text-slate-700'
            }`}
          >
            <div className="flex items-center gap-2 mb-1 text-emerald-700">
              <Sun className="w-4 h-4" />
              <span className="font-extrabold">{t.simPresetNormal}</span>
            </div>
            <p className="text-[11px] text-slate-500 font-normal">
              Moderate Amihan breeze, Ti = 1.00, Lp = 0.95, Ws = 1.05. Standard baseline harvest forecast.
            </p>
          </button>

          <button
            type="button"
            onClick={() => handleSwitchPreset('SPRING_TIDE_FULL_MOON')}
            className={`p-3 rounded-xl border text-left transition-all ${
              currentPreset === 'SPRING_TIDE_FULL_MOON' && !isGaleWarning
                ? 'border-sky-500 bg-sky-50/80 text-sky-950 ring-2 ring-sky-500/20 font-bold shadow-sm'
                : 'border-slate-200 hover:bg-slate-50 text-slate-700'
            }`}
          >
            <div className="flex items-center gap-2 mb-1 text-sky-700">
              <Moon className="w-4 h-4" />
              <span className="font-extrabold">{t.simPresetSpring}</span>
            </div>
            <p className="text-[11px] text-slate-500 font-normal">
              High tidal range Ti = 1.22, Full Moon Lp = 1.18. Multiplies harvest yield & triggers MSME lead-time dispatch alert.
            </p>
          </button>

          <button
            type="button"
            onClick={() => handleSwitchPreset('PAGASA_GALE_WARNING')}
            className={`p-3 rounded-xl border text-left transition-all ${
              isGaleWarning || currentPreset === 'PAGASA_GALE_WARNING'
                ? 'border-red-500 bg-red-50 text-red-950 ring-2 ring-red-500/20 font-bold shadow-sm'
                : 'border-slate-200 hover:bg-slate-50 text-slate-700'
            }`}
          >
            <div className="flex items-center gap-2 mb-1 text-red-700">
              <ShieldAlert className="w-4 h-4" />
              <span className="font-extrabold">{t.simPresetGale}</span>
            </div>
            <p className="text-[11px] text-slate-500 font-normal">
              Sets Ws = 0.00. Immediately halts forecast yield to 0.0 kg and dispatches emergency safety SMS broadcast.
            </p>
          </button>
        </div>
      </div>

      {/* Emergency Gale Warning Banner */}
      {isGaleWarning && (
        <div className="bg-red-50 border-l-4 border-red-600 p-4 rounded-r-xl shadow-sm text-xs text-red-900 flex items-start gap-3 animate-pulse">
          <ShieldAlert className="w-6 h-6 text-red-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-extrabold uppercase text-red-950 text-sm">
              {t.galeActiveWarning}
            </p>
            <p className="mt-1 text-red-800 leading-relaxed">
              All harvest forecasts for Northern Negros Corridor (E.B. Magalona, Silay, Victorias, Cadiz) are halted to 0.0 kg (Ws = 0.00). Small seacraft prohibited from navigating. Emergency SMS alerts logged to all 4 cooperatives and MSME plants.
            </p>
          </div>
        </div>
      )}

      {/* High Volume Dispatch Lead-Time Alert */}
      {!isGaleWarning && forecastData?.summary.dispatchLeadTimeAlert && (
        <div className="bg-amber-50 border-l-4 border-amber-500 p-4 rounded-r-xl shadow-sm flex items-start justify-between gap-3 text-xs">
          <div className="flex items-start gap-3">
            <Truck className="w-5 h-5 text-amber-600 shrink-0 mt-0.5 animate-bounce" />
            <div>
              <p className="font-extrabold text-amber-950 flex items-center gap-2">
                <span>🚨 {t.leadTimeAlertTitle}</span>
                <span className="text-[10px] bg-amber-200 text-amber-900 px-2 py-0.5 rounded-full font-bold">
                  Projected: {projectedVolume} kg
                </span>
              </p>
              <p className="mt-1 text-amber-900 leading-relaxed">
                Projected cooperative harvest volume exceeds the 150 kg threshold. Partnered MSMEs have been alerted 4–8 hours prior to landing to mobilize refrigerated transport and <strong>{forecastData?.summary.totalRequiredIceSlurryKg} kg</strong> of calibrated seawater ice slurry.
              </p>
            </div>
          </div>
          <span className="shrink-0 text-[10px] font-mono bg-white px-2.5 py-1 rounded-lg border border-amber-300 text-amber-800 font-bold">
            SMS Auto-Dispatched
          </span>
        </div>
      )}

      {/* Top 3 KPI Cards: Predictive Yield, Ice Slurry, Cold Boxes */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold mb-2">
            <span>Projected Daily Yield (Ŷ)</span>
            <TrendingUp className="w-4 h-4 text-ocean-600" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black text-slate-900">
              {projectedVolume}
            </span>
            <span className="text-sm font-bold text-slate-500">kg</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-2 flex items-center gap-1 font-mono">
            {isGaleWarning ? 'Ws = 0.00 (Halted)' : 'Ŷ = α · WMA · β(Ti·Lp) · γ(Ws)'}
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold mb-2">
            <span>{t.requiredSlurry}</span>
            <Snowflake className="w-4 h-4 text-sky-500" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black text-sky-950">
              {forecastData?.summary.totalRequiredIceSlurryKg || 0}
            </span>
            <span className="text-sm font-bold text-sky-700">kg slurry</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-2">
            Crabs (1:1.5 ratio) • Oysters (1:1.0 ratio) Sub-4°C
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold mb-2">
            <span>{t.coldBoxesNeeded}</span>
            <Box className="w-4 h-4 text-amber-600" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black text-slate-900">
              {forecastData?.summary.totalColdBoxesNeeded || 0}
            </span>
            <span className="text-sm font-bold text-slate-500">units (50L)</span>
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
            <span>Van Load ({vanUtilizationPct}%):</span>
            <div className="w-24 bg-slate-100 rounded-full h-2 overflow-hidden border border-slate-200">
              <div
                className="bg-ocean-600 h-2 rounded-full"
                style={{ width: `${vanUtilizationPct}%` }}
              ></div>
            </div>
          </div>
        </div>
      </div>

      {/* 7-Day Composed Forecast Chart */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pb-4 border-b border-slate-100 mb-6">
          <div>
            <h3 className="text-base font-extrabold text-slate-800 flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-ocean-600" />
              <span>{t.forecastTitle}</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">{t.forecastSubtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            {/* View Mode Switcher: Forward 7-Day Schedule vs Historical Backtest */}
            <div className="flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200 font-semibold">
              <button
                type="button"
                onClick={() => setChartViewMode('forward')}
                className={`px-2.5 py-1 rounded-md transition-colors ${
                  chartViewMode === 'forward'
                    ? 'bg-white text-ocean-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                7-Day Forward Outlook
              </button>
              <button
                type="button"
                onClick={() => setChartViewMode('backtest')}
                className={`px-2.5 py-1 rounded-md transition-colors ${
                  chartViewMode === 'backtest'
                    ? 'bg-white text-ocean-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Actual vs. Predicted
              </button>
            </div>

            <select
              value={filterSpecies}
              onChange={(e) => setFilterSpecies(e.target.value as any)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 font-semibold text-slate-700 bg-white focus:outline-none focus:ring-1 focus:ring-ocean-500"
            >
              <option value="ALL">All Commodities (Crabs & Oysters)</option>
              <option value="BLUE_SWIMMING_CRAB">Blue Swimming Crab (Kasag)</option>
              <option value="OYSTER">Oyster (Talaba)</option>
            </select>

            <select
              value={filterMuni}
              onChange={(e) => setFilterMuni(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 font-semibold text-slate-700 bg-white focus:outline-none focus:ring-1 focus:ring-ocean-500"
            >
              <option value="ALL">Entire Northern Corridor</option>
              <option value="E.B. Magalona">E.B. Magalona (Tomongtong)</option>
              <option value="Silay City">Silay City (Mambulac)</option>
              <option value="Victorias City">Victorias City (Daan Banwa)</option>
              <option value="Cadiz City">Cadiz City (Banquerohan)</option>
            </select>
          </div>
        </div>

        <div className="h-72 w-full">
          {forecastLoading ? (
            <div className="h-full flex items-center justify-center text-xs text-slate-400">
              Calculating DOST predictive yield models...
            </div>
          ) : (() => {
            const activeSeries =
              chartViewMode === 'forward' && forecastData?.forwardSeries?.length
                ? forecastData.forwardSeries
                : forecastData?.chartSeries || [];
            if (activeSeries.length === 0) {
              return (
                <div className="h-full flex items-center justify-center text-xs text-slate-400">
                  No historical catch data found to generate forecast.
                </div>
              );
            }
            return (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={activeSeries} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorPredicted" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0284c7" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#0284c7" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis unit=" kg" tick={{ fontSize: 11, fill: '#64748b' }} domain={[0, 'auto']} />
                  <Tooltip
                    formatter={(val: any, name: string) => [
                      `${val} kg`,
                      name === 'predictedKg'
                        ? 'Predicted Yield (DOST Form 2B)'
                        : name === 'iceSlurryKg'
                        ? 'Required Ice Slurry'
                        : 'Actual Landed Volume',
                    ]}
                    contentStyle={{
                      backgroundColor: '#ffffff',
                      borderColor: '#cbd5e1',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Legend
                    wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }}
                    formatter={(value) =>
                      value === 'predictedKg'
                        ? 'Predicted Yield (Ŷ)'
                        : value === 'iceSlurryKg'
                        ? 'Required Ice Slurry (kg)'
                        : 'Actual Landed Weight'
                    }
                  />
                  <Area
                    type="monotone"
                    dataKey="predictedKg"
                    stroke="#0284c7"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#colorPredicted)"
                  />
                  {chartViewMode === 'forward' ? (
                    <Bar
                      dataKey="iceSlurryKg"
                      fill="#0ea5e9"
                      radius={[4, 4, 0, 0]}
                      barSize={20}
                    />
                  ) : (
                    <Bar
                      dataKey="actualKg"
                      fill="#f97316"
                      radius={[4, 4, 0, 0]}
                      barSize={20}
                    />
                  )}
                </ComposedChart>
              </ResponsiveContainer>
            );
          })()}
        </div>

        {/* Live Equation Inspection Card */}
        {forecastData?.forecasts && forecastData.forecasts[0] && (
          <div className="mt-6 pt-4 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
            <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200">
              <span className="text-[10px] text-slate-400 uppercase font-bold block">WMA Catch (7-Day)</span>
              <span className="text-sm font-extrabold text-slate-800">{forecastData.forecasts[0].wmaCatch} kg</span>
              <span className="text-[9px] text-slate-500 block">Weights: [5%, 5%, 10%, 10%, 20%, 25%, 25%]</span>
            </div>

            <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200">
              <span className="text-[10px] text-slate-400 uppercase font-bold block">Tide Index (Ti)</span>
              <span className="text-sm font-extrabold text-slate-800">{forecastData.forecasts[0].tideIndex}x</span>
              <span className="text-[9px] text-slate-500 block truncate">{forecastData.forecasts[0].tideType}</span>
            </div>

            <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200">
              <span className="text-[10px] text-slate-400 uppercase font-bold block">Lunar Coeff (Lp)</span>
              <span className="text-sm font-extrabold text-slate-800">{forecastData.forecasts[0].lunarCoeff}x</span>
              <span className="text-[9px] text-slate-500 block truncate">{forecastData.forecasts[0].lunarPhase}</span>
            </div>

            <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200">
              <span className="text-[10px] text-slate-400 uppercase font-bold block">Weather Severity (Ws)</span>
              <span className="text-sm font-extrabold text-slate-800">{forecastData.forecasts[0].weatherCoeff.toFixed(2)}x</span>
              <span className="text-[9px] text-slate-500 block truncate">{forecastData.forecasts[0].weatherStatus}</span>
            </div>

            <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200 col-span-2 sm:col-span-1">
              <span className="text-[10px] text-slate-400 uppercase font-bold block">Calibration Weights</span>
              <span className="text-sm font-extrabold text-ocean-700">
                α:{forecastData.forecasts[0].alpha} β:{forecastData.forecasts[0].beta}
              </span>
              <span className="text-[9px] text-slate-500 block">
                Ice Slurry: {forecastData.iceMultiplierLabel || '1.5x'}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* End-to-End QR Batch Traceability Scanner & Status Advancement */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: QR Lookup / 12 Active Batches (6 Cols) */}
        <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-5">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100">
            <div>
              <h3 className="text-base font-extrabold text-slate-800 flex items-center gap-2">
                <Scan className="w-5 h-5 text-crab-600" />
                <span>{t.traceabilityScannerTitle}</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Scan via webcam or click any active batch to inspect digital passport and advance cold chain.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setIsCameraActive(!isCameraActive)}
              className={`p-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors ${
                isCameraActive
                  ? 'border-red-400 bg-red-50 text-red-700'
                  : 'border-slate-300 hover:bg-slate-50 text-slate-700'
              }`}
            >
              <Camera className="w-4 h-4" />
              <span>{isCameraActive ? 'Close Camera' : 'Camera QR'}</span>
            </button>
          </div>

          {/* Live html5-qrcode Webcam Scanner */}
          {isCameraActive && (
            <QrScanner
              onScanSuccess={handleQrDecoded}
              onClose={() => setIsCameraActive(false)}
            />
          )}

          {/* Batch Code Search */}
          <form onSubmit={handleScanSearch} className="flex gap-2">
            <div className="relative flex-1">
              <QrCode className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={scanInputCode}
                onChange={(e) => setScanInputCode(e.target.value)}
                placeholder="Enter or paste Batch Code (e.g., AQ-261119-MAG-501)..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-crab-500"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs rounded-xl shadow-sm transition-colors"
            >
              Inspect
            </button>
          </form>

          {/* One-Click Batch Selection (12 Active Batches) */}
          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1.5 uppercase">
              Or pick from 12 active batches:
            </label>
            <div className="flex gap-2 overflow-x-auto pb-2">
              {batches.slice(0, 12).map((b) => (
                <button
                  key={b.id}
                  onClick={() => {
                    setSelectedBatchId(b.id);
                    setUpdateFeedback(null);
                  }}
                  className={`px-3 py-2 rounded-xl border text-left shrink-0 text-xs transition-all ${
                    selectedBatchId === b.id
                      ? 'border-crab-500 bg-crab-50/70 text-crab-950 font-bold shadow-sm'
                      : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <p className="font-mono text-[11px]">{b.batchCode}</p>
                  <p className="text-[10px] text-slate-500">
                    {b.species === 'BLUE_SWIMMING_CRAB' ? '🦀 Kasag' : '🦪 Talaba'} • {b.weightKg}kg •{' '}
                    <span className="font-semibold text-slate-700">{b.status}</span>
                  </p>
                </button>
              ))}
            </div>
          </div>

          {/* Active Batch Passport */}
          {activeBatch && (
            <div className="bg-slate-50 rounded-xl p-4 border border-slate-200/90 space-y-3 text-xs">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                <span className="font-mono font-bold text-sm text-slate-900">
                  {activeBatch.batchCode}
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-ocean-100 text-ocean-800 border border-ocean-200">
                  {activeBatch.status}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div>
                  <span className="text-slate-400 block">Commodity & Grade</span>
                  <strong className="text-slate-800">
                    {activeBatch.species === 'BLUE_SWIMMING_CRAB' ? 'Blue Swimming Crab' : 'Oyster'}
                  </strong>
                  <p className="text-slate-500 text-[10px]">{activeBatch.grade}</p>
                </div>
                <div>
                  <span className="text-slate-400 block">Landed Weight</span>
                  <strong className="text-slate-900 text-sm">{activeBatch.weightKg.toFixed(1)} kg</strong>
                </div>
                <div>
                  <span className="text-slate-400 block">Dock & Cooperative</span>
                  <span className="text-slate-800 font-semibold block">{activeBatch.dockMunicipality}</span>
                  <span className="text-slate-500 text-[10px]">{activeBatch.cooperative?.name}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Current Cold-Chain Temp</span>
                  <span
                    className={`font-extrabold text-sm flex items-center gap-1 ${
                      (activeBatch.temperatureC ?? 2.4) > 4.0 && activeBatch.status !== 'LANDED'
                        ? 'text-red-600'
                        : 'text-emerald-700'
                    }`}
                  >
                    <Thermometer className="w-3.5 h-3.5" />
                    <span>{activeBatch.temperatureC ?? 2.4}°C</span>
                    {(activeBatch.temperatureC ?? 2.4) > 4.0 && activeBatch.status !== 'LANDED' && (
                      <span className="ml-1 text-[10px] px-1.5 py-0.5 rounded bg-red-100 text-red-700 border border-red-200 font-bold">
                        BREACH &gt;4°C
                      </span>
                    )}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Status Advancement Stepper & Form (6 Cols) */}
        <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-5">
          <div>
            <h3 className="text-base font-extrabold text-slate-800 flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-ocean-600" />
              <span>{t.chainOfCustodyLedger}</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Advance custody: LANDED → PRE_CHILLED → IN_TRANSIT → RECEIVED with live audit logging.
            </p>
          </div>

          {/* Stepper */}
          {activeBatch && (
            <div className="grid grid-cols-4 gap-1 text-center text-[10px] font-bold">
              {[
                { stage: 'LANDED', label: '1. Landed' },
                { stage: 'PRE_CHILLED', label: '2. Pre-Chilled' },
                { stage: 'IN_TRANSIT', label: '3. In-Transit' },
                { stage: 'RECEIVED', label: '4. Received' },
              ].map((step, idx) => {
                const stages = ['LANDED', 'PRE_CHILLED', 'IN_TRANSIT', 'RECEIVED'];
                const currentIdx = stages.indexOf(activeBatch.status);
                const isPassed = currentIdx >= idx;
                const isCurrent = activeBatch.status === step.stage;

                return (
                  <div
                    key={step.stage}
                    className={`p-2 rounded-lg border transition-all ${
                      isCurrent
                        ? 'border-crab-500 bg-crab-50 text-crab-950 shadow-sm'
                        : isPassed
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                        : 'border-slate-200 bg-slate-50 text-slate-400'
                    }`}
                  >
                    <span>{step.label}</span>
                  </div>
                );
              })}
            </div>
          )}

          {/* Advancement Form */}
          {activeBatch && (
            <form onSubmit={handleAdvanceStatus} className="space-y-4 text-xs pt-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Advance To Next Stage:
                  </label>
                  <select
                    value={advanceStatus}
                    onChange={(e) => setAdvanceStatus(e.target.value as BatchStatus)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-ocean-500"
                  >
                    <option value="PRE_CHILLED">2. PRE_CHILLED (Sub-4°C Slurry)</option>
                    <option value="IN_TRANSIT">3. IN_TRANSIT (50L Insulated Van)</option>
                    <option value="RECEIVED">4. RECEIVED (Plant Cold Storage 2°C)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Verified Temperature (°C):
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={inputTempC}
                    onChange={(e) => setInputTempC(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-ocean-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Location / Facility:
                </label>
                <input
                  type="text"
                  value={inputLocation}
                  onChange={(e) => setInputLocation(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-800 focus:outline-none focus:ring-2 focus:ring-ocean-500"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Ice & Slurry Condition:
                </label>
                <select
                  value={inputIceCondition}
                  onChange={(e) => setInputIceCondition(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-800 focus:outline-none focus:ring-2 focus:ring-ocean-500 bg-white"
                >
                  <option value="Sub-4°C Seawater Ice Slurry Verified">Sub-4°C Seawater Ice Slurry (Optimal)</option>
                  <option value="50L Insulated Crates (Active Ice Slurry)">50L Insulated Crates (Active Ice Slurry)</option>
                  <option value="Flake Ice Replenished">Flake Ice Replenished</option>
                  <option value="Plant Cold Storage Room 2°C">Plant Cold Storage Room 2°C Intake</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  QA Remarks:
                </label>
                <input
                  type="text"
                  value={inputRemarks}
                  onChange={(e) => setInputRemarks(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-800 focus:outline-none focus:ring-2 focus:ring-ocean-500"
                />
              </div>

              <button
                type="submit"
                disabled={isUpdatingStatus}
                className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-ocean-600 to-sky-600 hover:from-ocean-700 hover:to-sky-700 text-white font-bold text-xs shadow-md transition-all flex items-center justify-center gap-2"
              >
                {isUpdatingStatus ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    <span>Persisting to SQLite Database...</span>
                  </>
                ) : (
                  <>
                    <ArrowRight className="w-4 h-4" />
                    <span>{t.advanceStatusBtn}</span>
                  </>
                )}
              </button>

              {updateFeedback && (
                <p className="text-xs font-semibold text-emerald-700 bg-emerald-50 p-2.5 rounded-lg border border-emerald-200">
                  {updateFeedback}
                </p>
              )}
            </form>
          )}

          {/* Audit History */}
          {activeBatch?.traceLogs && activeBatch.traceLogs.length > 0 && (
            <div className="pt-3 border-t border-slate-100">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-2">
                Chain-of-Custody Audit Trail:
              </span>
              <div className="space-y-2 max-h-36 overflow-y-auto pr-1">
                {activeBatch.traceLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex items-start gap-2 text-[11px] p-2 rounded-lg bg-slate-50 border border-slate-200/60"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <strong className="text-slate-800 font-bold">{log.stage}</strong>
                        <span className="text-[10px] text-slate-400">
                          {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <p className="text-slate-600 text-[10px]">{log.actor} • {log.location}</p>
                      <p className="text-slate-500 text-[10px] italic">{log.remarks} ({log.temperatureC}°C - {log.iceCondition})</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Simulated SMS Dispatch Broadcast Log */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
          <div>
            <h3 className="text-base font-extrabold text-slate-800 flex items-center gap-2">
              <Send className="w-4 h-4 text-ocean-600" />
              <span>Simulated SMS Dispatch Broadcasts & Coastal Safety Alerts</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Live automated outbound messages transmitted to MSME plants and cooperatives.
            </p>
          </div>
          <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
            {smsLogs.length} messages
          </span>
        </div>

        <div className="space-y-2.5 max-h-56 overflow-y-auto">
          {smsLogs.length === 0 ? (
            <p className="text-xs text-slate-400 py-4 text-center">No broadcast alerts logged.</p>
          ) : (
            smsLogs.map((n) => (
              <div
                key={n.id}
                className="p-3 rounded-xl border border-slate-200 bg-slate-50 text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
              >
                <div className="space-y-0.5 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-slate-800">{n.recipientName}</span>
                    <span className="text-[10px] px-1.5 py-0.2 rounded bg-white font-mono font-semibold border border-slate-300">
                      {n.role}
                    </span>
                    <span className="text-[10px] px-1.5 py-0.2 rounded bg-sky-100 text-sky-800 font-bold">
                      {n.language}
                    </span>
                  </div>
                  <p className="text-slate-600 text-[11px] leading-relaxed">{n.messageBody}</p>
                  <p className="text-[10px] text-slate-400">Phone: {n.recipientPhone}</p>
                </div>
                <div className="text-right shrink-0">
                  <span className="text-[10px] font-mono text-slate-500 block">
                    {new Date(n.sentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full inline-block mt-1">
                    Delivered
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
