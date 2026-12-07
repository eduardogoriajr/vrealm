/**
 * @fileoverview IndexedDB persistence layer for VRealm offline mode and seamless
 * background database synchronization. Stores non-secret workspace snapshots
 * and the ordered offline mutation outbox queue.
 */

import type { OfflineMutation, WorkspaceSnapshot } from '../core/types.ts';

const DB_NAME = 'vrealm_offline_db';
const DB_VERSION = 1;
const STORE_SNAPSHOT = 'snapshots';
const STORE_OUTBOX = 'outbox';
const ACTIVE_SNAPSHOT_KEY = 'active_workspace';

let memorySnapshot: WorkspaceSnapshot | null = null;
let memoryOutbox: OfflineMutation[] = [];

function openDatabase(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_SNAPSHOT)) {
          db.createObjectStore(STORE_SNAPSHOT);
        }
        if (!db.objectStoreNames.contains(STORE_OUTBOX)) {
          db.createObjectStore(STORE_OUTBOX, { keyPath: 'clientMutationId' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

/** Saves the latest non-secret workspace snapshot to IndexedDB for offline access. */
export async function saveOfflineSnapshot(snapshot: WorkspaceSnapshot): Promise<void> {
  memorySnapshot = snapshot;
  const db = await openDatabase();
  if (!db) return;

  await new Promise<void>((resolve) => {
    const tx = db.transaction(STORE_SNAPSHOT, 'readwrite');
    tx.objectStore(STORE_SNAPSHOT).put(snapshot, ACTIVE_SNAPSHOT_KEY);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      resolve();
    };
  });
}

/** Loads the cached workspace snapshot from IndexedDB when booting or offline. */
export async function loadOfflineSnapshot(): Promise<WorkspaceSnapshot | null> {
  const db = await openDatabase();
  if (!db) return memorySnapshot;

  return new Promise((resolve) => {
    const tx = db.transaction(STORE_SNAPSHOT, 'readonly');
    const req = tx.objectStore(STORE_SNAPSHOT).get(ACTIVE_SNAPSHOT_KEY);
    req.onsuccess = () => {
      db.close();
      resolve((req.result as WorkspaceSnapshot | undefined) ?? memorySnapshot);
    };
    req.onerror = () => {
      db.close();
      resolve(memorySnapshot);
    };
  });
}

/** Persists the entire offline mutation outbox queue atomically in IndexedDB. */
export async function saveOfflineOutbox(queue: OfflineMutation[]): Promise<void> {
  memoryOutbox = queue;
  const db = await openDatabase();
  if (!db) return;

  await new Promise<void>((resolve) => {
    const tx = db.transaction(STORE_OUTBOX, 'readwrite');
    const store = tx.objectStore(STORE_OUTBOX);
    store.clear();
    for (const mut of queue) {
      store.put(mut);
    }
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      resolve();
    };
  });
}

/** Loads all pending offline mutations ordered by creation timestamp. */
export async function loadOfflineOutbox(): Promise<OfflineMutation[]> {
  const db = await openDatabase();
  if (!db) return memoryOutbox;

  return new Promise((resolve) => {
    const tx = db.transaction(STORE_OUTBOX, 'readonly');
    const req = tx.objectStore(STORE_OUTBOX).getAll();
    req.onsuccess = () => {
      db.close();
      const rows = (req.result as OfflineMutation[] | undefined) ?? memoryOutbox;
      resolve([...rows].sort((a, b) => a.createdAt - b.createdAt));
    };
    req.onerror = () => {
      db.close();
      resolve(memoryOutbox);
    };
  });
}

/** Clears cached workspace state on explicit sign-out. */
export async function clearOfflineStorage(): Promise<void> {
  memorySnapshot = null;
  memoryOutbox = [];
  const db = await openDatabase();
  if (!db) return;

  await new Promise<void>((resolve) => {
    const tx = db.transaction([STORE_SNAPSHOT, STORE_OUTBOX], 'readwrite');
    tx.objectStore(STORE_SNAPSHOT).clear();
    tx.objectStore(STORE_OUTBOX).clear();
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      resolve();
    };
  });
}
