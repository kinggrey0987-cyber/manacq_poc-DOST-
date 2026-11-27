import { openDB, DBSchema, IDBPDatabase } from 'idb';
import { CatchBatchItem } from './types';

interface AquaTraceDB extends DBSchema {
  pending_catches: {
    key: string;
    value: CatchBatchItem;
  };
}

const DB_NAME = 'AquaTraceOfflineDB';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<AquaTraceDB>> | null = null;

function getDb(): Promise<IDBPDatabase<AquaTraceDB>> | null {
  if (typeof window === 'undefined') return null;
  if (!dbPromise) {
    dbPromise = openDB<AquaTraceDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('pending_catches')) {
          db.createObjectStore('pending_catches', { keyPath: 'id' });
        }
      },
    });
  }
  return dbPromise;
}

export async function saveOfflineCatch(catchItem: CatchBatchItem): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.put('pending_catches', {
    ...catchItem,
    isOffline: true,
  });
}

export async function getPendingCatches(): Promise<CatchBatchItem[]> {
  const db = await getDb();
  if (!db) return [];
  return await db.getAll('pending_catches');
}

export async function deletePendingCatch(id: string): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.delete('pending_catches', id);
}

export async function clearPendingCatches(): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.clear('pending_catches');
}

export async function getPendingCount(): Promise<number> {
  const db = await getDb();
  if (!db) return 0;
  return await db.count('pending_catches');
}

export async function syncPendingCatches(): Promise<{
  success: boolean;
  syncedCount: number;
  failedCount: number;
  errors?: string[];
}> {
  const pending = await getPendingCatches();
  if (pending.length === 0) {
    return { success: true, syncedCount: 0, failedCount: 0 };
  }

  try {
    const res = await fetch('/api/batches/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ batches: pending }),
    });

    if (!res.ok) {
      throw new Error(`Sync failed with HTTP status ${res.status}`);
    }

    const result = await res.json();
    if (result.success) {
      // Clear offline records
      await clearPendingCatches();
      return {
        success: true,
        syncedCount: pending.length,
        failedCount: 0,
      };
    } else {
      return {
        success: false,
        syncedCount: result.syncedCount || 0,
        failedCount: pending.length - (result.syncedCount || 0),
        errors: result.errors,
      };
    }
  } catch (err: any) {
    console.error('Error syncing offline catches:', err);
    return {
      success: false,
      syncedCount: 0,
      failedCount: pending.length,
      errors: [err.message || 'Network sync failure'],
    };
  }
}
