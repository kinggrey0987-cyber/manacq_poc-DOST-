'use client';

import React, { useState, useEffect } from 'react';
import { CatchBatchItem, Species, QualityGrade, Municipality, SessionUser } from '@/lib/types';
import { Language, translations } from '@/lib/i18n';
import { getCommodity } from '@/lib/commodities';
import { QrTicketModal } from './QrTicketModal';
import {
  Scale,
  Anchor,
  Ship,
  Sparkles,
  QrCode,
  CheckCircle2,
  AlertCircle,
  Snowflake,
  Search,
  Clock,
  HardDriveDownload,
  Box,
} from 'lucide-react';

interface CooperativeModuleProps {
  currentUser: SessionUser;
  batches: CatchBatchItem[];
  onAddBatchOnline: (data: Partial<CatchBatchItem>) => Promise<CatchBatchItem | null>;
  onAddBatchOffline: (data: Partial<CatchBatchItem>) => Promise<CatchBatchItem | null>;
  isOfflineMode: boolean;
  isGaleWarning: boolean;
  lang: Language;
  pendingSyncCount: number;
}

const MUNICIPALITY_PRESETS = [
  {
    name: 'E.B. Magalona' as Municipality,
    dock: 'Tomongtong Mangrove Eco-Park Port',
    coopName: 'E.B. Magalona Coastal Fisherfolk Assoc.',
    msmeName: 'Negros Blue Crab Exports Inc.',
    boats: ['F/B Sto. Niño', 'F/B Blue Horizon', 'F/B Tomongtong Star', 'F/B San Pedro'],
  },
  {
    name: 'Silay City' as Municipality,
    dock: 'Mambulac Fish Port',
    coopName: 'Silay Bay Crabbers Coop',
    msmeName: 'Silay Cold-Chain Seafoods',
    boats: ['F/B Lady of Peace', 'F/B Silay Pearl', 'F/B Sea Runner'],
  },
  {
    name: 'Victorias City' as Municipality,
    dock: 'Daan Banwa Port',
    coopName: 'Victorias Oyster & Marine Producers',
    msmeName: 'Victorias Marine Cannery',
    boats: ['F/B Malihao Star', 'F/B Sugarlandia Sea', 'F/B San Roque IV'],
  },
  {
    name: 'Cadiz City' as Municipality,
    dock: 'Banquerohan Fish Port',
    coopName: 'Cadiz Reef Artisanal Coop',
    msmeName: 'Cadiz Fresh-Chill Processors',
    boats: ['F/B Cadiz Queen', 'F/B Banquerohan Explorer', 'F/B Northern Star', 'F/B Visayan Deep'],
  },
];

