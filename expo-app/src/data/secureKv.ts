/**
 * Abstraksi penyimpanan terenkripsi key-value dengan dukungan chunking
 * agar nilai > 2048 byte (seperti sesi JWT Supabase di Android SecureStore)
 * tetap tersimpan 100% terenkripsi tanpa fallback ke penyimpanan plaintext.
 */

export interface SecureKeyValueDriver {
  getItemAsync(key: string): Promise<string | null>;
  setItemAsync(key: string, value: string): Promise<void>;
  deleteItemAsync(key: string): Promise<void>;
}

export interface SecureStorageLike {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

const CHUNK_SIZE = 1800;

/**
 * expo-secure-store hanya menerima karakter [A-Za-z0-9._-] pada key.
 */
export function sanitizeSecureKey(rawKey: string): string {
  return rawKey.replace(/[^A-Za-z0-9._-]/g, '_');
}

export class ChunkedSecureStorage implements SecureStorageLike {
  private readonly driver: SecureKeyValueDriver;
  private readonly chunkSize: number;

  constructor(driver: SecureKeyValueDriver, chunkSize = CHUNK_SIZE) {
    this.driver = driver;
    this.chunkSize = chunkSize;
  }

  async getItem(key: string): Promise<string | null> {
    const safe = sanitizeSecureKey(key);
    const countRaw = await this.driver.getItemAsync(`${safe}.__chunks`);
    if (countRaw === null) {
      return this.driver.getItemAsync(safe);
    }
    const count = Number(countRaw);
    if (!Number.isInteger(count) || count <= 0) {
      return null;
    }
    const parts: string[] = [];
    for (let i = 0; i < count; i++) {
      const part = await this.driver.getItemAsync(`${safe}.__${i}`);
      if (part === null) return null;
      parts.push(part);
    }
    return parts.join('');
  }

  async setItem(key: string, value: string): Promise<void> {
    const safe = sanitizeSecureKey(key);
    await this.removeItem(key);
    if (value.length <= this.chunkSize) {
      await this.driver.setItemAsync(safe, value);
      return;
    }
    const total = Math.ceil(value.length / this.chunkSize);
    for (let i = 0; i < total; i++) {
      const slice = value.slice(i * this.chunkSize, (i + 1) * this.chunkSize);
      await this.driver.setItemAsync(`${safe}.__${i}`, slice);
    }
    await this.driver.setItemAsync(`${safe}.__chunks`, String(total));
  }

  async removeItem(key: string): Promise<void> {
    const safe = sanitizeSecureKey(key);
    const countRaw = await this.driver.getItemAsync(`${safe}.__chunks`);
    if (countRaw !== null) {
      const count = Number(countRaw);
      if (Number.isInteger(count) && count > 0) {
        for (let i = 0; i < count; i++) {
          await this.driver.deleteItemAsync(`${safe}.__${i}`);
        }
      }
      await this.driver.deleteItemAsync(`${safe}.__chunks`);
    }
    await this.driver.deleteItemAsync(safe);
  }
}

export class MemoryKeyValueDriver implements SecureKeyValueDriver {
  private readonly store = new Map<string, string>();

  async getItemAsync(key: string): Promise<string | null> {
    return this.store.get(key) ?? null;
  }

  async setItemAsync(key: string, value: string): Promise<void> {
    this.store.set(key, value);
  }

  async deleteItemAsync(key: string): Promise<void> {
    this.store.delete(key);
  }
}

export class MemorySecureStorage extends ChunkedSecureStorage {
  constructor() {
    super(new MemoryKeyValueDriver());
  }
}
