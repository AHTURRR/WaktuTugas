import { describe, expect, it } from 'vitest';
import {
  PlannerApi,
  PlannerApiException,
  RpcResponseLike,
  SupabaseRpcClient,
} from '../../src/data/plannerApi';
import {
  ChunkedSecureStorage,
  MemoryKeyValueDriver,
} from '../../src/data/secureKv';
import {
  SqliteDatabaseLike,
  SqliteLocalCache,
} from '../../src/data/cache';
import { DEMO_NOW, demoSnapshot } from '../../src/planner/fixtures';
import { buildPreview } from '../../src/planner/schedule';
import { plannerSnapshotToJson } from '../../src/planner/models';

class FakeSqliteDb implements SqliteDatabaseLike {
  rows = new Map<string, { payload: string; fetched_at: string }>();

  async execAsync(_source: string): Promise<void> {}

  async getFirstAsync<T>(
    _source: string,
    ...params: (string | number | null)[]
  ): Promise<T | null> {
    const userId = String(params[0]);
    const row = this.rows.get(userId);
    return (row as unknown as T) ?? null;
  }

  async runAsync(
    source: string,
    ...params: (string | number | null)[]
  ): Promise<unknown> {
    if (source.startsWith('INSERT')) {
      this.rows.set(String(params[0]), {
        payload: String(params[1]),
        fetched_at: String(params[2]),
      });
    } else if (source.includes('WHERE user_id = ?')) {
      this.rows.delete(String(params[0]));
    } else if (source.startsWith('DELETE')) {
      this.rows.clear();
    }
    return {};
  }
}

describe('ChunkedSecureStorage', () => {
  it('stores short values directly and large JWT payloads across encrypted chunks', async () => {
    const driver = new MemoryKeyValueDriver();
    const storage = new ChunkedSecureStorage(driver, 100);

    await storage.setItem('sb-auth:token', 'short-value');
    expect(await storage.getItem('sb-auth:token')).toBe('short-value');

    const bigSession = JSON.stringify({
      access_token: 'x'.repeat(2500),
      refresh_token: 'y'.repeat(400),
    });
    await storage.setItem('sb-auth:token', bigSession);
    expect(await storage.getItem('sb-auth:token')).toBe(bigSession);

    await storage.removeItem('sb-auth:token');
    expect(await storage.getItem('sb-auth:token')).toBeNull();
  });
});

describe('SqliteLocalCache', () => {
  it('isolates cached snapshots per user_id and clears corrupted payloads', async () => {
    const db = new FakeSqliteDb();
    const cache = await SqliteLocalCache.initializeWithDb(db);
    const snap = demoSnapshot();

    await cache.writeCachedSnapshot('user-A', snap, DEMO_NOW);
    expect(await cache.readCachedSnapshot('user-B')).toBeNull();

    const loaded = await cache.readCachedSnapshot('user-A');
    expect(loaded).not.toBeNull();
    expect(loaded!.fetchedAt.toISOString()).toBe(DEMO_NOW.toISOString());
    expect(plannerSnapshotToJson(loaded!.snapshot)).toEqual(
      plannerSnapshotToJson(snap),
    );

    // Corrupt payload is auto-cleared
    db.rows.set('user-A', { payload: '{broken', fetched_at: DEMO_NOW.toISOString() });
    expect(await cache.readCachedSnapshot('user-A')).toBeNull();
    expect(db.rows.has('user-A')).toBe(false);
  });
});

describe('PlannerApi RPC contract and error mapping', () => {
  it('maps RPC parameters and returns parsed snapshot & revision', async () => {
    const calls: { fn: string; args?: Record<string, unknown> }[] = [];
    const client: SupabaseRpcClient = {
      async rpc(fn, args): Promise<RpcResponseLike> {
        calls.push({ fn, args });
        if (fn === 'get_planner_snapshot') {
          return { data: plannerSnapshotToJson(demoSnapshot()), error: null };
        }
        return { data: 7, error: null };
      },
    };
    const api = new PlannerApi(client, 5000);
    const snap = await api.fetchSnapshot();
    expect(snap.tasks.length).toBe(3);

    const rev1 = await api.saveTask({
      title: 'Tugas Baru',
      course: 'PBP',
      deadlineAt: DEMO_NOW,
      remainingMinutes: 90,
      expectedRevision: 0,
      focusMode: 'deep',
      notes: 'Baca bab 4',
      referenceUrl: 'https://example.com',
    });
    expect(rev1).toBe(7);
    expect(calls[1]).toEqual({
      fn: 'save_task',
      args: {
        p_task_id: null,
        p_title: 'Tugas Baru',
        p_course: 'PBP',
        p_deadline_at: DEMO_NOW.toISOString(),
        p_remaining_minutes: 90,
        p_expected_revision: 0,
        p_focus_mode: 'deep',
        p_notes: 'Baca bab 4',
        p_reference_url: 'https://example.com',
      },
    });

    const preview = buildPreview(snap, DEMO_NOW);
    const rev2 = await api.confirmSchedule(preview);
    expect(rev2).toBe(7);
    expect(calls[2].fn).toBe('confirm_schedule');
    expect(calls[2].args?.input_revision).toBe(0);
    expect(Array.isArray(calls[2].args?.sessions)).toBe(true);
  });

  it('maps P0001..P0005, 42501, and TIMEOUT into PlannerApiException', async () => {
    const errorCases: [string, string, string][] = [
      ['P0001', 'UNAUTHENTICATED', 'UNAUTHENTICATED'],
      ['42501', 'permission denied', 'FORBIDDEN'],
      ['P0002', 'STALE_REVISION', 'STALE_REVISION'],
      ['P0003', 'VALIDATION_ERROR: Judul kosong', 'VALIDATION_ERROR'],
      ['P0004', 'NOT_FOUND', 'NOT_FOUND'],
      ['P0005', 'SESSION_ALREADY_CLOSED', 'SESSION_ALREADY_CLOSED'],
    ];

    for (const [pgCode, pgMsg, expectedCode] of errorCases) {
      const api = new PlannerApi({
        async rpc() {
          return { data: null, error: { code: pgCode, message: pgMsg } };
        },
      });
      await expect(api.fetchSnapshot()).rejects.toMatchObject({
        name: 'PlannerApiException',
        code: expectedCode,
      });
    }

    const slowApi = new PlannerApi(
      {
        rpc: () => new Promise(() => {}),
      },
      25,
    );
    await expect(slowApi.fetchSnapshot()).rejects.toSatisfy(
      (e: unknown) => e instanceof PlannerApiException && e.code === 'TIMEOUT',
    );
  });
});
