import {
  JsonObject,
  PlannerSnapshot,
  plannerSnapshotFromJson,
  plannerSnapshotToJson,
} from '../planner/models';

export interface CachedSnapshot {
  readonly snapshot: PlannerSnapshot;
  readonly fetchedAt: Date;
}

export interface LocalCache {
  readCachedSnapshot(userId: string): Promise<CachedSnapshot | null>;
  writeCachedSnapshot(
    userId: string,
    snapshot: PlannerSnapshot,
    fetchedAt: Date,
  ): Promise<void>;
  clearCache(userId: string): Promise<void>;
  clearAll(): Promise<void>;
}

/**
 * Antarmuka minimal driver SQLite async agar kompatibel dengan expo-sqlite
 * sekaligus mudah diuji secara terisolasi.
 */
export interface SqliteDatabaseLike {
  execAsync(source: string): Promise<void>;
  getFirstAsync<T>(
    source: string,
    ...params: (string | number | null)[]
  ): Promise<T | null>;
  runAsync(
    source: string,
    ...params: (string | number | null)[]
  ): Promise<unknown>;
}

interface SnapshotRow {
  payload: string;
  fetched_at: string;
}

/**
 * Cache baca luring SQLite terisolasi per user_id (PRD Bagian 9.2).
 * Tidak menyimpan token/kredensial; hanya menyimpan snapshot JSON terakhir.
 */
export class SqliteLocalCache implements LocalCache {
  private readonly db: SqliteDatabaseLike;

  constructor(db: SqliteDatabaseLike) {
    this.db = db;
  }

  static async initializeWithDb(
    db: SqliteDatabaseLike,
  ): Promise<SqliteLocalCache> {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS snapshots (
        user_id TEXT PRIMARY KEY,
        payload TEXT NOT NULL,
        fetched_at TEXT NOT NULL
      );
    `);
    return new SqliteLocalCache(db);
  }

  async readCachedSnapshot(userId: string): Promise<CachedSnapshot | null> {
    const row = await this.db.getFirstAsync<SnapshotRow>(
      'SELECT payload, fetched_at FROM snapshots WHERE user_id = ? LIMIT 1',
      userId,
    );
    if (!row) return null;
    try {
      const json = JSON.parse(row.payload) as JsonObject;
      const snapshot = plannerSnapshotFromJson(json);
      const fetchedAt = new Date(row.fetched_at);
      if (Number.isNaN(fetchedAt.getTime())) {
        throw new Error('Invalid fetched_at');
      }
      return { snapshot, fetchedAt };
    } catch {
      await this.clearCache(userId);
      return null;
    }
  }

  async writeCachedSnapshot(
    userId: string,
    snapshot: PlannerSnapshot,
    fetchedAt: Date,
  ): Promise<void> {
    const payload = JSON.stringify(plannerSnapshotToJson(snapshot));
    const fetchedAtStr = fetchedAt.toISOString();
    await this.db.runAsync(
      'INSERT OR REPLACE INTO snapshots (user_id, payload, fetched_at) VALUES (?, ?, ?)',
      userId,
      payload,
      fetchedAtStr,
    );
  }

  async clearCache(userId: string): Promise<void> {
    await this.db.runAsync('DELETE FROM snapshots WHERE user_id = ?', userId);
  }

  async clearAll(): Promise<void> {
    await this.db.runAsync('DELETE FROM snapshots');
  }
}

export class MemoryLocalCache implements LocalCache {
  private readonly store = new Map<string, { payload: string; fetchedAt: string }>();

  async readCachedSnapshot(userId: string): Promise<CachedSnapshot | null> {
    const entry = this.store.get(userId);
    if (!entry) return null;
    try {
      const snapshot = plannerSnapshotFromJson(
        JSON.parse(entry.payload) as JsonObject,
      );
      const fetchedAt = new Date(entry.fetchedAt);
      if (Number.isNaN(fetchedAt.getTime())) throw new Error('Invalid date');
      return { snapshot, fetchedAt };
    } catch {
      this.store.delete(userId);
      return null;
    }
  }

  async writeCachedSnapshot(
    userId: string,
    snapshot: PlannerSnapshot,
    fetchedAt: Date,
  ): Promise<void> {
    this.store.set(userId, {
      payload: JSON.stringify(plannerSnapshotToJson(snapshot)),
      fetchedAt: fetchedAt.toISOString(),
    });
  }

  async clearCache(userId: string): Promise<void> {
    this.store.delete(userId);
  }

  async clearAll(): Promise<void> {
    this.store.clear();
  }
}
