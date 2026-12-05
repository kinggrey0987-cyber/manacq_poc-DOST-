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

export async function getPendingCatches(ownerUserId?: string): Promise<CatchBatchItem[]> {
  const db = await getDb();
  if (!db) return [];
  const all = await db.getAll('pending_catches');
  if (!ownerUserId) return all;
  return all.filter((item) => item.ownerUserId === ownerUserId);
}

export async function deletePendingCatch(id: string): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.delete('pending_catches', id);
}

export async function clearPendingCatches(ownerUserId?: string): Promise<void> {
  const db = await getDb();
  if (!db) return;
  if (!ownerUserId) {
    await db.clear('pending_catches');
    return;
  }
  const mine = await getPendingCatches(ownerUserId);
  for (const item of mine) {
    await db.delete('pending_catches', item.id);
  }
}

export async function getPendingCount(ownerUserId?: string): Promise<number> {
  const pending = await getPendingCatches(ownerUserId);
  return pending.length;
}

export async function syncPendingCatches(ownerUserId?: string): Promise<{
  success: boolean;
  syncedCount: number;
  failedCount: number;
  errors?: string[];
}> {
  const pending = await getPendingCatches(ownerUserId);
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
    if (result.success || Array.isArray(result.results)) {
      const succeeded = new Set<string>(
        (result.results || pending.map((item) => ({ batchCode: item.batchCode, status: 'synced' })))
          .filter((item: { status: string }) => item.status === 'synced' || item.status === 'already_synced')
          .map((item: { batchCode: string }) => item.batchCode)
      );
      for (const item of pending) {
        if (succeeded.has(item.batchCode)) await deletePendingCatch(item.id);
      }
      return {
        success: result.success === true,
        syncedCount: succeeded.size,
        failedCount: pending.length - succeeded.size,
        errors: result.errors,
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
