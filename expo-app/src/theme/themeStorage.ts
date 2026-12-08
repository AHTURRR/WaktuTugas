import type { SecureStorageLike } from '../data/secureKv';
import type { ThemePreference } from './tokens';

export const THEME_PREFERENCE_STORAGE_KEY = 'waktutugas.appearance';

export function parseThemePreference(raw: string | null): ThemePreference {
  if (raw === 'light' || raw === 'dark' || raw === 'system') {
    return raw;
  }
  return 'system';
}

export class ThemePreferenceStorage {
  private readonly storage: SecureStorageLike;
  private writeChain: Promise<void> = Promise.resolve();

  constructor(storage: SecureStorageLike) {
    this.storage = storage;
  }

  async read(): Promise<ThemePreference> {
    try {
      const raw = await this.storage.getItem(THEME_PREFERENCE_STORAGE_KEY);
      return parseThemePreference(raw);
    } catch {
      return 'system';
    }
  }

  write(mode: ThemePreference): Promise<void> {
    this.writeChain = this.writeChain
      .then(async () => {
        await this.storage.setItem(THEME_PREFERENCE_STORAGE_KEY, mode);
      })
      .catch(() => {
        // Kegagalan penyimpanan tema tidak boleh menghentikan UI.
      });
    return this.writeChain;
  }
}
