'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  CatchBatchItem,
  Species,
  ForecastResult,
  SmsLogItem,
  SessionUser,
} from '@/lib/types';
import { Language, translations } from '@/lib/i18n';
import { COMMODITY_LIST, getCommodity } from '@/lib/commodities';
import { getNextBatchStatus } from '@/lib/batchStateMachine';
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

const formatAuditTimestamp = (timestamp: string) =>
  new Date(timestamp).toLocaleString('en-PH', {
    timeZone: 'Asia/Manila',
    dateStyle: 'medium',
    timeStyle: 'short',
  });

const getReceiptLog = (batch: CatchBatchItem) => {
  const receiptLogs = batch.traceLogs?.filter((log) => log.stage === 'RECEIVED') || [];
  return receiptLogs[receiptLogs.length - 1];
};

const getReceiptTimestamp = (batch: CatchBatchItem) =>
  getReceiptLog(batch)?.timestamp || batch.updatedAt || batch.loggedAt;

interface MsmeModuleProps {
  currentUser: SessionUser;
  batches: CatchBatchItem[];
  lang: Language;
  onRefreshBatches: () => void;
  isGaleWarning: boolean;
  simulationPreset: string;
}

export const MsmeModule: React.FC<MsmeModuleProps> = ({
  currentUser,
  batches,
  lang,
  onRefreshBatches,
  isGaleWarning,
  simulationPreset,
}) => {
  const t = translations[lang];

  // Filters & View Mode (Municipality scoped to authenticated plant corridor)
  const assignedMuni = currentUser.municipality || 'E.B. Magalona';
  const [filterSpecies, setFilterSpecies] = useState<'ALL' | Species>('ALL');
  const [chartViewMode, setChartViewMode] = useState<'forward' | 'backtest'>('forward');

  // Simulation preset synced read-only from BFAR broadcasts
  const currentPreset = simulationPreset;

  // Forecast state
  const [forecastLoading, setForecastLoading] = useState<boolean>(true);
  const [forecastData, setForecastData] = useState<{
    simulationPreset: string;
    isGaleWarningOverride: boolean;
    iceMultiplierLabel?: string;
    demoProfilesIncluded?: string[];
    liveTelemetry?: {
      source: string;
      tidalRangeM: number;
      maxWaveM: number;
      illuminationPct: number;
      tideType: string;
      lunarPhase: string;
    } | null;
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
  const [selectedBatchId, setSelectedBatchId] = useState<string>(
    batches.find((batch) => batch.status !== 'RECEIVED')?.id || ''
  );
  const [viewingReceivedBatchId, setViewingReceivedBatchId] = useState<string>('');
  const [receivedPage, setReceivedPage] = useState<number>(1);
  const [scanInputCode, setScanInputCode] = useState<string>('');
  const [isCameraActive, setIsCameraActive] = useState<boolean>(false);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState<boolean>(false);
  const [inputTempC, setInputTempC] = useState<string>('2.2');
  const [inputSpoiledKg, setInputSpoiledKg] = useState<string>('');
  const [inputSpoilageReason, setInputSpoilageReason] = useState<string>('');
  const [inputLocation, setInputLocation] = useState<string>('Victorias Cold Chain Staging');
  const [inputIceCondition, setInputIceCondition] = useState<string>('Sub-4°C Seawater Ice Slurry Verified');
  const [inputRemarks, setInputRemarks] = useState<string>('Inspected on intake dock, ice slurry replenished.');
  const [updateFeedback, setUpdateFeedback] = useState<string | null>(null);

  // Active batch for scanner/ledger
  const activeBatches = batches.filter((batch) => batch.status !== 'RECEIVED');
  const receivedBatches = batches.filter((batch) => batch.status === 'RECEIVED');
  const sortedReceivedBatches = [...receivedBatches].sort(
    (a, b) => new Date(getReceiptTimestamp(b)).getTime() - new Date(getReceiptTimestamp(a)).getTime()
  );
  const receivedPageCount = Math.max(1, Math.ceil(sortedReceivedBatches.length / 5));
  const currentReceivedPage = Math.min(receivedPage, receivedPageCount);
  const pagedReceivedBatches = sortedReceivedBatches.slice(
    (currentReceivedPage - 1) * 5,
    currentReceivedPage * 5
  );
  const activeBatch =
    activeBatches.find((batch) => batch.id === selectedBatchId) || activeBatches[0] || null;
  const viewingReceivedBatch =
    receivedBatches.find((batch) => batch.id === viewingReceivedBatchId) || null;
  const viewingReceiptLog = viewingReceivedBatch ? getReceiptLog(viewingReceivedBatch) : undefined;
  const nextStatus = activeBatch ? getNextBatchStatus(activeBatch.status) : null;
  const nextStatusLabel =
    nextStatus === 'PRE_CHILLED'
      ? t.statusPreChilled
      : nextStatus === 'IN_TRANSIT'
      ? t.statusInTransit
      : nextStatus === 'RECEIVED'
      ? t.statusReceived
      : null;

  // Load Forecast & Simulation state
  const fetchForecast = async () => {
    try {
      setForecastLoading(true);
      const params = new URLSearchParams();
      if (filterSpecies !== 'ALL') params.set('species', filterSpecies);
      params.set('municipality', assignedMuni);

      const res = await fetch(`/api/forecast?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setForecastData(json.data);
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
  }, [filterSpecies, assignedMuni, isGaleWarning, currentPreset]);

  useEffect(() => {
    fetchSmsLogs();
  }, [isGaleWarning, currentPreset, currentUser.id]);

  useEffect(() => {
    setReceivedPage(1);
  }, [receivedBatches.length]);

  useEffect(() => {
    setInputSpoiledKg('');
    setInputSpoilageReason('');
  }, [activeBatch?.id]);

  // Handle Advancing Status
  const handleAdvanceStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBatch || !nextStatus) return;

    let receiptAssessment: { spoiledKg: number; reason: string } | null = null;
    if (nextStatus === 'RECEIVED') {
      const spoiledKg = Number(inputSpoiledKg);
      const reason = inputSpoilageReason.trim();
      if (
        !inputSpoiledKg.trim() ||
        !Number.isFinite(spoiledKg) ||
        spoiledKg < 0 ||
        spoiledKg > activeBatch.weightKg
      ) {
        setUpdateFeedback(`Enter a reported spoiled/rejected weight from 0 to ${activeBatch.weightKg} kg.`);
        return;
      }
      if (!reason) {
        setUpdateFeedback('Add the plant receipt inspection note. If no spoilage was found, record that explicitly.');
        return;
      }
      receiptAssessment = { spoiledKg, reason };
    }

    setIsUpdatingStatus(true);
    setUpdateFeedback(null);

    try {
      const res = await fetch(`/api/batches/${activeBatch.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: nextStatus,
          actor: 'Negros MSME Plant QA Manager',
          location: inputLocation,
          temperatureC: parseFloat(inputTempC) || 2.2,
          iceCondition: inputIceCondition,
          remarks: inputRemarks,
          ...(receiptAssessment
            ? {
                spoiledKg: receiptAssessment.spoiledKg,
                spoilageReason: receiptAssessment.reason,
              }
            : {}),
        }),
      });

      if (res.ok) {
        const json = await res.json();
        setUpdateFeedback(
          json.thermalBreach
            ? `THERMAL BREACH LOGGED: '${nextStatus}' recorded at ${inputTempC}°C (>4.0°C limit). A simulated alert was recorded; no SMS was sent.`
            : receiptAssessment
            ? `Receipt recorded. Plant-reported spoiled/rejected weight: ${receiptAssessment.spoiledKg.toFixed(1)} kg.`
            : lang === 'en'
            ? `Cold-chain status successfully advanced to '${nextStatus}' with verified temperature ${inputTempC}°C!`
            : `Na-update ang batch! Ang estado subong amo ang '${nextStatus}' nga may ${inputTempC}°C.`
        );
        onRefreshBatches();
        fetchSmsLogs();
      } else {
        const json = await res.json();
        setUpdateFeedback(json.error || 'Unable to save the custody update. Please try again.');
      }
    } catch (err: unknown) {
      console.error('Failed to advance batch status:', err);
      setUpdateFeedback('Could not confirm the custody update. Refresh the batch list and review its ledger before retrying.');
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const inspectBatchCode = (code: string) => {
    const normalizedCode = code.trim().toLowerCase();
    const found = batches.find(
      (b) =>
        b.batchCode.toLowerCase() === normalizedCode ||
        b.id.toLowerCase() === normalizedCode
    );

    if (!found) {
      setUpdateFeedback(`No batch found matching "${code.trim()}"`);
      return;
    }

    if (found.status === 'RECEIVED') {
      setViewingReceivedBatchId(found.id);
      setUpdateFeedback(
        `Batch ${found.batchCode} is already received. Its custody history is available in Received Batches below.`
      );
      return;
    }

    setSelectedBatchId(found.id);
    setUpdateFeedback(`Loaded active batch ${found.batchCode}`);
  };

  const handleQrDecoded = (code: string) => {
    setScanInputCode(code);
    inspectBatchCode(code);
  };

  // Handle Search Code
  const handleScanSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!scanInputCode.trim()) return;
    inspectBatchCode(scanInputCode);
  };

  const projectedVolume = forecastData?.summary.totalProjectedYieldKg || 0;
  const vanUtilizationPct = Math.min(100, Math.round((projectedVolume / 1500) * 100));

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* Read-Only Official BFAR / PAGASA Advisory Status Receiver */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-extrabold text-slate-800 flex items-center gap-2">
              <Building2 className="w-5 h-5 text-crab-600" />
              <span>{currentUser.msme?.name || t.msmeDashboardTitle}</span>
            </h2>
            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-orange-50 text-crab-800 border border-orange-200">
              Scoped to {assignedMuni}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Official coastal advisories are broadcast by <strong>BFAR Region VI / MAO</strong>. Your plant&apos;s harvest forecast, ice-slurry staging, and van dispatches automatically adjust to live advisories.
          </p>
        </div>

        <div
          className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 shrink-0 ${
            isGaleWarning
              ? 'bg-red-50 border-red-300 text-red-800'
              : currentPreset === 'LIVE_MARINE_API'
              ? 'bg-teal-50 border-teal-300 text-teal-900'
              : currentPreset === 'SPRING_TIDE_FULL_MOON'
              ? 'bg-sky-50 border-sky-300 text-sky-900'
              : 'bg-emerald-50 border-emerald-300 text-emerald-800'
          }`}
        >
          {isGaleWarning ? (
            <>
              <ShieldAlert className="w-4 h-4 text-red-600" />
              <span>Safety alert: Gale warning — prepare for unsafe sea conditions</span>
            </>
          ) : currentPreset === 'LIVE_MARINE_API' ? (
            <>
              <Waves className="w-4 h-4 text-teal-600" />
              <span>
                Live coastal and moon conditions
                {forecastData?.liveTelemetry
                  ? ` (${forecastData.liveTelemetry.tidalRangeM}m tide • ${forecastData.liveTelemetry.illuminationPct}% moon)`
                  : ''}
              </span>
            </>
          ) : currentPreset === 'SPRING_TIDE_FULL_MOON' ? (
            <>
              <Moon className="w-4 h-4 text-sky-600" />
                <span>Coastal conditions: Spring tide and full moon</span>
            </>
          ) : (
            <>
              <Sun className="w-4 h-4 text-emerald-600" />
                <span>Coastal conditions: Normal Amihan and fair waters</span>
            </>
          )}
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
              Forecasting is paused for the Northern Negros coastal corridor because sea conditions may be unsafe for small boats. Emergency alerts have been recorded for the cooperatives and processing facilities.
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
                Projected cooperative harvest volume exceeds the 150 kg threshold. This demo flags the need to prepare refrigerated transport and <strong>{forecastData?.summary.totalRequiredIceSlurryKg} kg</strong> of seawater ice slurry; it does not send an SMS.
              </p>
            </div>
          </div>
          <span className="shrink-0 text-[10px] font-mono bg-white px-2.5 py-1 rounded-lg border border-amber-300 text-amber-800 font-bold">
            Forecast threshold
          </span>
        </div>
      )}

      {/* Top 3 KPI Cards: Predictive Yield, Ice Slurry, Cold Boxes */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold mb-2">
            <span>Expected daily catch</span>
            <TrendingUp className="w-4 h-4 text-ocean-600" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black text-slate-900">
              {projectedVolume}
            </span>
            <span className="text-sm font-bold text-slate-500">kg</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-2 flex items-center gap-1 font-mono">
            {isGaleWarning ? 'Forecast paused for safety' : 'Based on recent catches, tide, moon, and weather'}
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
            {COMMODITY_LIST.map((commodity) =>
              `${commodity.localName}: ${commodity.iceMultiplier.toFixed(1)} kg/kg${commodity.demoOnly ? ' (demo)' : ''}`
            ).join(' • ')}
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
            <p className="text-xs text-slate-500 mt-0.5">Expected harvest and preparation needs for the coming days.</p>
            <details className="mt-2 text-[11px] text-slate-500">
              <summary className="cursor-pointer font-semibold text-ocean-700">How this outlook is calculated</summary>
              <p className="mt-1 max-w-2xl leading-relaxed">
                The outlook uses recent catch records together with tide, moon, and weather conditions. Technical DOST Form 2B values are kept here for transparency, while the main dashboard shows the actions users need to take.
              </p>
            </details>
            {!!forecastData?.demoProfilesIncluded?.length && (
              <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-2 text-[11px] font-semibold text-amber-900">
                POC demo forecast settings included for {forecastData.demoProfilesIncluded.join(', ')}.
                These example coefficients and ice ratios are illustrative, not validated operational guidance.
              </p>
            )}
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
                Coming 7 days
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
                Compare with recent days
              </button>
            </div>

            <select
              value={filterSpecies}
              onChange={(e) => setFilterSpecies(e.target.value as any)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 font-semibold text-slate-700 bg-white focus:outline-none focus:ring-1 focus:ring-ocean-500"
            >
              <option value="ALL">All products</option>
              {COMMODITY_LIST.map((commodity) => (
                <option key={commodity.code} value={commodity.code}>
                  {commodity.icon} {commodity.name} ({commodity.localName})
                </option>
              ))}
            </select>

            <span className="px-3 py-1.5 rounded-lg border border-orange-200 bg-orange-50 font-semibold text-crab-800">
              Port Scope: {assignedMuni}
            </span>
          </div>
        </div>

        <div className="h-72 w-full">
          {forecastLoading ? (
            <div className="h-full flex items-center justify-center text-xs text-slate-400">
              Preparing your harvest outlook...
            </div>
          ) : (() => {
            const activeSeries =
              chartViewMode === 'forward' && forecastData?.forwardSeries?.length
                ? forecastData.forwardSeries
                : forecastData?.chartSeries || [];
            if (activeSeries.length === 0) {
              return (
                <div className="h-full flex items-center justify-center text-xs text-slate-400">
                  No recent catch records are available for this product yet. Log a catch to start building its forecast.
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
                        ? 'Expected harvest'
                        : name === 'iceSlurryKg'
                        ? 'Ice to prepare'
                        : 'Catch recorded',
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
                        ? 'Expected harvest'
                        : value === 'iceSlurryKg'
                        ? 'Ice to prepare'
                        : 'Catch recorded'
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
              <span className="text-[10px] text-slate-400 uppercase font-bold block">Recent catch average (7 days)</span>
              <span className="text-sm font-extrabold text-slate-800">{forecastData.forecasts[0].wmaCatch} kg</span>
              <span className="text-[9px] text-slate-500 block">Weights: [5%, 5%, 10%, 10%, 20%, 25%, 25%]</span>
            </div>

            <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200">
              <span className="text-[10px] text-slate-400 uppercase font-bold block">Tide influence</span>
              <span className="text-sm font-extrabold text-slate-800">{forecastData.forecasts[0].tideIndex}x</span>
              <span className="text-[9px] text-slate-500 block truncate">{forecastData.forecasts[0].tideType}</span>
            </div>

            <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200">
              <span className="text-[10px] text-slate-400 uppercase font-bold block">Moon influence</span>
              <span className="text-sm font-extrabold text-slate-800">{forecastData.forecasts[0].lunarCoeff}x</span>
              <span className="text-[9px] text-slate-500 block truncate">{forecastData.forecasts[0].lunarPhase}</span>
            </div>

            <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200">
              <span className="text-[10px] text-slate-400 uppercase font-bold block">Weather influence</span>
              <span className="text-sm font-extrabold text-slate-800">{forecastData.forecasts[0].weatherCoeff.toFixed(2)}x</span>
              <span className="text-[9px] text-slate-500 block truncate">{forecastData.forecasts[0].weatherStatus}</span>
            </div>

            <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200 col-span-2 sm:col-span-1">
              <span className="text-[10px] text-slate-400 uppercase font-bold block">Product adjustment</span>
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
        {/* Left Column: QR Lookup / Active Batches (6 Cols) */}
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

          {/* One-Click Batch Selection */}
          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1.5 uppercase">
              Or pick from {activeBatches.length} active batches:
            </label>
            <div className="flex gap-2 overflow-x-auto pb-2">
              {activeBatches.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => {
                    setSelectedBatchId(b.id);
                    setUpdateFeedback(null);
                  }}
                  className={`px-3 py-2 rounded-xl border text-left shrink-0 text-xs transition-all ${
                    activeBatch?.id === b.id
                      ? 'border-crab-500 bg-crab-50/70 text-crab-950 font-bold shadow-sm'
                      : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <p className="font-mono text-[11px]">{b.batchCode}</p>
                  <p className="text-[10px] text-slate-500">
                    {getCommodity(b.species).icon} {getCommodity(b.species).localName}
                    {getCommodity(b.species).demoOnly && (
                      <span className="ml-1 rounded bg-amber-100 px-1 text-[9px] font-bold text-amber-900">DEMO</span>
                    )}{' '}• {b.weightKg}kg •{' '}
                    <span className="font-semibold text-slate-700">{b.status}</span>
                  </p>
                </button>
              ))}
              {activeBatches.length === 0 && (
                <p className="text-xs text-slate-500 py-2">
                  No batches are currently moving through custody. Completed batches are listed below.
                </p>
              )}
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

              {getCommodity(activeBatch.species).demoOnly && (
                <p className="rounded-lg border border-amber-200 bg-amber-50 p-2 text-[10px] font-semibold text-amber-900">
                  POC demo product. Handling and forecast settings are illustrative, not validated for operational use.
                </p>
              )}

              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div>
                  <span className="text-slate-400 block">Commodity & Grade</span>
                  <strong className="text-slate-800">
                    {getCommodity(activeBatch.species).name}
                  </strong>
                  {getCommodity(activeBatch.species).demoOnly && (
                    <p className="mt-1 text-[10px] font-semibold text-amber-800">POC DEMO PRODUCT</p>
                  )}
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
          {!activeBatch && (
            <p className="text-xs text-slate-500 rounded-xl border border-dashed border-slate-300 p-4">
              All batches have reached the received stage. Use the Received Batches section below to view their custody history.
            </p>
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
              Advance in order: LANDED → PRE_CHILLED → IN_TRANSIT → RECEIVED. Each stage records an audit entry.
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
          {activeBatch && nextStatus && (
            <form onSubmit={handleAdvanceStatus} className="space-y-4 text-xs pt-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Next Stage:
                  </label>
                  <div className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold text-slate-800 bg-slate-50">
                    {nextStatusLabel}
                  </div>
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

              {nextStatus === 'RECEIVED' && (
                <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-3">
                  <div>
                    <p className="font-bold text-amber-950">Plant receipt loss assessment (required)</p>
                    <p className="mt-1 text-[11px] text-amber-900">
                      Report the inspected spoiled or rejected weight only, not normal processing yield loss.
                      Enter 0 and state “none observed” in the note when no spoilage is found. Historical
                      batches without this assessment remain unmeasured.
                    </p>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Spoiled / rejected at receipt (kg)
                    </label>
                    <input
                      type="number"
                      min="0"
                      max={activeBatch.weightKg}
                      step="0.1"
                      value={inputSpoiledKg}
                      onChange={(e) => setInputSpoiledKg(e.target.value)}
                      required
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-800 focus:outline-none focus:ring-2 focus:ring-ocean-500"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Inspection note / reason
                    </label>
                    <input
                      type="text"
                      maxLength={300}
                      value={inputSpoilageReason}
                      onChange={(e) => setInputSpoilageReason(e.target.value)}
                      placeholder="e.g. None observed, or temperature abuse / odor"
                      required
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-800 focus:outline-none focus:ring-2 focus:ring-ocean-500"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={isUpdatingStatus}
                className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-ocean-600 to-sky-600 hover:from-ocean-700 hover:to-sky-700 text-white font-bold text-xs shadow-md transition-all flex items-center justify-center gap-2"
              >
                {isUpdatingStatus ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    <span>Saving update...</span>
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

          {activeBatch && !nextStatus && (
            <p className="text-xs font-semibold text-emerald-800 bg-emerald-50 p-3 rounded-lg border border-emerald-200">
              This batch has been received at the plant. Its custody journey is complete.
            </p>
          )}
          {!activeBatch && (
            <p className="text-xs text-slate-500 rounded-xl border border-dashed border-slate-300 p-4">
              Select an active batch to inspect its custody status and record the next stage.
            </p>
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
                          {formatAuditTimestamp(log.timestamp)}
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

      {/* Completed custody batches */}
      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
        <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h3 className="text-base font-extrabold text-slate-800">Received Batches</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Completed batches are kept here and are excluded from the active traceability scanner.
            </p>
          </div>
          <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
            {receivedBatches.length} received
          </span>
        </div>

        {receivedBatches.length === 0 ? (
          <p className="text-xs text-slate-400 py-4 text-center">
            No batches have reached the received stage yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3">Batch</th>
                  <th className="py-2.5 px-3">Commodity</th>
                  <th className="py-2.5 px-3">Weight</th>
                  <th className="py-2.5 px-3">Reported spoilage</th>
                  <th className="py-2.5 px-3">Received at</th>
                  <th className="py-2.5 px-3">Received by</th>
                  <th className="py-2.5 px-3 text-right">Ledger</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pagedReceivedBatches.map((batch) => {
                  const receiptLog = getReceiptLog(batch);

                  return (
                    <tr key={batch.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-2.5 px-3 font-mono font-bold text-ocean-700 whitespace-nowrap">
                        {batch.batchCode}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap text-slate-700">
                        {getCommodity(batch.species).name}
                        {getCommodity(batch.species).demoOnly && (
                          <span className="ml-1 rounded bg-amber-100 px-1 py-0.5 text-[9px] font-bold text-amber-900">DEMO</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap font-semibold text-slate-800">
                        {batch.weightKg.toFixed(1)} kg
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap text-slate-600">
                        {receiptLog?.spoiledKg == null
                          ? 'Not assessed'
                          : `${receiptLog.spoiledKg.toFixed(1)} kg`}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap text-slate-600">
                        {receiptLog ? formatAuditTimestamp(receiptLog.timestamp) : 'No receipt audit entry'}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600">
                        {receiptLog?.actor || 'Not recorded'}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap text-right">
                        <button
                          type="button"
                          aria-haspopup="dialog"
                          onClick={() => setViewingReceivedBatchId(batch.id)}
                          className="px-3 py-1.5 rounded-lg border border-ocean-200 bg-ocean-50 hover:bg-ocean-100 text-ocean-800 font-bold"
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {sortedReceivedBatches.length > 0 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <p className="text-xs text-slate-500">
              Showing {(currentReceivedPage - 1) * 5 + 1}–
              {Math.min(currentReceivedPage * 5, sortedReceivedBatches.length)} of {sortedReceivedBatches.length} received batches
            </p>
            <nav aria-label="Received batches pagination" className="flex flex-wrap items-center justify-center gap-1">
              <button
                type="button"
                onClick={() => setReceivedPage((page) => Math.max(1, page - 1))}
                disabled={currentReceivedPage === 1}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 enabled:hover:bg-slate-50 disabled:opacity-40"
              >
                Previous
              </button>
              {Array.from({ length: receivedPageCount }, (_, index) => index + 1).map((page) => (
                <button
                  key={page}
                  type="button"
                  aria-current={page === currentReceivedPage ? 'page' : undefined}
                  onClick={() => setReceivedPage(page)}
                  className={`min-w-8 px-2.5 py-1.5 rounded-lg border text-xs font-bold ${
                    page === currentReceivedPage
                      ? 'border-ocean-600 bg-ocean-600 text-white'
                      : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {page}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setReceivedPage((page) => Math.min(receivedPageCount, page + 1))}
                disabled={currentReceivedPage === receivedPageCount}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 enabled:hover:bg-slate-50 disabled:opacity-40"
              >
                Next
              </button>
            </nav>
          </div>
        )}
      </section>

      {viewingReceivedBatch &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-4"
            onClick={(event) => {
              if (event.target === event.currentTarget) setViewingReceivedBatchId('');
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="received-batch-ledger-title"
              className="w-full max-w-3xl max-h-[85vh] overflow-y-auto rounded-2xl bg-white shadow-2xl"
              onKeyDown={(event) => {
                if (event.key === 'Escape') setViewingReceivedBatchId('');
              }}
            >
              <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-4">
                <div>
                  <h3 id="received-batch-ledger-title" className="font-extrabold text-slate-900">
                    Custody history — {viewingReceivedBatch.batchCode}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    {getCommodity(viewingReceivedBatch.species).name} · {viewingReceivedBatch.weightKg.toFixed(1)} kg
                  </p>
                  {getCommodity(viewingReceivedBatch.species).demoOnly && (
                    <p className="mt-1 text-[10px] font-semibold text-amber-800">
                      POC demo product — handling and forecast settings are illustrative, not validated for operational use.
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  autoFocus
                  onClick={() => setViewingReceivedBatchId('')}
                  className="px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-bold text-xs"
                >
                  Close
                </button>
              </div>

              <div className="p-5">
                {viewingReceiptLog?.spoiledKg == null ? (
                  <p className="mb-4 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg p-3">
                    No receipt loss assessment was recorded for this batch. It is excluded from measured loss totals.
                  </p>
                ) : (
                  <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs">
                    <p className="font-bold text-emerald-950">
                      Plant-reported spoiled / rejected: {viewingReceiptLog.spoiledKg.toFixed(1)} kg
                    </p>
                    <p className="mt-1 text-emerald-900">{viewingReceiptLog.spoilageReason}</p>
                    <p className="mt-1 text-emerald-800">
                      Recorded by {viewingReceiptLog.actor} · {formatAuditTimestamp(viewingReceiptLog.timestamp)}
                    </p>
                  </div>
                )}
                {viewingReceivedBatch.traceLogs?.length ? (
                  <ol className="space-y-3">
                    {viewingReceivedBatch.traceLogs.map((log) => (
                      <li
                        key={log.id}
                        className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs"
                      >
                        <div>
                          <p className="font-bold text-slate-800">{log.stage}</p>
                          <p className="text-slate-700 mt-1">{log.actor}</p>
                          <p className="text-slate-500 mt-0.5">{log.location}</p>
                          <p className="text-slate-500 mt-1">
                            {log.temperatureC}°C · {log.iceCondition}
                          </p>
                          {log.remarks && <p className="text-slate-500 mt-1">{log.remarks}</p>}
                          {log.spoiledKg != null && (
                            <p className="mt-2 font-semibold text-amber-900">
                              Receipt assessment: {log.spoiledKg.toFixed(1)} kg spoiled/rejected
                              {log.spoilageReason ? ` — ${log.spoilageReason}` : ''}
                            </p>
                          )}
                        </div>
                        <time className="text-[11px] text-slate-500 sm:text-right">
                          {formatAuditTimestamp(log.timestamp)}
                        </time>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-3">
                    No custody audit entries are available for this received batch.
                  </p>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Simulated SMS Dispatch Broadcast Log */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
          <div>
            <h3 className="text-base font-extrabold text-slate-800 flex items-center gap-2">
              <Send className="w-4 h-4 text-ocean-600" />
              <span>Simulated SMS Dispatch Broadcasts & Coastal Safety Alerts</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Demo log of alert and transaction messages. Entries are stored for review; no SMS carrier is connected.
            </p>
          </div>
          <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
            {smsLogs.length} log entries
          </span>
        </div>

        <div className="space-y-2.5 max-h-56 overflow-y-auto">
          {smsLogs.length === 0 ? (
            <p className="text-xs text-slate-400 py-4 text-center">No SMS log entries found.</p>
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
                  <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full inline-block mt-1">
                    Simulated · not sent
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
