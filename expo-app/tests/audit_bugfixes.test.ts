import { describe, expect, it } from 'vitest';
import { MemorySecureStorage } from '../src/data/secureKv';
import { demoSnapshot } from '../src/planner/fixtures';
import { parseIcsCalendar } from '../src/planner/icsImport';
import { buildScheduleTimeline } from '../src/planner/scheduleVisualizer';
import { wibDateToUtc } from '../src/planner/time';
import {
  computeProportionalRemainingMinutes,
  computeRelativeDeadlineBadge,
  markImportedCandidatesAsDuplicate,
  resolveNotificationRoute,
} from '../src/state/plannerHelpers';
import {
  THEME_PREFERENCE_STORAGE_KEY,
  ThemePreferenceStorage,
  parseThemePreference,
} from '../src/theme/themeStorage';

describe('Audit Bugfixes — Persistensi Tema', () => {
  it('menyimpan dan memulihkan preferensi tema dari secure storage', async () => {
    const kv = new MemorySecureStorage();
    const store = new ThemePreferenceStorage(kv);

    expect(await store.read()).toBe('system');

    await store.write('dark');
    expect(await kv.getItem(THEME_PREFERENCE_STORAGE_KEY)).toBe('dark');
    expect(await store.read()).toBe('dark');

    await store.write('light');
    expect(await store.read()).toBe('light');
  });

  it('fallback aman ke system jika nilai korup atau storage gagal', async () => {
    expect(parseThemePreference(null)).toBe('system');
    expect(parseThemePreference('invalid-theme')).toBe('system');
    expect(parseThemePreference('dark')).toBe('dark');

    const brokenStorage = {
      async getItem(): Promise<string | null> {
        throw new Error('keystore error');
      },
      async setItem(): Promise<void> {
        throw new Error('keystore write error');
      },
      async removeItem(): Promise<void> {},
    };
    const store = new ThemePreferenceStorage(brokenStorage);
    expect(await store.read()).toBe('system');
    await expect(store.write('dark')).resolves.toBeUndefined();
  });
});

describe('Audit Bugfixes — Guard Deep-Link Notifikasi Lokal', () => {
  it('menunggu saat auth masih restoring dan membatalkan saat signed-out', () => {
    expect(
      resolveNotificationRoute({
        pendingSessionId: 'sess-1',
        restoring: true,
        signedIn: false,
        snapshotReady: false,
        hasSession: false,
      }),
    ).toEqual({ kind: 'wait' });

    expect(
      resolveNotificationRoute({
        pendingSessionId: 'sess-1',
        restoring: false,
        signedIn: false,
        snapshotReady: true,
        hasSession: false,
      }),
    ).toEqual({ kind: 'drop' });
  });

  it('menunggu snapshot siap sebelum drop, dan navigasi jika sesi ditemukan', () => {
    expect(
      resolveNotificationRoute({
        pendingSessionId: 'sess-1',
        restoring: false,
        signedIn: true,
        snapshotReady: false,
        hasSession: false,
      }),
    ).toEqual({ kind: 'wait' });

    expect(
      resolveNotificationRoute({
        pendingSessionId: 'sess-1',
        restoring: false,
        signedIn: true,
        snapshotReady: true,
        hasSession: false,
      }),
    ).toEqual({ kind: 'drop' });

    expect(
      resolveNotificationRoute({
        pendingSessionId: 'sess-1',
        restoring: false,
        signedIn: true,
        snapshotReady: false,
        hasSession: true,
      }),
    ).toEqual({ kind: 'navigate', sessionId: 'sess-1' });
  });
});

describe('Audit Bugfixes — Saran Sisa Proporsional Subtugas', () => {
  it('menghitung sisa proporsional sama persis dengan versi Flutter', () => {
    expect(
      computeProportionalRemainingMinutes({
        remainingMinutes: 120,
        incompleteCount: 4,
        newlyDoneCount: 1,
      }),
    ).toBe(90);

    expect(
      computeProportionalRemainingMinutes({
        remainingMinutes: 100,
        incompleteCount: 3,
        newlyDoneCount: 1,
      }),
    ).toBe(67);

    expect(
      computeProportionalRemainingMinutes({
        remainingMinutes: 90,
        incompleteCount: 2,
        newlyDoneCount: 2,
      }),
    ).toBe(0);

    expect(
      computeProportionalRemainingMinutes({
        remainingMinutes: 90,
        incompleteCount: 2,
        newlyDoneCount: 0,
      }),
    ).toBeNull();
  });
});

