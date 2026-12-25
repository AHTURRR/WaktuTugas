import { Platform } from 'react-native';
import * as SQLite from 'expo-sqlite';
import { LocalCache, MemoryLocalCache, SqliteLocalCache } from './cache';

let cachedInstance: Promise<LocalCache> | null = null;

export function getPlatformLocalCache(): Promise<LocalCache> {
  if (!cachedInstance) {
    cachedInstance = (async () => {
      if (Platform.OS === 'web') {
        return new MemoryLocalCache();
      }
      const db = await SQLite.openDatabaseAsync('waktu_tugas_cache.db');
      return SqliteLocalCache.initializeWithDb(db);
    })().catch((err) => {
      cachedInstance = null;
      throw err;
    });
  }
  return cachedInstance;
}
