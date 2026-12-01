import { MemorySecureStorage, SecureStorageLike } from './secureKv';

class WebLocalStorage implements SecureStorageLike {
  private readonly fallback = new MemorySecureStorage();

  async getItem(key: string): Promise<string | null> {
    if (typeof window === 'undefined' || !window.localStorage) {
      return this.fallback.getItem(key);
    }
    try {
      return window.localStorage.getItem(key);
    } catch {
      return this.fallback.getItem(key);
    }
  }

  async setItem(key: string, value: string): Promise<void> {
    if (typeof window === 'undefined' || !window.localStorage) {
      await this.fallback.setItem(key, value);
      return;
    }
    try {
      window.localStorage.setItem(key, value);
    } catch {
      await this.fallback.setItem(key, value);
    }
  }

  async removeItem(key: string): Promise<void> {
    if (typeof window === 'undefined' || !window.localStorage) {
      await this.fallback.removeItem(key);
      return;
    }
    try {
      window.localStorage.removeItem(key);
    } catch {
      await this.fallback.removeItem(key);
    }
  }
}

let cachedStorage: SecureStorageLike | null = null;

export function getPlatformSecureStorage(): SecureStorageLike {
  if (!cachedStorage) {
    cachedStorage = new WebLocalStorage();
  }
  return cachedStorage!;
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
