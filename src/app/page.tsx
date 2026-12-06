'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Navbar } from '@/components/Navbar';
import { LoginView } from '@/components/LoginView';
import { GaleAlertBanner } from '@/components/GaleAlertBanner';
import { CooperativeModule } from '@/components/CooperativeModule';
import { MsmeModule } from '@/components/MsmeModule';
import { InstitutionalModule } from '@/components/InstitutionalModule';
import { CatchBatchItem, SessionUser } from '@/lib/types';
import { Language } from '@/lib/i18n';
import {
  getPendingCount,
  saveOfflineCatch,
  syncPendingCatches,
  getPendingCatches,
} from '@/lib/offlineDb';
import { getCommodity } from '@/lib/commodities';

export default function HomePage() {
  const [currentUser, setCurrentUser] = useState<SessionUser | null>(null);
  const [authChecked, setAuthChecked] = useState<boolean>(false);

  const [lang, setLang] = useState<Language>('en');
  const [isOfflineMode, setIsOfflineMode] = useState<boolean>(false);
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(0);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [batches, setBatches] = useState<CatchBatchItem[]>([]);
  const [isGaleWarning, setIsGaleWarning] = useState<boolean>(false);
  const [simulationPreset, setSimulationPreset] = useState<string>('NORMAL_AMIHAN');
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [pageLoading, setPageLoading] = useState<boolean>(false);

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

  // Verify active HTTP-only cookie session on initial load
  useEffect(() => {
    fetch('/api/auth/me')
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json?.success && json.user) {
          setCurrentUser(json.user);
        }
      })
      .catch(() => undefined)
      .finally(() => setAuthChecked(true));
  }, []);

  const loadData = useCallback(async (user: SessionUser | null) => {
    if (!user) return;
    try {
      setPageLoading(true);
      const batchQuery = user.role === 'MSME_OPERATOR' ? '?limit=500' : '';
      const res = await fetch(`/api/batches${batchQuery}`);
      let serverBatches: CatchBatchItem[] = [];
      if (res.ok) {
        const json = await res.json();
        serverBatches = json.data || [];
      }

      const pending = user.role === 'COOPERATIVE_OFFICER' ? await getPendingCatches(user.id) : [];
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
  }, []);

  useEffect(() => {
    if (currentUser) {
      loadData(currentUser);
    }
  }, [currentUser, loadData]);

  const refreshPendingCount = async () => {
    if (!currentUser) return;
    const count = await getPendingCount(currentUser.id);
    setPendingSyncCount(count);
  };

  // Add Batch (Online — COOPERATIVE_OFFICER only)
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
        if (res.status === 401 || res.status === 403) {
          throw new Error('Unauthorized role action');
        }
        const errorJson = await res.json().catch(() => null);
        throw new Error(errorJson?.error || 'Failed to record catch to server');
      }

      const json = await res.json();
      const created: CatchBatchItem = json.data;
      setBatches((prev) => [created, ...prev]);
      return created;
    } catch (err: any) {
      if (err instanceof Error && err.message !== 'Failed to fetch' && !/network|fetch/i.test(err.message)) {
        throw err;
      }
      console.error('Error logging catch online, saving offline:', err);
      return await handleAddBatchOffline(data);
    }
  };

  // Add Batch (Offline IndexedDB scoped by ownerUserId)
  const handleAddBatchOffline = async (
    data: Partial<CatchBatchItem>
  ): Promise<CatchBatchItem | null> => {
    if (!currentUser || currentUser.role !== 'COOPERATIVE_OFFICER') return null;

    const prefixMap: Record<string, string> = {
      'E.B. Magalona': 'MAG',
      'Silay City': 'SLY',
      'Victorias City': 'VIC',
      'Cadiz City': 'CDZ',
    };
    const muni = currentUser.municipality || 'E.B. Magalona';
    const codePrefix = prefixMap[muni] || 'NEG';
    const dateStr = data.harvestDate || new Date().toISOString().split('T')[0];
    const randomSeq = Math.floor(100 + Math.random() * 900);
    const batchCode = `AQ-${dateStr.replace(/-/g, '').slice(2)}-${codePrefix}-${randomSeq}`;

    const species = data.species || 'BLUE_SWIMMING_CRAB';
    const commodity = getCommodity(species);
    const weight = data.weightKg || 40.0;
    const iceSlurryKg = parseFloat((weight * commodity.iceMultiplier).toFixed(1));
    const coldBoxes = Math.ceil(weight / 25);

    const offlineItem: CatchBatchItem = {
      id: `offline-${Date.now()}-${randomSeq}`,
      batchCode,
      species,
      weightKg: weight,
      grade: data.grade || 'GRADE_A',
      boatId: data.boatId || 'F/B Municipal Co-op',
      cooperativeId: currentUser.cooperativeId || 'coop-offline-temp',
      cooperative: currentUser.cooperative || undefined,
      msmeId: 'msme-offline-temp',
      dockMunicipality: muni,
      status: 'LANDED',
      iceSlurryKg,
      coldBoxes,
      loggedAt: new Date().toISOString(),
      syncedFromOffline: true,
      ownerUserId: currentUser.id,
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
          actor: `${currentUser.fullName} (${muni})`,
          location: currentUser.cooperative?.landingDock || `${muni} Dock`,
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

  // Sync Pending Catches for active user
  const handleSyncPending = useCallback(async () => {
    if (!currentUser || currentUser.role !== 'COOPERATIVE_OFFICER') return;
    setIsSyncing(true);
    try {
      const result = await syncPendingCatches(currentUser.id);
      if (result.success && result.syncedCount > 0) {
        setSyncNotice(
          lang === 'en'
            ? `Auto-synced ${result.syncedCount} offline catch batch(es) into SQLite database.`
            : `Awtomatiko nga na-sync ang ${result.syncedCount} ka offline nga dakop sa SQLite database.`
        );
        await loadData(currentUser);
      }
    } catch (err) {
      console.error('Failed to sync offline catches:', err);
    } finally {
      setIsSyncing(false);
    }
  }, [currentUser, lang, loadData]);

  useEffect(() => {
    if (
      currentUser?.role === 'COOPERATIVE_OFFICER' &&
      !isOfflineMode &&
      pendingSyncCount > 0 &&
      !isSyncing &&
      !pageLoading
    ) {
      handleSyncPending();
    }
  }, [currentUser, isOfflineMode, pendingSyncCount, isSyncing, pageLoading, handleSyncPending]);

  const handleSimulationUpdated = (preset: string, isGale: boolean) => {
    setSimulationPreset(preset);
    setIsGaleWarning(isGale);
  };

  const handleSwitchAccount = async (username: string, password: string) => {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    if (res.ok) {
      const json = await res.json();
      setSyncNotice(null);
      setIsOfflineMode(false);
      setCurrentUser(json.user);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    setCurrentUser(null);
    setBatches([]);
    setPendingSyncCount(0);
    setSyncNotice(null);
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-900 text-slate-300">
        <div className="w-8 h-8 border-2 border-sky-400 border-t-transparent rounded-full animate-spin mb-3"></div>
        <p className="text-xs font-semibold">Checking AquaTrace RBAC Session...</p>
      </div>
    );
  }

  if (!currentUser) {
    return <LoginView onLoginSuccess={(user) => setCurrentUser(user)} />;
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-800">
      <Navbar
        currentUser={currentUser}
        onSwitchAccount={handleSwitchAccount}
        onLogout={handleLogout}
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
            <div className="w-8 h-8 border-2 border-ocean-600 border-t-transparent rounded-full animate-spin mb-3"></div>
            <p className="text-xs font-semibold">Loading Authorized {currentUser.role} Workspace...</p>
          </div>
        ) : (
          <>
            {currentUser.role === 'COOPERATIVE_OFFICER' && (
              <CooperativeModule
                currentUser={currentUser}
                batches={batches}
                onAddBatchOnline={handleAddBatchOnline}
                onAddBatchOffline={handleAddBatchOffline}
                isOfflineMode={isOfflineMode}
                isGaleWarning={isGaleWarning}
                lang={lang}
                pendingSyncCount={pendingSyncCount}
              />
            )}

            {currentUser.role === 'MSME_OPERATOR' && (
              <MsmeModule
                currentUser={currentUser}
                batches={batches}
                lang={lang}
                onRefreshBatches={() => loadData(currentUser)}
                isGaleWarning={isGaleWarning}
                simulationPreset={simulationPreset}
              />
            )}

            {currentUser.role === 'BFAR_ANALYST' && (
              <InstitutionalModule
                batches={batches}
                lang={lang}
                isGaleWarning={isGaleWarning}
                simulationPreset={simulationPreset}
                onSimulationUpdated={handleSimulationUpdated}
              />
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
                  DOST Form No. 2B • RBAC Enabled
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
                Aligned Programs: DOST-PCAARRD (Aquaculture) &amp; DOST-PCIEERD (AI/ICT for MSMEs)
              </span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
