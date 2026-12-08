import {
  PlannerSnapshot,
  createActivity,
  createPlannerSnapshot,
  createTask,
  createTimeWindow,
} from './models';

/** 9 November 2026 pukul 18:00 WIB = 11:00 UTC (PRD Bagian 4.4). */
export const DEMO_NOW = new Date(Date.UTC(2026, 10, 9, 11, 0, 0, 0));

export function demoSnapshot(): PlannerSnapshot {
  return createPlannerSnapshot({
    revision: 0,
    tasks: [
      createTask({
        id: 'T01',
        title: 'Laporan Pemrograman Platform',
        deadlineAt: new Date(Date.UTC(2026, 10, 11, 11, 0, 0, 0)),
        remainingMinutes: 240,
        createdAt: DEMO_NOW,
      }),
      createTask({
        id: 'T02',
        title: 'Latihan Basis Data',
        deadlineAt: new Date(Date.UTC(2026, 10, 12, 16, 0, 0, 0)),
        remainingMinutes: 120,
        createdAt: DEMO_NOW,
      }),
      createTask({
        id: 'T03',
        title: 'Presentasi Interaksi Manusia Komputer',
        deadlineAt: new Date(Date.UTC(2026, 10, 13, 5, 0, 0, 0)),
        remainingMinutes: 180,
        createdAt: DEMO_NOW,
      }),
    ],
    timeWindows: [
      createTimeWindow({
        id: 'W01',
        date: '2026-11-09',
        startMinute: 1140,
        endMinute: 1320,
      }),
      createTimeWindow({
        id: 'W02',
        date: '2026-11-10',
        startMinute: 1140,
        endMinute: 1260,
      }),
      createTimeWindow({
        id: 'W03',
        date: '2026-11-11',
        startMinute: 1140,
        endMinute: 1260,
      }),
      createTimeWindow({
        id: 'W04',
        date: '2026-11-12',
        startMinute: 1140,
        endMinute: 1200,
      }),
    ],
    activities: [
      createActivity({
        id: 'A01',
        date: '2026-11-09',
        startMinute: 1200,
        endMinute: 1260,
        kind: 'event',
        label: 'Kegiatan kampus',
      }),
    ],
    sessions: [],
  });
}
