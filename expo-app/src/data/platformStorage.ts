import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import {
  ChunkedSecureStorage,
  MemorySecureStorage,
  SecureStorageLike,
} from './secureKv';

let cachedStorage: SecureStorageLike | null = null;

export function getPlatformSecureStorage(): SecureStorageLike {
  if (cachedStorage) return cachedStorage;
  if (Platform.OS === 'web') {
    cachedStorage = new MemorySecureStorage();
    return cachedStorage;
  }
  cachedStorage = new ChunkedSecureStorage({
    getItemAsync: (k) => SecureStore.getItemAsync(k),
    setItemAsync: (k, v) => SecureStore.setItemAsync(k, v),
    deleteItemAsync: (k) => SecureStore.deleteItemAsync(k),
  });
  return cachedStorage;
}

export async function verifySecureStorageAccess(
  storage: SecureStorageLike,
): Promise<boolean> {
  try {
    await storage.getItem('waktutugas.healthcheck');
    return true;
  } catch {
    return false;
  }
}
