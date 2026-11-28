'use client';

import React, { useState, useEffect } from 'react';
import { Navbar, ActiveRole } from '@/components/Navbar';
import { GaleAlertBanner } from '@/components/GaleAlertBanner';
import { CooperativeModule } from '@/components/CooperativeModule';
import { MsmeModule } from '@/components/MsmeModule';
import { InstitutionalModule } from '@/components/InstitutionalModule';
import { CatchBatchItem } from '@/lib/types';
import { Language } from '@/lib/i18n';
import {
  getPendingCount,
  saveOfflineCatch,
  syncPendingCatches,
  getPendingCatches,
} from '@/lib/offlineDb';

export default function HomePage() {
  const [currentRole, setCurrentRole] = useState<ActiveRole>('coop');
  const [lang, setLang] = useState<Language>('en');
  const [isOfflineMode, setIsOfflineMode] = useState<boolean>(false);
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(0);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [batches, setBatches] = useState<CatchBatchItem[]>([]);
  const [isGaleWarning, setIsGaleWarning] = useState<boolean>(false);
  const [simulationPreset, setSimulationPreset] = useState<string>('NORMAL_AMIHAN');
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [pageLoading, setPageLoading] = useState<boolean>(true);

  // Check browser online status
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const handleOnline = () => setIsOfflineMode(false);
      const handleOffline = () => setIsOfflineMode(true);
      window.addEventListener('online', handleOnline);
      window.addEventListener('offline', handleOffline);
      return () => {
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
      };
    }
  }, []);

  const loadData = async () => {
    try {
      setPageLoading(true);
      const res = await fetch('/api/batches');
      let serverBatches: CatchBatchItem[] = [];
      if (res.ok) {
        const json = await res.json();
        serverBatches = json.data || [];
      }

      const pending = await getPendingCatches();
      setPendingSyncCount(pending.length);

      const offlineMarked = pending.map((p) => ({ ...p, isOffline: true }));
      setBatches([...offlineMarked, ...serverBatches]);

      const simRes = await fetch('/api/settings/simulation');
      if (simRes.ok) {
        const simJson = await simRes.json();
        setIsGaleWarning(Boolean(simJson.isGaleWarning));
        if (simJson.preset) setSimulationPreset(simJson.preset);
      }
    } catch (err) {
      console.error('Failed to load AquaTrace data:', err);
    } finally {
      setPageLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const refreshPendingCount = async () => {
    const count = await getPendingCount();
    setPendingSyncCount(count);
  };

  // Add Batch (Online)
  const handleAddBatchOnline = async (
    data: Partial<CatchBatchItem>
  ): Promise<CatchBatchItem | null> => {
    try {
      const res = await fetch('/api/batches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      if (!res.ok) {
        throw new Error('Failed to record catch to server');
      }

      const json = await res.json();
      const created: CatchBatchItem = json.data;
      setBatches((prev) => [created, ...prev]);
      return created;
    } catch (err: any) {
      console.error('Error logging catch online, saving offline:', err);
      return await handleAddBatchOffline(data);
    }
  };

  // Add Batch (Offline IndexedDB)
  const handleAddBatchOffline = async (
    data: Partial<CatchBatchItem>
  ): Promise<CatchBatchItem | null> => {
    const prefixMap: Record<string, string> = {
      'E.B. Magalona': 'MAG',
      'Silay City': 'SLY',
      'Victorias City': 'VIC',
      'Cadiz City': 'CDZ',
    };
    const codePrefix = prefixMap[data.dockMunicipality || ''] || 'NEG';
    const dateStr = data.harvestDate || new Date().toISOString().split('T')[0];
    const randomSeq = Math.floor(100 + Math.random() * 900);
    const batchCode = `AQ-${dateStr.replace(/-/g, '').slice(2)}-${codePrefix}-${randomSeq}`;

    const isCrab = data.species === 'BLUE_SWIMMING_CRAB';
    const weight = data.weightKg || 40.0;
    const iceSlurryKg = parseFloat((weight * (isCrab ? 1.5 : 1.0)).toFixed(1));
    const coldBoxes = Math.ceil(weight / 25);

    const offlineItem: CatchBatchItem = {
      id: `offline-${Date.now()}-${randomSeq}`,
      batchCode,
      species: data.species || 'BLUE_SWIMMING_CRAB',
      weightKg: weight,
      grade: data.grade || 'GRADE_A',
      boatId: data.boatId || 'F/B Municipal Co-op',
      cooperativeId: 'coop-offline-temp',
      msmeId: 'msme-offline-temp',
      dockMunicipality: (data.dockMunicipality as any) || 'E.B. Magalona',
      status: 'LANDED',
      iceSlurryKg,
      coldBoxes,
      loggedAt: new Date().toISOString(),
      syncedFromOffline: true,
      temperatureC: 2.4,
      notes: data.notes || '',
      harvestDate: dateStr,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      isOffline: true,
      traceLogs: [
        {
          id: `log-offline-${Date.now()}`,
          catchBatchId: `offline-${Date.now()}-${randomSeq}`,
          stage: 'LANDED',
          actor: `${data.dockMunicipality} Landing Officer`,
          location: `${data.dockMunicipality} Dock`,
          temperatureC: 2.4,
          iceCondition: 'Sub-4°C Seawater Slurry',
          remarks: 'Stored in offline queue (IndexedDB).',
          timestamp: new Date().toISOString(),
        },
      ],
    };

    await saveOfflineCatch(offlineItem);
    await refreshPendingCount();
    setBatches((prev) => [offlineItem, ...prev]);
    return offlineItem;
  };

  // Sync Pending Catches (and auto-flush when Online mode is restored)
  const handleSyncPending = async () => {
    setIsSyncing(true);
    try {
      const result = await syncPendingCatches();
      if (result.success && result.syncedCount > 0) {
        setSyncNotice(
          lang === 'en'
            ? `Auto-synced ${result.syncedCount} offline catch batch(es) into SQLite database.`
            : `Awtomatiko nga na-sync ang ${result.syncedCount} ka offline nga dakop sa SQLite database.`
        );
        await loadData();
      }
    } catch (err) {
      console.error('Failed to sync offline catches:', err);
    } finally {
      setIsSyncing(false);
    }
  };

  useEffect(() => {
    if (!isOfflineMode && pendingSyncCount > 0 && !isSyncing && !pageLoading) {
      handleSyncPending();
    }
  }, [isOfflineMode, pendingSyncCount]);

  const handleSimulationUpdated = (preset: string, isGale: boolean) => {
    setSimulationPreset(preset);
    setIsGaleWarning(isGale);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-800">
      <Navbar
        currentRole={currentRole}
        onSelectRole={setCurrentRole}
        lang={lang}
        onToggleLang={() => setLang((prev) => (prev === 'en' ? 'hil' : 'en'))}
        isOfflineMode={isOfflineMode}
        onToggleOfflineMode={() => setIsOfflineMode((prev) => !prev)}
        pendingSyncCount={pendingSyncCount}
        onSync={handleSyncPending}
        isSyncing={isSyncing}
      />

      <GaleAlertBanner
        isGaleWarning={isGaleWarning}
        simulationPreset={simulationPreset}
        lang={lang}
      />

      {syncNotice && (
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-4 no-print">
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between shadow-sm">
            <span>✅ {syncNotice}</span>
            <button
              onClick={() => setSyncNotice(null)}
              className="text-emerald-700 hover:text-emerald-950 font-bold px-2"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {pageLoading ? (
          <div className="flex flex-col items-center justify-center py-20 text-slate-400">
            <div className="w-8 h-8 border-3 border-ocean-600 border-t-transparent rounded-full animate-spin mb-3"></div>
            <p className="text-xs font-semibold">Initializing AquaTrace DOST Architecture...</p>
          </div>
        ) : (
          <>
            {currentRole === 'coop' && (
              <CooperativeModule
                batches={batches}
                onAddBatchOnline={handleAddBatchOnline}
                onAddBatchOffline={handleAddBatchOffline}
                isOfflineMode={isOfflineMode}
                lang={lang}
                pendingSyncCount={pendingSyncCount}
              />
            )}

            {currentRole === 'msme' && (
              <MsmeModule
                batches={batches}
                lang={lang}
                onRefreshBatches={loadData}
                isGaleWarning={isGaleWarning}
                simulationPreset={simulationPreset}
                onSimulationUpdated={handleSimulationUpdated}
              />
            )}

            {currentRole === 'institutional' && (
              <InstitutionalModule batches={batches} lang={lang} />
            )}
          </>
        )}
      </main>

      <footer className="bg-slate-900 text-slate-400 border-t border-slate-800 text-xs py-8 mt-12 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="space-y-1 text-center md:text-left">
              <p className="font-extrabold text-white text-sm flex items-center justify-center md:justify-start gap-2">
                <span>AquaTrace</span>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-sky-950 text-sky-400 border border-sky-800">
                  DOST Form No. 2B Implementation
                </span>
              </p>
              <p className="text-slate-400 text-xs">
                A Web-Based Harvest Forecasting and Cold Chain Traceability System for High-Value Marine Products in Negros Occidental
              </p>
              <p className="text-slate-500 text-[11px]">
                Target Corridor: E.B. Magalona (Blue Crab Capital) • Silay City • Victorias City • Cadiz City
              </p>
            </div>

            <div className="flex flex-col items-center md:items-end gap-1 text-slate-400 text-xs">
              <span className="font-bold text-slate-200">
                Proponent: Rieny P. Hulleza
              </span>
              <span className="text-slate-400">
                BSIS-4A • Carlos Hilado Memorial State University (Talisay Campus)
              </span>
              <span className="text-slate-500 text-[11px]">
                Aligned Programs: DOST-PCAARRD (Aquaculture) & DOST-PCIEERD (AI/ICT for MSMEs)
              </span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
