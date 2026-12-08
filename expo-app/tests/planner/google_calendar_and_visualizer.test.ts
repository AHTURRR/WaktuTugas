import { describe, expect, it } from 'vitest';
import {
  GCAL_LABEL_PREFIX,
  fetchGoogleCalendarActivities,
  isGoogleCalendarImportedActivity,
  toGoogleCalendarEventId,
} from '../../src/data/googleCalendarSync';
import { predictTrulyFreeSlots } from '../../src/planner/freeSlotPredictor';
import {
  buildQuickSetupWindows,
  computeQuickDeadlineUtc,
} from '../../src/planner/quickSetup';
import {
  detectTaskArchetype,
  suggestSubtaskBreakdown,
} from '../../src/planner/subtaskBreakdown';
import {
  ZERO_GUILT_REST_LABEL,
  simulateZeroGuiltShift,
} from '../../src/planner/zeroGuiltReschedule';
import { safeGoBack } from '../../src/utils/navigation';
import {
  PlannerSnapshot,
  createActivity,
  createTimeWindow,
} from '../../src/planner/models';
import { buildScheduleTimeline } from '../../src/planner/scheduleVisualizer';
import { wibDateToUtc } from '../../src/planner/time';

describe('ScheduleVisualizer activities & Google Calendar sync', () => {
  it('renders both routine and dated activities on the calendar without inflating study sessionCount', () => {
    const now = wibDateToUtc(2026, 12, 5, 8, 0); // Saturday (weekday 6)
    const snapshot: PlannerSnapshot = {
      revision: 1,
      tasks: [],
      timeWindows: [
        createTimeWindow({
          id: 'tw-1',
          weekday: 6,
          startMinute: 9 * 60,
          endMinute: 12 * 60,
        }),
      ],
      activities: [
        createActivity({
          id: 'act-routine',
          kind: 'routine',
          label: 'Kuliah Basis Data',
          weekday: 6,
          startMinute: 10 * 60,
          endMinute: 11 * 60,
        }),
        createActivity({
          id: 'act-gcal',
          kind: 'event',
          label: `${GCAL_LABEL_PREFIX}Rapat BEM`,
          date: '2026-12-05',
          startMinute: 14 * 60,
          endMinute: 15 * 60,
        }),
      ],
      sessions: [],
    };

    const timeline = buildScheduleTimeline({ snapshot, now });
    const today = timeline.days[0];
    const activityBlocks = today.blocks.filter((b) => b.kind === 'activity');
    expect(activityBlocks).toHaveLength(2);
    expect(activityBlocks.map((b) => b.label)).toEqual([
      'Kuliah Basis Data',
      `${GCAL_LABEL_PREFIX}Rapat BEM`,
    ]);
    expect(today.sessionCount).toBe(0);
    expect(today.allocatedMinutes).toBe(0);
    // 09:00-12:00 (180m) minus 10:00-11:00 routine (60m) = 120m clean slot
    expect(today.availableMinutes).toBe(120);
    expect(isGoogleCalendarImportedActivity(snapshot.activities[1])).toBe(true);
    expect(isGoogleCalendarImportedActivity(snapshot.activities[0])).toBe(false);
  });

  it('produces valid base32hex Google Calendar event IDs', () => {
    const id = toGoogleCalendarEventId('dfbbbeb7-3ac4-48e0-a1e8-35803750dc8c');
    expect(id).toMatch(/^[a-v0-9]{5,1024}$/);
  });

  it('pulls timed and all-day Google Calendar events into WIB segments and skips cancelled/self events', async () => {
    const now = wibDateToUtc(2026, 12, 5, 8, 0);
    const mockFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          items: [
            {
              id: 'ev-1',
              status: 'confirmed',
              summary: 'Presentasi Kelompok',
              start: { dateTime: '2026-12-06T09:00:00+07:00' },
              end: { dateTime: '2026-12-06T10:30:00+07:00' },
            },
            {
              id: 'ev-2',
              status: 'confirmed',
              summary: 'Libur Kampus',
              start: { date: '2026-12-07' },
              end: { date: '2026-12-08' },
            },
            {
              id: 'ev-cancelled',
              status: 'cancelled',
              summary: 'Batal',
              start: { dateTime: '2026-12-06T11:00:00+07:00' },
              end: { dateTime: '2026-12-06T12:00:00+07:00' },
            },
            {
              id: 'ev-self',
              status: 'confirmed',
              summary: '[WaktuTugas] Sesi Belajar',
              start: { dateTime: '2026-12-06T13:00:00+07:00' },
              end: { dateTime: '2026-12-06T14:00:00+07:00' },
              extendedProperties: { private: { source: 'waktutugas' } },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );

    const results = await fetchGoogleCalendarActivities({
      accessToken: 'test-token',
      now,
      horizonDays: 14,
      fetcher: mockFetch,
    });

    expect(results).toEqual([
      {
        label: `${GCAL_LABEL_PREFIX}Presentasi Kelompok`,
        date: '2026-12-06',
        startMinute: 9 * 60,
        endMinute: 10 * 60 + 30,
      },
      {
        label: `${GCAL_LABEL_PREFIX}Libur Kampus`,
        date: '2026-12-07',
        startMinute: 0,
        endMinute: 1440,
      },
    ]);
  });

  it('predictTrulyFreeSlots excludes activities, Google Calendar events, existing windows, and quiet hours', () => {
    const now = wibDateToUtc(2026, 12, 5, 8, 0); // Saturday 08:00 WIB
    const snapshot: PlannerSnapshot = {
      revision: 1,
      tasks: [],
      timeWindows: [
        createTimeWindow({
          id: 'tw-existing',
          date: '2026-12-05',
          startMinute: 19 * 60,
          endMinute: 21 * 60,
        }),
      ],
      activities: [
        createActivity({
          id: 'act-gcal',
          kind: 'event',
          label: `${GCAL_LABEL_PREFIX}Seminar`,
          date: '2026-12-05',
          startMinute: 9 * 60,
          endMinute: 12 * 60,
        }),
      ],
      sessions: [],
    };

    const predicted = predictTrulyFreeSlots({
      snapshot,
      now,
      quietHours: { enabled: true, startMinute: 21 * 60, endMinute: 7 * 60 },
      horizonDays: 1,
      maxResults: 5,
    });

    // 08:00-09:00 (60m) and 12:00-19:00 (420m) are truly free;
    // 09:00-12:00 is [GCal], 19:00-21:00 is already a TimeWindow, 21:00+ is Quiet Hours.
    expect(predicted.map((s) => [s.startMinute, s.endMinute])).toEqual([
      [8 * 60, 9 * 60],
      [12 * 60, 19 * 60],
    ]);
  });

  it('safeGoBack falls back to replace when browser history stack is empty', () => {
    const calls: string[] = [];
    safeGoBack(
      {
        canGoBack: () => false,
        back: () => calls.push('back'),
        replace: (href) => calls.push(`replace:${String(href)}`),
      },
      '/(tabs)/tasks',
    );
    expect(calls).toEqual(['replace:/(tabs)/tasks']);

    safeGoBack({
      canGoBack: () => true,
      back: () => calls.push('back'),
      replace: (href) => calls.push(`replace:${String(href)}`),
    });
    expect(calls).toEqual(['replace:/(tabs)/tasks', 'back']);
  });

  it('buildQuickSetupWindows builds deduplicated weekly presets and computeQuickDeadlineUtc sets 23:59 WIB', () => {
    const existing = [
      createTimeWindow({
        id: 'existing-mon-night',
        weekday: 1,
        startMinute: 19 * 60,
        endMinute: 22 * 60,
      }),
    ];
    const built = buildQuickSetupWindows({
      presetIds: ['morning', 'night'],
      weekdays: [1, 2],
      existingWindows: existing,
    });
    // Mon night already exists -> should create 3 new windows (Mon morning, Tue morning, Tue night)
    expect(built).toHaveLength(3);
    expect(built.map((w) => [w.weekday, w.startMinute, w.endMinute])).toEqual([
      [1, 7 * 60, 9 * 60],
      [2, 7 * 60, 9 * 60],
      [2, 19 * 60, 22 * 60],
    ]);

    const now = wibDateToUtc(2026, 12, 5, 10, 0);
    const dl = computeQuickDeadlineUtc(now, 3);
    expect(dl.toISOString()).toBe(wibDateToUtc(2026, 12, 8, 23, 59).toISOString());
  });

  it('suggestSubtaskBreakdown detects archetypes, scales step count, and deduplicates', () => {
    expect(detectTaskArchetype('Makalah Sejarah Islam')).toBe('writing');
    expect(detectTaskArchetype('Presentasi PPT Kelompok')).toBe('presentation');
    expect(detectTaskArchetype('Praktikum API React Native')).toBe('coding');
    expect(detectTaskArchetype('Latihan Soal UTS')).toBe('exam');

    const small = suggestSubtaskBreakdown({
      title: 'Rangkuman Bab 1',
      remainingMinutes: 40,
    });
    expect(small.archetype).toBe('writing');
    expect(small.steps).toHaveLength(2);

    const big = suggestSubtaskBreakdown({
      title: 'Aplikasi Web Basis Data',
      remainingMinutes: 200,
    });
    expect(big.archetype).toBe('coding');
    expect(big.steps).toHaveLength(5);

    const dedup = suggestSubtaskBreakdown({
      title: 'Aplikasi Web Basis Data',
      remainingMinutes: 200,
      existingSubtasks: big.steps.map((s) => ({ title: s })),
    });
    expect(dedup.steps).toHaveLength(0);
  });

  it('simulateZeroGuiltShift shifts today sessions to tomorrow without guilt and reports next start', () => {
    const now = wibDateToUtc(2026, 12, 5, 16, 0); // Saturday 16:00 WIB
    const snapshot: PlannerSnapshot = {
      revision: 1,
      tasks: [
        {
          id: 't-1',
          title: 'Makalah Etika',
          course: 'Etika',
          deadlineAt: wibDateToUtc(2026, 12, 8, 23, 59),
          remainingMinutes: 60,
          createdAt: wibDateToUtc(2026, 12, 1, 8, 0),
          focusMode: 'standard',
          notes: null,
          referenceUrl: null,
          subtasks: [],
        },
      ],
      timeWindows: [
        createTimeWindow({
          id: 'tw-sat',
          date: '2026-12-05',
          startMinute: 19 * 60,
          endMinute: 21 * 60,
        }),
        createTimeWindow({
          id: 'tw-sun',
          date: '2026-12-06',
          startMinute: 19 * 60,
          endMinute: 21 * 60,
        }),
      ],
      activities: [],
      sessions: [
        {
          id: 's-1',
          taskId: 't-1',
          startsAt: wibDateToUtc(2026, 12, 5, 19, 0),
          endsAt: wibDateToUtc(2026, 12, 5, 20, 0),
          status: 'planned',
          remainingAfter: null,
          closedAt: null,
          handoffNote: null,
          measuredFocusMinutes: null,
        },
      ],
    };

    const sim = simulateZeroGuiltShift({ snapshot, now });
    expect(ZERO_GUILT_REST_LABEL).toContain('Rehat');
    expect(sim.todayPlannedCount).toBe(1);
    expect(sim.nextScheduledSessions).toBe(1);
    expect(sim.shortfallMinutes).toBe(0);
    expect(sim.nextStartAt?.toISOString()).toBe(
      wibDateToUtc(2026, 12, 6, 19, 0).toISOString(),
    );
  });
});
