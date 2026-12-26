import { useEffect, useState } from 'react';
import { getAuthToken, uploadMediaToBackend } from './apiClient';

const DB_NAME = 'coffee_oclock_media_db';
const DB_VERSION = 1;
const STORE_NAME = 'blobs';
export const IDB_PREFIX = 'idb://';
const SYNC_CHANNEL_NAME = 'coffee_oclock_cms_sync';

export interface StoredMediaRecord {
  id: string;
  blob: Blob;
  mimeType: string;
  fileName: string;
  originalBytes: number;
  optimizedBytes: number;
  createdAt: string;
}

const objectUrlCache = new Map<string, string>();
let dbPromise: Promise<IDBDatabase> | null = null;

export function isIdbUrl(url?: string | null): boolean {
  return typeof url === 'string' && url.startsWith(IDB_PREFIX);
}

function openMediaDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      dbPromise = null;
      reject(request.error || new Error('Failed to open media database'));
    };
  });
  return dbPromise;
}

function notifyMediaUpdated(id: string) {
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(SYNC_CHANNEL_NAME);
      ch.postMessage({ type: 'media-updated', id });
      ch.close();
    }
  } catch {
    // Ignore broadcast errors in restricted contexts
  }
}

function blobToDataUrl(blob: Blob): Promise<string | null> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(blob);
  });
}

export const MAX_MEDIA_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB hard cap

export async function saveBlobToMediaStore(
  blob: Blob,
  meta: {
    fileName?: string;
    originalBytes?: number;
  } = {}
): Promise<{
  url: string;
  id: string;
  sizeBytes: number;
  storage?: 'cloud' | 'local';
  uploadError?: string;
}> {
  if (blob.size > MAX_MEDIA_UPLOAD_BYTES) {
    throw new Error('File exceeds the 25 MB maximum upload limit.');
  }

  let uploadError: string | undefined;

  // Prefer uploading directly to Cloudflare (/api/media -> R2 or KV binary fallback) when signed in as Admin
  if (getAuthToken()) {
    const uploaded = await uploadMediaToBackend(blob, meta.fileName || 'upload');
    if (uploaded.ok && uploaded.url) {
      return {
        url: uploaded.url,
        id: uploaded.key || uploaded.url,
        sizeBytes: uploaded.sizeBytes ?? blob.size,
        storage: 'cloud',
      };
    }
    uploadError = uploaded.error || 'Cloud media upload failed.';

    // Compact optimized images (<= 350 KB) can also be embedded cleanly as Data URLs if /api/media failed
    if (blob.type.startsWith('image/') && blob.size <= 350 * 1024) {
      const dataUrl = await blobToDataUrl(blob);
      if (dataUrl) {
        return {
          url: dataUrl,
          id: `inline_${Date.now().toString(36)}`,
          sizeBytes: blob.size,
          storage: 'cloud',
        };
      }
    }
  } else {
    uploadError = 'Admin sign-in required to upload to cloud storage.';
  }

  const id = `m_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const url = `${IDB_PREFIX}${id}`;
  const record: StoredMediaRecord = {
    id,
    blob,
    mimeType: blob.type || 'application/octet-stream',
    fileName: meta.fileName || id,
    originalBytes: meta.originalBytes ?? blob.size,
    optimizedBytes: blob.size,
    createdAt: new Date().toISOString(),
  };

  // Pre-warm the in-memory object URL cache immediately so current tab renders with zero flicker
  const objectUrl = URL.createObjectURL(blob);
  objectUrlCache.set(id, objectUrl);

  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Failed to save media blob'));
    });
    notifyMediaUpdated(id);
    return { url, id, sizeBytes: blob.size, storage: 'local', uploadError };
  } catch {
    // Fallback to direct session object URL if IndexedDB is blocked (e.g., private browsing)
    return { url: objectUrl, id, sizeBytes: blob.size, storage: 'local', uploadError };
  }
}

export async function resolveMediaUrl(url?: string | null): Promise<string> {
  if (!url) return '';
  if (!isIdbUrl(url)) return url;

  const id = url.slice(IDB_PREFIX.length);
  const cached = objectUrlCache.get(id);
  if (cached) return cached;

  try {
    const db = await openMediaDb();
    const record = await new Promise<StoredMediaRecord | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => resolve(req.result as StoredMediaRecord | undefined);
      req.onerror = () => reject(req.error);
    });
    if (!record?.blob) return '';
    const objectUrl = URL.createObjectURL(record.blob);
    objectUrlCache.set(id, objectUrl);
    return objectUrl;
  } catch {
    return '';
  }
}

export async function readBlobFromIdbUrl(
  url?: string | null
): Promise<{ blob: Blob; fileName: string } | null> {
  if (!url || !isIdbUrl(url)) return null;
  const id = url.slice(IDB_PREFIX.length);
  try {
    const db = await openMediaDb();
    const record = await new Promise<StoredMediaRecord | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => resolve(req.result as StoredMediaRecord | undefined);
      req.onerror = () => reject(req.error);
    });
    if (!record?.blob) return null;
    return { blob: record.blob, fileName: record.fileName || id };
  } catch {
    return null;
  }
}

export function getCachedResolvedMediaUrl(url?: string | null): string {
  if (!url) return '';
  if (!isIdbUrl(url)) return url;
  return objectUrlCache.get(url.slice(IDB_PREFIX.length)) || '';
}

/**
 * React hook that transparently resolves `idb://...` persistent binary media URLs
 * into live browser Object URLs while passing regular http(s), /, data:, and blob: URLs straight through.
 */
export function useResolvedMediaUrl(url?: string | null): string {
  const [resolved, setResolved] = useState<string>(() => getCachedResolvedMediaUrl(url));

  useEffect(() => {
    if (!url) {
      setResolved('');
      return;
    }
    if (!isIdbUrl(url)) {
      setResolved(url);
      return;
    }

    const immediate = getCachedResolvedMediaUrl(url);
    if (immediate) {
      setResolved(immediate);
      return;
    }

    let cancelled = false;
    resolveMediaUrl(url).then((result) => {
      if (!cancelled) {
        setResolved(result);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [url]);

  return resolved;
}

export async function getMediaStoreStats(): Promise<{
  count: number;
  totalBytes: number;
  totalOriginalBytes: number;
}> {
  try {
    const db = await openMediaDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const items = (req.result || []) as StoredMediaRecord[];
        let totalBytes = 0;
        let totalOriginalBytes = 0;
        for (const item of items) {
          totalBytes += item.optimizedBytes || item.blob?.size || 0;
          totalOriginalBytes += item.originalBytes || item.blob?.size || 0;
        }
        resolve({ count: items.length, totalBytes, totalOriginalBytes });
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return { count: 0, totalBytes: 0, totalOriginalBytes: 0 };
  }
}

export async function clearMediaStore(): Promise<void> {
  for (const objUrl of objectUrlCache.values()) {
    try {
      URL.revokeObjectURL(objUrl);
    } catch {
      // ignore
    }
  }
  objectUrlCache.clear();
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}