describe('Audit Bugfixes — Badge Tenggat Relatif (WIB)', () => {
  const now = wibDateToUtc(2026, 11, 9, 10, 0);

  it('menghasilkan Hari ini, Besok, X jam lagi, dan d MMM secara akurat', () => {
    expect(
      computeRelativeDeadlineBadge(wibDateToUtc(2026, 11, 9, 23, 0), now),
    ).toEqual({ label: 'Hari ini', tone: 'warning', icon: 'clock' });

    expect(
      computeRelativeDeadlineBadge(wibDateToUtc(2026, 11, 10, 18, 0), now),
    ).toEqual({ label: 'Besok', tone: 'info', icon: 'calendar' });

    expect(
      computeRelativeDeadlineBadge(wibDateToUtc(2026, 11, 11, 8, 0), now),
    ).toEqual({ label: '46 jam lagi', tone: 'info', icon: 'clock' });

    expect(
      computeRelativeDeadlineBadge(wibDateToUtc(2026, 11, 15, 18, 0), now),
    ).toEqual({ label: '15 Nov', tone: 'neutral', icon: 'calendar' });
  });
});

describe('Audit Bugfixes — Penguncian Duplikat Impor .ics Pasca-Simpan', () => {
  it('menandai kandidat tersimpan sebagai duplikat dan menghapus centangnya', () => {
    const raw = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'BEGIN:VEVENT',
      'UID:ev-1',
      'SUMMARY:Kuliah PBP',
      'DTSTART;TZID=Asia/Jakarta:20261110T090000',
      'DTEND;TZID=Asia/Jakarta:20261110T110000',
      'END:VEVENT',
      'BEGIN:VEVENT',
      'UID:ev-2',
      'SUMMARY:Rapat Lab',
      'DTSTART;TZID=Asia/Jakarta:20261111T130000',
      'DTEND;TZID=Asia/Jakarta:20261111T150000',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');

    const parsed = parseIcsCalendar(raw, []);
    expect(parsed.candidates).toHaveLength(2);
    expect(parsed.candidates[0].isDuplicate).toBe(false);
    expect(parsed.candidates[1].isDuplicate).toBe(false);

    const updated = markImportedCandidatesAsDuplicate(
      parsed.candidates,
      new Set([0]),
      new Set([0, 1]),
    );
    expect(updated.candidates[0].isDuplicate).toBe(true);
    expect(updated.candidates[1].isDuplicate).toBe(false);
    expect([...updated.selectedIndices]).toEqual([1]);
  });
});

describe('Audit Bugfixes — Visualisasi Jadwal Saat Sesi Sedang Berjalan', () => {
  it('tidak menampilkan alokasi melebihi kapasitas hari saat jam melewati awal sesi', () => {
    const base = demoSnapshot();
    const session = {
      id: 'session-ongoing-1',
      taskId: base.tasks[0].id,
      startsAt: wibDateToUtc(2026, 11, 9, 19, 0),
      endsAt: wibDateToUtc(2026, 11, 9, 21, 0),
      status: 'planned' as const,
      remainingAfter: null,
      closedAt: null,
      handoffNote: null,
      measuredFocusMinutes: null,
      revision: 1,
    };
    const snapshot = {
      ...base,
      sessions: [session],
    };
    // Jam bergeser 1 detik (sub-menit: 19:00:01) maupun 1 menit (19:01:00) melewati awal sesi
    for (const now of [
      new Date(wibDateToUtc(2026, 11, 9, 19, 0).getTime() + 1000),
      wibDateToUtc(2026, 11, 9, 19, 1),
    ]) {
      const model = buildScheduleTimeline({ snapshot, now });
      const day0 = model.days[0];
      expect(day0.allocatedMinutes).toBe(120);
      expect(day0.availableMinutes).toBeGreaterThanOrEqual(
        day0.allocatedMinutes,
      );
      expect(model.totalAvailableMinutes).toBeGreaterThanOrEqual(
        model.totalAllocatedMinutes,
      );
    }
  });
});