export const CooperativeModule: React.FC<CooperativeModuleProps> = ({
  currentUser,
  batches,
  onAddBatchOnline,
  onAddBatchOffline,
  isOfflineMode,
  isGaleWarning,
  lang,
  pendingSyncCount,
}) => {
  const t = translations[lang];

  // Lock municipality strictly to authenticated Cooperative Officer's assigned port
  const assignedMuni: Municipality = currentUser.municipality || 'E.B. Magalona';

  // Form State
  const [species, setSpecies] = useState<Species>('BLUE_SWIMMING_CRAB');
  const [weightKg, setWeightKg] = useState<string>('55.0');
  const [boatIndex, setBoatIndex] = useState<number>(0);
  const [customBoat, setCustomBoat] = useState<string>('');
  const [grade, setGrade] = useState<QualityGrade>('GRADE_A');
  const [notes, setNotes] = useState<string>('Inspected firm carapace, chilled immediately with seawater slurry.');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  // Option A: Dock-Only Forecast & Ice Prep state
  const [dockForecast, setDockForecast] = useState<{
    predictedYieldKg: number;
    requiredIceSlurryKg: number;
    coldBoxes50LNeeded: number;
    notes: string;
  } | null>(null);

  useEffect(() => {
    if (isOfflineMode) return;
    let cancelled = false;
    fetch(`/api/forecast?species=${species}&municipality=${encodeURIComponent(assignedMuni)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!cancelled && json?.success && json.data?.summary) {
          setDockForecast({
            predictedYieldKg: json.data.summary.totalProjectedYieldKg,
            requiredIceSlurryKg: json.data.summary.totalRequiredIceSlurryKg,
            coldBoxes50LNeeded: json.data.summary.totalColdBoxesNeeded,
            notes: json.data.forecasts?.[0]?.notes || '',
          });
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [species, assignedMuni, isOfflineMode, isGaleWarning, batches.length]);

  // QR Modal State
  const [selectedBatchForQr, setSelectedBatchForQr] = useState<CatchBatchItem | null>(null);
  const [isQrModalOpen, setIsQrModalOpen] = useState<boolean>(false);

  // Table filter state
  const [tableSpeciesFilter, setTableSpeciesFilter] = useState<'ALL' | Species>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const currentMuniObj = MUNICIPALITY_PRESETS.find((m) => m.name === assignedMuni) || MUNICIPALITY_PRESETS[0];
  const selectedBoat = customBoat.trim() || currentMuniObj.boats[boatIndex] || currentMuniObj.boats[0];

  const numericWeight = parseFloat(weightKg) || 0;
  const selectedCommodity = getCommodity(species);
  const estimatedSlurryKg = (numericWeight * selectedCommodity.iceMultiplier).toFixed(1);
  const estimatedBoxes = Math.ceil(numericWeight / 25) || 0;
  const harvestDate = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());

  const handleSubmitCatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!numericWeight || numericWeight <= 0) return;

    setIsSubmitting(true);
    setSuccessBanner(null);

    const payload: Partial<CatchBatchItem> = {
      species,
      weightKg: numericWeight,
      grade,
      boatId: selectedBoat,
      dockMunicipality: assignedMuni,
      notes,
      harvestDate,
    };

    try {
      let created: CatchBatchItem | null = null;
      if (isOfflineMode) {
        created = await onAddBatchOffline(payload);
        setSuccessBanner(
          lang === 'en'
            ? `Offline catch saved into IndexedDB! (Batch: ${created?.batchCode}). Will auto-sync when network is restored.`
            : `Naka-save sa IndexedDB! (Batch: ${created?.batchCode}). Masabay sa server pag may koneksyon na.`
        );
      } else {
        created = await onAddBatchOnline(payload);
        setSuccessBanner(
          lang === 'en'
            ? `Catch recorded directly to SQLite database! (Batch: ${created?.batchCode})`
            : `Narekord sa SQLite database! (Batch: ${created?.batchCode})`
        );
      }

      if (created) {
        setSelectedBatchForQr(created);
        setIsQrModalOpen(true);
      }
    } catch (err: any) {
      console.error('Failed to log catch:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredBatches = batches.filter((b) => {
    if (tableSpeciesFilter !== 'ALL' && b.species !== tableSpeciesFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        b.batchCode.toLowerCase().includes(q) ||
        b.boatId.toLowerCase().includes(q) ||
        b.dockMunicipality.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* Offline Alert Badge */}
      {isOfflineMode && (
        <div className="bg-amber-50 border-l-4 border-amber-500 p-4 rounded-r-xl shadow-sm flex items-start gap-3 no-print">
          <AlertCircle className="w-5 h-5 text-amber-600 mt-0.5 shrink-0" />
          <div className="text-xs">
            <p className="font-bold text-amber-900">
              {t.offlineBadge} ({pendingSyncCount} {t.pendingSyncCount})
            </p>
            <p className="text-amber-800 mt-0.5">
              {lang === 'en'
                ? 'Catches submitted now are securely cached in your browser IndexedDB with scannable QR labels. When Online mode is restored, all queued items auto-sync into SQLite.'
                : 'Ang mga dakop masave sa memory sang imo browser upod ang QR code. Pagsiga sang internet, auto-sync ini sa sentral nga database.'}
            </p>
          </div>
        </div>
      )}

      {/* Success Notification */}
      {successBanner && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 p-4 rounded-xl shadow-sm flex items-center justify-between gap-3 animate-in slide-in-from-top-2 no-print">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span className="text-xs font-semibold">{successBanner}</span>
          </div>
          <button
            onClick={() => setSuccessBanner(null)}
            className="text-xs font-bold text-emerald-700 hover:text-emerald-900 px-2 py-1"
          >
            ✕
          </button>
        </div>
      )}

      {/* Main Grid: Catch Form & DOST Specs */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 no-print">
        {/* Form Container (7 Cols) */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-6">
            <div>
              <h2 className="text-lg font-extrabold text-slate-800 flex items-center gap-2">
                <Scale className="w-5 h-5 text-ocean-600" />
                <span>{t.logCatchTitle}</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">{t.logCatchSubtitle}</p>
            </div>
            <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-ocean-50 text-ocean-700 border border-ocean-200">
              DOST Form 2B Standard
            </span>
          </div>

          <form onSubmit={handleSubmitCatch} className="space-y-5 text-xs">
            {/* Commodity Toggle */}
            <div>
              <label className="block font-bold text-slate-700 mb-2">
                {t.speciesLabel}
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setSpecies('BLUE_SWIMMING_CRAB');
                    setNotes(getCommodity('BLUE_SWIMMING_CRAB').defaultNotes);
                  }}
                  className={`flex items-center gap-3 p-3 rounded-xl border transition-all text-left ${
                    species === 'BLUE_SWIMMING_CRAB'
                      ? 'border-crab-500 bg-crab-50/70 text-crab-950 ring-2 ring-crab-500/20 shadow-sm'
                      : 'border-slate-200 bg-slate-50/50 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <span className="text-2xl">{getCommodity('BLUE_SWIMMING_CRAB').icon}</span>
                  <div>
                    <span className="font-extrabold block text-xs">
                      {lang === 'en' ? getCommodity('BLUE_SWIMMING_CRAB').name : getCommodity('BLUE_SWIMMING_CRAB').localName}
                    </span>
                    <span className="text-[11px] text-slate-500 italic block font-serif">
                      {getCommodity('BLUE_SWIMMING_CRAB').scientificName}
                    </span>
                    <span className="text-[10px] text-crab-700 font-semibold block mt-0.5">
                      Ice to prepare: {getCommodity('BLUE_SWIMMING_CRAB').iceMultiplier.toFixed(1)} kg per kg catch
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSpecies('OYSTER');
                    setNotes(getCommodity('OYSTER').defaultNotes);
                  }}
                  className={`flex items-center gap-3 p-3 rounded-xl border transition-all text-left ${
                    species === 'OYSTER'
                      ? 'border-ocean-500 bg-ocean-50/70 text-ocean-950 ring-2 ring-ocean-500/20 shadow-sm'
                      : 'border-slate-200 bg-slate-50/50 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <span className="text-2xl">{getCommodity('OYSTER').icon}</span>
                  <div>
                    <span className="font-extrabold block text-xs">
                      {lang === 'en' ? getCommodity('OYSTER').name : getCommodity('OYSTER').localName}
                    </span>
                    <span className="text-[11px] text-slate-500 italic block font-serif">
                      {getCommodity('OYSTER').scientificName}
                    </span>
                    <span className="text-[10px] text-ocean-700 font-semibold block mt-0.5">
                      Ice to prepare: {getCommodity('OYSTER').iceMultiplier.toFixed(1)} kg per kg catch
                    </span>
                  </div>
                </button>
              </div>
            </div>

            {/* Weight Input & Dynamic Ice-Slurry Preview */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-bold text-slate-700 mb-1.5 flex items-center justify-between">
                  <span>{t.weightLabel}</span>
                  <span className="text-[11px] text-slate-400 font-normal">Digital Scale Verification</span>
                </label>
                <div className="relative">
                  <input
                    type="number"
                    step="0.1"
                    min="0.5"
                    max="1500"
                    required
                    value={weightKg}
                    onChange={(e) => setWeightKg(e.target.value)}
                    placeholder={t.weightPlaceholder}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-extrabold text-slate-800 focus:outline-none focus:ring-2 focus:ring-ocean-500 focus:border-ocean-500 pr-12 shadow-inner"
                  />
                  <span className="absolute right-3.5 top-2.5 font-bold text-slate-400 text-xs">
                    kg
                  </span>
                </div>
              </div>

              {/* Dynamic Readiness Preview */}
              <div className="bg-sky-50/80 rounded-xl p-3 border border-sky-200/80 flex flex-col justify-between">
                <span className="text-[11px] font-bold text-sky-900 flex items-center gap-1">
                  <Snowflake className="w-3.5 h-3.5 text-sky-600" />
                  {lang === 'en' ? 'Calculated Ice-Slurry Requirement' : 'Kinahanglan nga Yelo'}
                </span>
                <div className="flex items-baseline justify-between mt-1">
                  <div>
                    <span className="text-lg font-black text-sky-950">{estimatedSlurryKg}</span>
                    <span className="text-xs font-semibold text-sky-700 ml-1">kg slurry</span>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-extrabold text-sky-900">{estimatedBoxes}</span>
                    <span className="text-[11px] text-sky-700 ml-1">x 50L cold boxes</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Locked Municipality & Landing Dock (RBAC Port Isolation) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-bold text-slate-700 mb-1.5 flex items-center gap-1">
                  <Anchor className="w-3.5 h-3.5 text-ocean-600" />
                  <span>{t.dockLabel}</span>
                </label>
                <div className="w-full px-3 py-2 rounded-xl border border-sky-200 bg-sky-50/70 text-xs font-bold text-ocean-900">
                  {assignedMuni} ({currentMuniObj.dock})
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1.5 flex items-center gap-1">
                  <Ship className="w-3.5 h-3.5 text-ocean-600" />
                  <span>Assigned Cooperative & MSME</span>
                </label>
                <div className="p-2 rounded-xl border border-slate-200 bg-slate-100 text-slate-700 text-[11px]">
                  <p className="font-bold truncate">{currentMuniObj.coopName}</p>
                  <p className="text-slate-500 text-[10px] truncate">MSME: {currentMuniObj.msmeName}</p>
                </div>
              </div>
            </div>

            {/* Boat Selection */}
            <div>
              <label className="block font-bold text-slate-700 mb-1.5 flex items-center justify-between">
                <span>{t.boatLabel}</span>
                <span className="text-[10px] text-ocean-600 font-semibold">
                  Registered Cooperative Fleet
                </span>
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-2">
                {currentMuniObj.boats.map((b, idx) => (
                  <button
                    type="button"
                    key={b}
                    onClick={() => {
                      setBoatIndex(idx);
                      setCustomBoat('');
                    }}
                    className={`p-2 rounded-lg border text-left transition-colors ${
                      boatIndex === idx && !customBoat
                        ? 'border-ocean-500 bg-ocean-50/70 text-ocean-950 font-bold'
                        : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <p className="text-xs truncate">{b}</p>
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={customBoat}
                onChange={(e) => setCustomBoat(e.target.value)}
                placeholder={t.customBoatPlaceholder}
                aria-label={t.customBoatLabel}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-ocean-500"
              />
            </div>

            {/* Quality Grade & Notes */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-bold text-slate-700 mb-1.5">
                  {t.gradeLabel}
                </label>
                <select
                  value={grade}
                  onChange={(e) => setGrade(e.target.value as QualityGrade)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-ocean-500 bg-white"
                >
                  <option value="GRADE_A">{t.gradeA}</option>
                  <option value="GRADE_B">{t.gradeB}</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1.5">
                  {t.notesLabel}
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={t.notesPlaceholder}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-ocean-500"
                />
              </div>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isSubmitting}
              className={`w-full py-3.5 px-4 rounded-xl text-white font-extrabold text-sm shadow-md transition-all flex items-center justify-center gap-2 ${
                isOfflineMode
                  ? 'bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-700 hover:to-orange-700 shadow-amber-500/20'
                  : 'bg-gradient-to-r from-ocean-600 via-sky-600 to-teal-600 hover:from-ocean-700 hover:to-teal-700 shadow-sky-500/20'
              }`}
            >
              {isSubmitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  <span>{t.saving}</span>
                </>
              ) : (
                <>
                  <QrCode className="w-4 h-4" />
                  <span>
                    {isOfflineMode
                      ? (lang === 'en' ? 'Save to IndexedDB & Generate QR Ticket' : 'I-save sa IndexedDB & Mag-himo sang QR')
                      : t.submitCatchBtn}
                  </span>
                </>
              )}
            </button>
          </form>
        </div>

        {/* Right Column: Option A Dock-Only Forecast + Offline Info (5 Cols) */}
        <div className="lg:col-span-5 space-y-5">
          {/* Option A: Dock-Only Expected Landing & Ice Prep Card */}
          <div className="bg-white rounded-2xl p-5 border border-sky-200 shadow-sm text-xs space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <span className="font-extrabold text-ocean-900 flex items-center gap-1.5 text-sm">
                <Snowflake className="w-4 h-4 text-sky-600" />
                <span>
                  {lang === 'en'
                    ? `${assignedMuni} Dock Forecast & Ice Prep`
                    : `Patubas kag Yelo sa ${assignedMuni}`}
                </span>
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200">
                Own Port Only
              </span>
            </div>

            {isGaleWarning ? (
              <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-red-900">
                <p className="font-extrabold text-xs">
                  {lang === 'en'
                    ? '0.0 kg — HALTED (BFAR Gale Warning)'
                    : '0.0 kg — GINPAUNTAT (May Gale Warning)'}
                </p>
                <p className="text-[11px] text-red-700 mt-1">
                  {lang === 'en'
                    ? 'Do not deploy crab boats. Keep ice slurry tubs on standby.'
                    : 'Indi magpalawod subong. Hupti ang yelo sa port.'}
                </p>
              </div>
            ) : dockForecast ? (
              <div className="grid grid-cols-3 gap-2">
                <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                  <span className="text-[10px] text-slate-500 block font-semibold">
                    {lang === 'en' ? 'Expected Catch' : 'Ginapaabot'}
                  </span>
                  <strong className="text-base font-black text-slate-900">
                    {dockForecast.predictedYieldKg} kg
                  </strong>
                </div>
                <div className="bg-sky-50 p-2.5 rounded-xl border border-sky-200">
                  <span className="text-[10px] text-sky-800 block font-semibold">
                    {lang === 'en' ? 'Prep Slurry' : 'Preparar Yelo'}
                  </span>
                  <strong className="text-base font-black text-sky-950">
                    {dockForecast.requiredIceSlurryKg} kg
                  </strong>
                </div>
                <div className="bg-amber-50 p-2.5 rounded-xl border border-amber-200">
                  <span className="text-[10px] text-amber-800 block font-semibold">
                    {lang === 'en' ? '50L Boxes' : '50L Box'}
                  </span>
                  <strong className="text-base font-black text-amber-950">
                    {dockForecast.coldBoxes50LNeeded}
                  </strong>
                </div>
              </div>
            ) : (
              <p className="text-[11px] text-slate-400">
                {isOfflineMode
                  ? 'Offline mode active — forecast refreshes automatically upon reconnect.'
                  : 'Loading dock forecast...'}
              </p>
            )}

            <p className="text-[11px] text-slate-500 leading-relaxed">
              {lang === 'en'
                ? 'Scoped strictly to your landing port so officers can pre-chill slurry tubs before dawn boats return.'
                : 'Para lamang sa imo dungkaan agud makapreparar sang yelo antes mag-abot ang mga bangka.'}
            </p>
          </div>

          <div className="bg-gradient-to-br from-slate-900 to-ocean-950 text-white rounded-2xl p-6 shadow-md border border-slate-800">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-3">
              <span className="text-xs font-bold text-sky-400 uppercase tracking-wider flex items-center gap-1.5">
                <Sparkles className="w-4 h-4" /> Harvest Forecast Guide
              </span>
              <span className="text-[10px] bg-sky-900/80 text-sky-200 px-2 py-0.5 rounded font-mono">
                CHMSU POC
              </span>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              {lang === 'en'
                ? 'Every catch you record helps estimate the next 7 days of expected harvest and shows how much ice and storage space processing facilities may need.'
                : 'Kada narekord nga dakop ginagamit sa pagkalkular sang patubas kag kinahanglanon nga yelo sang mga planta sa Northern Negros.'}
            </p>

            <div className="bg-slate-800/80 rounded-xl p-3 mt-4 border border-slate-700 font-mono text-[11px] text-sky-200">
              <p className="text-slate-400 text-[10px] uppercase font-sans mb-1 font-semibold">
                How the estimate works:
              </p>
              <code>Recent catches × product, tide, moon, and weather conditions</code>
            </div>

            <div className="grid grid-cols-2 gap-2 mt-4 text-[11px]">
              <div className="bg-slate-800/50 p-2.5 rounded-lg border border-slate-700/60">
                <span className="text-slate-400 block text-[10px]">Ice needed for crab</span>
                <strong className="text-amber-400 text-xs">1.5 kg / kg catch</strong>
              </div>
              <div className="bg-slate-800/50 p-2.5 rounded-lg border border-slate-700/60">
                <span className="text-slate-400 block text-[10px]">Cold-storage box guide</span>
                <strong className="text-sky-300 text-xs">25 kg capacity</strong>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm text-xs">
            <h3 className="font-extrabold text-slate-800 flex items-center gap-2 mb-2">
              <HardDriveDownload className="w-4 h-4 text-ocean-600" />
              <span>Works without internet</span>
            </h3>
            <p className="text-slate-600 leading-relaxed">
              You can record catches even when there is no mobile signal. Your records are saved on this device and sent to the main system automatically when the connection returns.
            </p>
            <div className="mt-3 flex items-center justify-between text-slate-500 font-medium pt-2 border-t border-slate-100">
              <span>{lang === 'en' ? 'Records waiting to send:' : 'Mga rekord nga nagahulat ipadala:'}</span>
              <span className="font-bold text-slate-800">
                {pendingSyncCount} {lang === 'en' ? (pendingSyncCount === 1 ? 'record' : 'records') : 'ka rekord'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Landing Records Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 no-print">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 mb-4">
          <div>
            <h3 className="text-base font-extrabold text-slate-800 flex items-center gap-2">
              <Clock className="w-4 h-4 text-ocean-600" />
              <span>{t.recentCatchesTitle}</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">{t.recentCatchesSubtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-48">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-ocean-500"
              />
            </div>

            <div className="flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200 text-xs font-semibold">
              <button
                onClick={() => setTableSpeciesFilter('ALL')}
                className={`px-2.5 py-1 rounded-md transition-colors ${
                  tableSpeciesFilter === 'ALL' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                {t.filterAll}
              </button>
              <button
                onClick={() => setTableSpeciesFilter('BLUE_SWIMMING_CRAB')}
                className={`px-2.5 py-1 rounded-md transition-colors ${
                  tableSpeciesFilter === 'BLUE_SWIMMING_CRAB' ? 'bg-white text-crab-800 shadow-sm' : 'text-slate-600'
                }`}
              >
                {t.filterCrabs}
              </button>
              <button
                onClick={() => setTableSpeciesFilter('OYSTER')}
                className={`px-2.5 py-1 rounded-md transition-colors ${
                  tableSpeciesFilter === 'OYSTER' ? 'bg-white text-ocean-800 shadow-sm' : 'text-slate-600'
                }`}
              >
                {t.filterOysters}
              </button>
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-3">{t.colBatch}</th>
                <th className="py-2.5 px-3">{t.catchDateTimeHeader}</th>
                <th className="py-2.5 px-3">{t.colCommodity}</th>
                <th className="py-2.5 px-3">{t.colWeight}</th>
                <th className="py-2.5 px-3">{t.colBoat}</th>
                <th className="py-2.5 px-3">{t.colDock}</th>
                <th className="py-2.5 px-3">{t.colGrade}</th>
                <th className="py-2.5 px-3">{t.colSlurry}</th>
                <th className="py-2.5 px-3">{t.colBoxes}</th>
                <th className="py-2.5 px-3">{t.colStatus}</th>
                <th className="py-2.5 px-3 text-right">{t.colActions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredBatches.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-8 text-center text-slate-400">
                    No catch records found matching your filters.
                  </td>
                </tr>
              ) : (
                filteredBatches.slice(0, 15).map((batch) => (
                  <tr key={batch.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-2.5 px-3 font-mono font-bold text-ocean-700 whitespace-nowrap">
                      {batch.batchCode}
                      {batch.isOffline && (
                        <span className="ml-1.5 text-[10px] px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 font-sans font-bold">
                          offline
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap text-slate-700">
                      <div>{t.harvestDateLabel}: {batch.harvestDate}</div>
                      <div className="text-[10px] text-slate-400">
                        {t.loggedAtLabel}:{' '}
                        {new Date(batch.loggedAt).toLocaleString('en-PH', {
                          timeZone: 'Asia/Manila',
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span className="font-semibold text-slate-800">
                        {batch.species === 'BLUE_SWIMMING_CRAB' ? '🦀 Kasag' : '🦪 Talaba'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span className="font-bold text-slate-900">{batch.weightKg.toFixed(1)} kg</span>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap text-slate-700 font-medium">
                      {batch.boatId}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap text-slate-600">
                      <div>{batch.dockMunicipality}</div>
                      <div className="text-[10px] text-slate-400 truncate max-w-[120px]">{batch.cooperative?.name}</div>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          batch.grade === 'GRADE_A'
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                            : 'bg-amber-100 text-amber-800 border border-amber-200'
                        }`}
                      >
                        {batch.grade === 'GRADE_A' ? t.gradeALabel : t.gradeBLabel}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap font-semibold text-sky-800">
                      {batch.iceSlurryKg} kg
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap font-semibold text-amber-800">
                      {batch.coldBoxes} units
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                          batch.status === 'RECEIVED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : batch.status === 'IN_TRANSIT'
                            ? 'bg-indigo-100 text-indigo-800'
                            : batch.status === 'PRE_CHILLED'
                            ? 'bg-sky-100 text-sky-800'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {batch.status === 'RECEIVED'
                          ? t.statusReceived
                          : batch.status === 'IN_TRANSIT'
                          ? t.statusInTransit
                          : batch.status === 'PRE_CHILLED'
                          ? t.statusPreChilled
                          : t.statusLanded}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap text-right">
                      <button
                        onClick={() => {
                          setSelectedBatchForQr(batch);
                          setIsQrModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 font-bold text-xs transition-colors"
                      >
                        <QrCode className="w-3.5 h-3.5" />
                        <span>{t.inspectQrBtn}</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* QR Ticket Modal */}
      <QrTicketModal
        batch={selectedBatchForQr}
        isOpen={isQrModalOpen}
        onClose={() => setIsQrModalOpen(false)}
        lang={lang}
      />
    </div>
  );
};
