import { describe, expect, it } from 'vitest';
import {
  buildWeeklyWrappedStats,
  formatWrappedShareCaption,
} from '../../src/planner/weeklyWrapped';
import {
  PlannerSnapshot,
  createPlannerSession,
  createTask,
} from '../../src/planner/models';
import { wibDateToUtc } from '../../src/planner/time';

describe('weeklyWrapped (Shareable Kartu Progres Mingguan)', () => {
  // Wednesday 23 Dec 2026 17:00 WIB (Monday of week = 21 Dec 2026)
  const now = wibDateToUtc(2026, 12, 23, 17, 0);

  it('aggregates completed sessions in the current WIB week and picks top course', () => {
    const t1 = createTask({
      id: 't1',
      title: 'ERD Basis Data',
      course: 'Basis Data',
      deadlineAt: wibDateToUtc(2026, 12, 26, 23, 59),
      remainingMinutes: 0,
      createdAt: wibDateToUtc(2026, 12, 20, 9, 0),
    });
    const t2 = createTask({
      id: 't2',
      title: 'Praktikum PBP',
      course: 'PBP',
      deadlineAt: wibDateToUtc(2026, 12, 27, 23, 59),
      remainingMinutes: 60,
      createdAt: wibDateToUtc(2026, 12, 20, 9, 0),
    });

    const snapshot: PlannerSnapshot = {
      revision: 3,
      tasks: [t1, t2],
      timeWindows: [],
      activities: [],
      sessions: [
        createPlannerSession({
          id: 's1',
          taskId: 't1',
          startsAt: wibDateToUtc(2026, 12, 21, 19, 0),
          endsAt: wibDateToUtc(2026, 12, 21, 21, 0),
          status: 'completed',
          remainingAfter: 0,
          closedAt: wibDateToUtc(2026, 12, 21, 21, 0),
        }),
        createPlannerSession({
          id: 's2',
          taskId: 't2',
          startsAt: wibDateToUtc(2026, 12, 22, 19, 0),
          endsAt: wibDateToUtc(2026, 12, 22, 20, 0),
          status: 'completed',
          remainingAfter: 60,
          closedAt: wibDateToUtc(2026, 12, 22, 20, 0),
        }),
        // Session from previous week (should be ignored)
        createPlannerSession({
          id: 's-old',
          taskId: 't2',
          startsAt: wibDateToUtc(2026, 12, 15, 19, 0),
          endsAt: wibDateToUtc(2026, 12, 15, 22, 0),
          status: 'completed',
          remainingAfter: 120,
          closedAt: wibDateToUtc(2026, 12, 15, 22, 0),
        }),
      ],
    };

    const stats = buildWeeklyWrappedStats({
      snapshot,
      now,
      photoCount: 2,
      userName: 'Ahmad',
    });

    expect(stats.totalFocusMinutes).toBe(180);
    expect(stats.completedSessions).toBe(2);
    expect(stats.activeDays).toBe(2);
    expect(stats.completedTasks).toBe(1);
    expect(stats.topCourse).toBe('Basis Data');
    expect(stats.personaTitle).toBe('Sprinter Fokus');

    const caption = formatWrappedShareCaption(stats);
    expect(caption).toContain('WaktuTugas Wrapped');
    expect(caption).toContain('Basis Data');
    expect(caption).toContain('waktutugas.vercel.app');
  });

  it('handles empty week gracefully', () => {
    const emptySnapshot: PlannerSnapshot = {
      revision: 1,
      tasks: [],
      timeWindows: [],
      activities: [],
      sessions: [],
    };
    const stats = buildWeeklyWrappedStats({ snapshot: emptySnapshot, now });
    expect(stats.totalFocusMinutes).toBe(0);
    expect(stats.personaTitle).toBe('Siap Tancap Gas');
  });
});
