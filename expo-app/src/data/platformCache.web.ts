import { LocalCache, MemoryLocalCache } from './cache';

let cachedInstance: Promise<LocalCache> | null = null;

/**
 * Implementasi cache khusus web tanpa mengimpor `expo-sqlite` agar Metro Web
 * tidak memuat `expo-sqlite/web/worker.bundle` (mencegah HTTP 500 pada web).
 */
export function getPlatformLocalCache(): Promise<LocalCache> {
  if (!cachedInstance) {
    cachedInstance = Promise.resolve(new MemoryLocalCache());
  }
  return cachedInstance;
}
