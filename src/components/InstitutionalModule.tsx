'use client';

import React, { useState, useEffect } from 'react';
import { CatchBatchItem, Municipality, Species, SmsLogItem } from '@/lib/types';
import { COMMODITY_LIST, getCommodity } from '@/lib/commodities';
import { Language, translations } from '@/lib/i18n';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  BarChart3,
  TrendingDown,
  ShieldCheck,
  Award,
  Download,
  Building,
  Search,
  Send,
  Filter,
  Sun,
  Moon,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';

interface InstitutionalModuleProps {
  batches: CatchBatchItem[];
  lang: Language;
  isGaleWarning: boolean;
  simulationPreset: string;
  onSimulationUpdated: (preset: string, isGale: boolean) => void;
}

export const InstitutionalModule: React.FC<InstitutionalModuleProps> = ({
  batches,
  lang,
  isGaleWarning,
  simulationPreset,
  onSimulationUpdated,
}) => {
  const t = translations[lang];
  const [updatingWeather, setUpdatingWeather] = useState<boolean>(false);
  const [weatherFeedback, setWeatherFeedback] = useState<string | null>(null);

  const [analyticsLoading, setAnalyticsLoading] = useState<boolean>(true);
  const [analyticsData, setAnalyticsData] = useState<{
    totalBatches: number;
    totalVolumeKg: number;
    totalCrabKg: number;
    totalOysterKg: number;
    gradeAComplianceRate: number;
    receivedBatchCount: number;
    measuredBatchCount: number;
    syntheticAssessmentCount: number;
    assessmentCoveragePct: number | null;
    assessedVolumeKg: number;
    observedSpoiledKg: number;
    notReportedSpoiledKg: number;
    observedSpoilageRatePct: number | null;
    municipalDistribution: Array<{
      municipality: Municipality;
      totalVolumeKg: number;
      totalCrabKg: number;
      totalOysterKg: number;
      volumeSharePct: number;
      gradeAPct: number;
      batchCount: number;
      commodityVolumes: Array<{
        code: Species;
        name: string;
        localName: string;
        totalKg: number;
      }>;
      measuredBatchCount: number;
      assessedVolumeKg: number;
      observedSpoiledKg: number;
      observedSpoilageRatePct: number | null;
    }>;
    spoilageTrendSeries: Array<{
      date: string;
      fullDate: string;
      assessedVolumeKg: number;
      observedSpoiledKg: number;
      notReportedSpoiledKg: number;
      observedSpoilageRatePct: number | null;
      assessedBatchCount: number;
    }>;
  } | null>(null);

  // Searchable SMS Outbox state
  const [smsLogs, setSmsLogs] = useState<SmsLogItem[]>([]);
  const [smsSearchQuery, setSmsSearchQuery] = useState<string>('');
  const [smsRoleFilter, setSmsRoleFilter] = useState<string>('ALL');
  const [smsLangFilter, setSmsLangFilter] = useState<string>('ALL');

  const fetchAnalytics = async () => {
    try {
      setAnalyticsLoading(true);
      const res = await fetch('/api/analytics/spoilage');
      if (res.ok) {
        const json = await res.json();
        setAnalyticsData(json.data);
      }
    } catch (err) {
      console.error('Failed to fetch analytics:', err);
    } finally {
      setAnalyticsLoading(false);
    }
  };

  const fetchSmsLogs = async () => {
    try {
      const params = new URLSearchParams();
      if (smsSearchQuery.trim()) params.set('search', smsSearchQuery.trim());
      if (smsRoleFilter !== 'ALL') params.set('role', smsRoleFilter);
      if (smsLangFilter !== 'ALL') params.set('language', smsLangFilter);

      const res = await fetch(`/api/sms?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setSmsLogs(json.data || []);
      }
    } catch (err) {
      console.error('Failed to fetch SMS logs:', err);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, [batches]);

  useEffect(() => {
    fetchSmsLogs();
  }, [smsSearchQuery, smsRoleFilter, smsLangFilter]);

  const handleDownloadCsv = () => {
    if (!batches || batches.length === 0) return;

    const headers = [
      'Batch Code',
      'Commodity',
      'Weight (kg)',
      'Grade',
      'Boat ID',
      'Dock Municipality',
      'Ice Slurry (kg)',
      'Cold Boxes (50L)',
      'Status',
      'Harvest Date',
      'Logged At',
    ];

    const rows = batches.map((b) => [
      `"${b.batchCode}"`,
      `"${getCommodity(b.species).name} (${b.species})"`,
      b.weightKg.toFixed(1),
      `"${b.grade}"`,
      `"${b.boatId}"`,
      `"${b.dockMunicipality}"`,
      b.iceSlurryKg,
      b.coldBoxes,
      `"${b.status}"`,
      `"${b.harvestDate}"`,
      `"${b.loggedAt}"`,
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute(
      'download',
      `AquaTrace_Northern_Negros_Registry_${new Date().toISOString().split('T')[0]}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleSwitchPreset = async (preset: string) => {
    setUpdatingWeather(true);
    setWeatherFeedback(null);
    try {
      const res = await fetch('/api/settings/simulation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ preset }),
      });
      if (res.ok) {
        const json = await res.json();
        onSimulationUpdated(preset, Boolean(json.isGaleWarning));
        setWeatherFeedback(
          json.isGaleWarning
          ? 'PAGASA Gale Warning #3 simulated. MSME forecasts halted to 0.0 kg and demo SMS alert records created for cooperatives and plants.'
            : `Corridor weather advisory updated to ${preset}. Normal DOST Form 2B forecasting active.`
        );
        fetchSmsLogs();
      }
    } catch (err) {
      console.error('Failed to broadcast PAGASA advisory:', err);
    } finally {
      setUpdatingWeather(false);
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-extrabold text-slate-800">
              {t.institutionalTitle}
            </h2>
            <span className="text-xs font-bold px-2 py-0.5 rounded bg-teal-100 text-teal-800 border border-teal-300">
              DOST-PCAARRD Impact Monitoring
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">{t.institutionalSubtitle}</p>
        </div>

        <button
          onClick={handleDownloadCsv}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-sm transition-colors"
        >
          <Download className="w-4 h-4 text-sky-400" />
          <span>Export Registry CSV</span>
        </button>
      </div>

      {/* Official BFAR PAGASA Coastal Advisory & Gale Warning Control Panel */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h3 className="text-base font-extrabold text-slate-800 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-teal-600" />
              <span>Official BFAR / PAGASA Coastal Weather &amp; Gale Warning Authority</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Only BFAR / MAO can issue corridor-wide storm warnings. Changes immediately update DOST Form 2B forecasts and dispatch SMS alerts to MSMEs and Cooperatives.
            </p>
          </div>
          <span className="text-[11px] font-mono font-bold px-3 py-1 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
            Active: {simulationPreset}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-4 text-xs">
          <button
            type="button"
            disabled={updatingWeather}
            onClick={() => handleSwitchPreset('LIVE_MARINE_API')}
            className={`p-3 rounded-xl border text-left transition-all ${
              simulationPreset === 'LIVE_MARINE_API' && !isGaleWarning
                ? 'border-teal-500 bg-teal-50/80 text-teal-950 ring-2 ring-teal-500/20 font-bold shadow-sm'
                : 'border-slate-200 hover:bg-slate-50 text-slate-700'
            }`}
          >
            <div className="flex items-center gap-2 mb-1 text-teal-700">
              <Sparkles className="w-4 h-4" />
              <span className="font-extrabold">Live Open-Meteo Tides + Moon</span>
            </div>
            <p className="text-[11px] text-slate-500 font-normal">
              Free real-time 7-day Open-Meteo Marine sea-level tides &amp; astronomical moon phase (zero API key).
            </p>
          </button>

          <button
            type="button"
            disabled={updatingWeather}
            onClick={() => handleSwitchPreset('NORMAL_AMIHAN')}
            className={`p-3 rounded-xl border text-left transition-all ${
              simulationPreset === 'NORMAL_AMIHAN' && !isGaleWarning
                ? 'border-emerald-500 bg-emerald-50/80 text-emerald-950 ring-2 ring-emerald-500/20 font-bold shadow-sm'
                : 'border-slate-200 hover:bg-slate-50 text-slate-700'
            }`}
          >
            <div className="flex items-center gap-2 mb-1 text-emerald-700">
              <Sun className="w-4 h-4" />
              <span className="font-extrabold">{t.simPresetNormal}</span>
            </div>
            <p className="text-[11px] text-slate-500 font-normal">
              Moderate Amihan breeze (Ti=1.00, Lp=0.95, Ws=1.05). Normal harvesting &amp; cold-chain dispatch.
            </p>
          </button>

          <button
            type="button"
            disabled={updatingWeather}
            onClick={() => handleSwitchPreset('SPRING_TIDE_FULL_MOON')}
            className={`p-3 rounded-xl border text-left transition-all ${
              simulationPreset === 'SPRING_TIDE_FULL_MOON' && !isGaleWarning
                ? 'border-sky-500 bg-sky-50/80 text-sky-950 ring-2 ring-sky-500/20 font-bold shadow-sm'
                : 'border-slate-200 hover:bg-slate-50 text-slate-700'
            }`}
          >
            <div className="flex items-center gap-2 mb-1 text-sky-700">
              <Moon className="w-4 h-4" />
              <span className="font-extrabold">{t.simPresetSpring}</span>
            </div>
            <p className="text-[11px] text-slate-500 font-normal">
              Spring Tide + Full Moon surge (Ti=1.22, Lp=1.18). Alerts MSMEs of peak incoming catches.
            </p>
          </button>

          <button
            type="button"
            disabled={updatingWeather}
            onClick={() => handleSwitchPreset('PAGASA_GALE_WARNING')}
            className={`p-3 rounded-xl border text-left transition-all ${
              isGaleWarning || simulationPreset === 'PAGASA_GALE_WARNING'
                ? 'border-red-500 bg-red-50 text-red-950 ring-2 ring-red-500/20 font-bold shadow-sm'
                : 'border-slate-200 hover:bg-slate-50 text-slate-700'
            }`}
          >
            <div className="flex items-center gap-2 mb-1 text-red-700">
              <ShieldAlert className="w-4 h-4" />
              <span className="font-extrabold">{t.simPresetGale}</span>
            </div>
            <p className="text-[11px] text-slate-500 font-normal">
              Sets Ws=0.00. Halts all forecasts to 0 kg and broadcasts emergency SMS alerts to all ports &amp; plants.
            </p>
          </button>
        </div>

        {weatherFeedback && (
          <p className="mt-3 text-xs font-semibold px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-800">
            📢 {weatherFeedback}
          </p>
        )}
      </div>

      {analyticsData && analyticsData.syntheticAssessmentCount > 0 && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950">
          <strong>Synthetic sample data:</strong> {analyticsData.syntheticAssessmentCount} seeded receipt assessments are generated examples, not measurements from a plant. Do not treat these values as actual loss rates or a baseline.
        </div>
      )}

      {/* Receipt Assessment KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold mb-2">
            <span>
              {analyticsData?.syntheticAssessmentCount
                ? 'Reported / simulated spoilage rate'
                : 'Reported spoilage rate'}
            </span>
            <TrendingDown className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black text-emerald-700">
              {analyticsData?.observedSpoilageRatePct == null
                ? '—'
                : `${analyticsData.observedSpoilageRatePct}%`}
            </span>
          </div>
          <p className="text-[11px] text-slate-500 font-semibold mt-2">
            Spoiled/rejected kg ÷ landed kg from assessed receipts
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold mb-2">
            <span>
              {analyticsData?.syntheticAssessmentCount
                ? 'Reported / simulated spoiled / rejected'
                : 'Reported spoiled / rejected'}
            </span>
            <ShieldCheck className="w-4 h-4 text-ocean-600" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black text-ocean-950">
              {analyticsData && analyticsData.measuredBatchCount > 0
                ? analyticsData.observedSpoiledKg.toFixed(1)
                : '—'}
            </span>
            <span className="text-sm font-bold text-ocean-700">kg</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-2">
            {analyticsData && analyticsData.measuredBatchCount > 0
              ? `From ${analyticsData.measuredBatchCount} assessed receipt(s)`
              : 'No receipt assessments recorded'}
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold mb-2">
            <span>Assessment coverage</span>
            <BarChart3 className="w-4 h-4 text-sky-600" />
          </div>
          <div className="flex items-baseline gap-1">
            <span className="text-3xl font-black text-sky-800">
              {analyticsData?.assessmentCoveragePct == null
                ? '—'
                : `${analyticsData.assessmentCoveragePct}%`}
            </span>
          </div>
          <p className="text-[11px] text-slate-500 mt-2">
            {analyticsData
              ? `${analyticsData.measuredBatchCount} of ${analyticsData.receivedBatchCount} received batches assessed`
              : 'Loading receipt assessment records'}
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold mb-2">
            <span>Grade A volume</span>
            <Award className="w-4 h-4 text-amber-500" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black text-amber-950">
              {analyticsData?.gradeAComplianceRate || 0}%
            </span>
            <span className="text-xs font-bold text-slate-500">pass</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-2">
            Firm carapace & claws intact
          </p>
        </div>
      </div>

      {/* 14-Day Measured Receipt Outcomes */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-6">
          <div>
            <h3 className="text-base font-extrabold text-slate-800 flex items-center gap-2">
              <TrendingDown className="w-5 h-5 text-emerald-600" />
              <span>Plant Receipt Assessments (Last 14 Days)</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {analyticsData?.syntheticAssessmentCount
                ? 'Includes seeded synthetic examples, clearly marked above. These values are not plant measurements; dates without assessments are omitted.'
                : 'Plant QA records intake weights and inspection notes. Rates use plant-reported spoiled/rejected kg ÷ landed kg from assessed batches; entries are not independently verified, and dates without assessments are omitted.'}
            </p>
          </div>
        </div>

        <div className="h-72 w-full">
          {analyticsLoading ? (
            <div className="h-full flex items-center justify-center text-xs text-slate-400">
              Loading receipt assessment records...
            </div>
          ) : analyticsData?.spoilageTrendSeries && analyticsData.spoilageTrendSeries.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analyticsData.spoilageTrendSeries} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis unit=" kg" tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip
                formatter={(value: number, name: string) => [
                  `${Number(value).toFixed(1)} kg`,
                  name,
                ]}
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    borderColor: '#cbd5e1',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                <Bar
                  dataKey="observedSpoiledKg"
                  name={analyticsData.syntheticAssessmentCount > 0
                    ? 'Reported / simulated spoiled / rejected'
                    : 'Plant-reported spoiled / rejected'}
                  fill="#ef4444"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="notReportedSpoiledKg"
                  name="Assessed weight not reported as spoiled"
                  fill="#10b981"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex items-center justify-center text-xs text-slate-400">
              No plant receipt assessments recorded yet. Older received batches are not treated as measured losses.
            </div>
          )}
        </div>
      </div>

      {/* Municipal Catch Share Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
        <div className="pb-4 border-b border-slate-100 mb-6">
          <h3 className="text-base font-extrabold text-slate-800 flex items-center gap-2">
            <Building className="w-5 h-5 text-ocean-600" />
            <span>Northern Negros Catch Share &amp; Receipt Assessments</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            E.B. Magalona (Blue Crab Capital), Silay City, Victorias City, and Cadiz City.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-3">Municipality</th>
                <th className="py-2.5 px-3">Batches</th>
                {COMMODITY_LIST.map((commodity) => (
                  <th key={commodity.code} className="py-2.5 px-3">
                    {commodity.name} (kg)
                  </th>
                ))}
                <th className="py-2.5 px-3">Total Landed (kg)</th>
                <th className="py-2.5 px-3">Corridor Share</th>
                <th className="py-2.5 px-3">Grade A Pass</th>
                <th className="py-2.5 px-3">Assessed batches</th>
                <th className="py-2.5 px-3">
                  Reported spoiled {analyticsData?.syntheticAssessmentCount ? '(incl. synthetic samples)' : ''} (kg)
                </th>
                <th className="py-2.5 px-3 text-right">Reported loss rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {analyticsData?.municipalDistribution.map((muni) => (
                <tr key={muni.municipality} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-2.5 px-3 font-bold text-slate-800">{muni.municipality}</td>
                  <td className="py-2.5 px-3 text-slate-600 font-mono">{muni.batchCount}</td>
                  {muni.commodityVolumes.map((commodity) => (
                    <td key={commodity.code} className="py-2.5 px-3 text-slate-700 font-semibold">
                      {commodity.totalKg.toFixed(1)} kg
                    </td>
                  ))}
                  <td className="py-2.5 px-3 font-extrabold text-slate-900">{muni.totalVolumeKg} kg</td>
                  <td className="py-2.5 px-3">
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-bold text-[10px]">
                      {muni.volumeSharePct}%
                    </span>
                  </td>
                  <td className="py-2.5 px-3">
                    <span className="text-emerald-700 font-bold">{muni.gradeAPct}%</span>
                  </td>
                  <td className="py-2.5 px-3 text-slate-600 font-mono">
                    {muni.measuredBatchCount}
                  </td>
                  <td className="py-2.5 px-3 font-semibold text-amber-800">
                    {muni.measuredBatchCount > 0 ? muni.observedSpoiledKg.toFixed(1) : '—'}
                  </td>
                  <td className="py-2.5 px-3 text-right font-bold text-slate-700">
                    {muni.observedSpoilageRatePct == null
                      ? 'Not measured'
                      : `${muni.observedSpoilageRatePct}%`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Searchable Transactional SMS Alert Outbox (Prompt 3 Requirement) */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 mb-4">
          <div>
            <h3 className="text-base font-extrabold text-slate-800 flex items-center gap-2">
              <Send className="w-5 h-5 text-ocean-600" />
              <span>{t.smsOutboxTitle}</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Demo audit log for weather alerts, batch intake, thermal breaches, and receipt confirmations. Entries are not sent through an SMS carrier.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto text-xs">
            {/* Search Box */}
            <div className="relative flex-1 sm:w-56">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                value={smsSearchQuery}
                onChange={(e) => setSmsSearchQuery(e.target.value)}
                placeholder="Search recipient, phone, batch..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-slate-800 focus:outline-none focus:ring-1 focus:ring-ocean-500"
              />
            </div>

            {/* Role Filter */}
            <select
              value={smsRoleFilter}
              onChange={(e) => setSmsRoleFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-medium text-slate-700 focus:outline-none focus:ring-1 focus:ring-ocean-500"
            >
              <option value="ALL">All Roles</option>
              <option value="MSME Processor">MSME Processors</option>
              <option value="Fisherfolk Coop">Fisherfolk Coops</option>
              <option value="BFAR Inspector">BFAR Inspectors</option>
            </select>

            {/* Language Filter */}
            <select
              value={smsLangFilter}
              onChange={(e) => setSmsLangFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-medium text-slate-700 focus:outline-none focus:ring-1 focus:ring-ocean-500"
            >
              <option value="ALL">All Languages</option>
              <option value="EN">English</option>
              <option value="HIL">Hiligaynon</option>
            </select>
          </div>
        </div>

        {/* SMS Outbox Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-3">Recipient</th>
                <th className="py-2.5 px-3">Role</th>
                <th className="py-2.5 px-3">Lang</th>
                <th className="py-2.5 px-3">Message Body</th>
                <th className="py-2.5 px-3">Batch Code</th>
                <th className="py-2.5 px-3">Logged at</th>
                <th className="py-2.5 px-3 text-right">Delivery</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {smsLogs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    No SMS broadcast logs found matching filters.
                  </td>
                </tr>
              ) : (
                smsLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <div className="font-bold text-slate-800">{log.recipientName}</div>
                      <div className="text-[10px] text-slate-400 font-mono">{log.recipientPhone}</div>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-bold text-[10px]">
                        {log.role}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap font-mono font-bold text-sky-800">
                      {log.language}
                    </td>
                    <td className="py-2.5 px-3 text-slate-700 text-[11px] max-w-md">
                      {log.messageBody}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[10px] text-ocean-700 font-bold whitespace-nowrap">
                      {log.batchCode || '—'}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap text-slate-500 font-mono text-[10px]">
                      {new Date(log.sentAt).toLocaleString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap text-right">
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-800 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                        Simulated · not sent
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
