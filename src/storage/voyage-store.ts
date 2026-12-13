/**
 * Voyage storage in IndexedDB (DAT-02). No data goes to a server.
 * One record holds the current voyage.
 */
import { migrate, type Voyage } from '../core/plot';

const DB_NAME = 'universal-plotting-app';
const STORE = 'voyages';
const CURRENT = 'current';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

let dbPromise: Promise<IDBDatabase> | null = null;
const db = () => (dbPromise ??= open());

export async function loadVoyage(): Promise<Voyage | null> {
  const d = await db();
  const raw = await new Promise<unknown>((resolve, reject) => {
    const req = d.transaction(STORE, 'readonly').objectStore(STORE).get(CURRENT);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return raw ? migrate(raw) : null;
}

export async function saveVoyage(v: Voyage): Promise<void> {
  const d = await db();
  await new Promise<void>((resolve, reject) => {
    const tx = d.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(v, CURRENT);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}
