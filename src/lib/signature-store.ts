import { createId } from './id';

/** PRD F11: up to five signatures are kept on this device, never anywhere else. */
export const MAX_SAVED_SIGNATURES = 5;

export interface SavedSignature {
  id: string;
  png: Blob;
  createdAt: number;
}

// The name predates Papero; changing it would lose the signatures people already saved.
const DATABASE = 'pdf-scan-like';
const STORE = 'signatures';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withStore<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const database = await openDatabase();
  try {
    return await new Promise<T>((resolve, reject) => {
      const request = run(database.transaction(STORE, mode).objectStore(STORE));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    database.close();
  }
}

/** Newest first. */
export async function listSignatures(): Promise<SavedSignature[]> {
  const all = await withStore<SavedSignature[]>('readonly', (store) => store.getAll());
  return all.sort((a, b) => b.createdAt - a.createdAt);
}

/** Saves a signature, or returns 'full' when five are already kept. */
export async function saveSignature(png: Blob): Promise<SavedSignature | 'full'> {
  if ((await listSignatures()).length >= MAX_SAVED_SIGNATURES) return 'full';
  const signature = { id: createId(), png, createdAt: Date.now() };
  await withStore('readwrite', (store) => store.put(signature));
  return signature;
}

export async function deleteSignature(id: string): Promise<void> {
  await withStore('readwrite', (store) => store.delete(id));
}
