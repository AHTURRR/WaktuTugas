import { expect, test } from 'vitest';
import {
  ActivityKind,
  PlannerSession,
  PlannerSnapshot,
  SessionStatus,
  Task,
  TimeWindow,
  UNALLOCATED_REASONS,
  ValidationFormatError,
  activityFromJson,
  activityToJson,
  createActivity,
  createInterval,
  createPlannerSession,
  createPlannerSnapshot,
  createTask,
  createTimeWindow,
  createUnallocated,
  plannerSessionFromJson,
  plannerSessionToJson,
  plannerSnapshotFromJson,
  plannerSnapshotToJson,
  schedulePreviewFromJson,
  schedulePreviewToJson,
  taskFromJson,
  timeWindowFromJson,
  timeWindowToJson,
  unallocatedFromJson,
  unallocatedToJson,
} from '../../src/planner/models';
import { mergeIntervals, subtractIntervals } from '../../src/planner/intervals';
import {
  PACING_BALANCED_60_10,
  buildPreview,
  expandWindows,
} from '../../src/planner/schedule';
import { DEMO_NOW, demoSnapshot } from '../../src/planner/fixtures';

function sample(overrides?: {
  tasks?: Task[];
  windows?: TimeWindow[];
  activities?: ReturnType<typeof createActivity>[];
  sessions?: PlannerSession[];
}): PlannerSnapshot {
  const d = demoSnapshot();
  return createPlannerSnapshot({
    revision: 0,
    tasks: overrides?.tasks ?? d.tasks,
    timeWindows: overrides?.windows ?? d.timeWindows,
    activities: overrides?.activities ?? d.activities,
    sessions: overrides?.sessions ?? [],
  });
}

function makeTask(
  id: string,
  deadline: Date,
  minutes = 60,
  created = DEMO_NOW,
): Task {
  return createTask({
    id,
    title: id,
    deadlineAt: deadline,
    remainingMinutes: minutes,
    createdAt: created,
  });
}

function slot(startHour: number, endHour: number) {
  return createInterval(
    new Date(Date.UTC(2026, 10, 9, startHour, 0, 0)),
    new Date(Date.UTC(2026, 10, 9, endHour, 0, 0)),
  );
}

test('intervals: merge_overlap and adjacency do not double count', () => {
  const result = mergeIntervals([slot(21, 23), slot(19, 22), slot(23, 24)]);
  expect(result.length).toBe(1);
  expect(result[0].minutes).toBe(300);
  expect(mergeIntervals([slot(19, 22), slot(21, 23)])[0].minutes).toBe(240);
});

test('intervals: subtract_busy produces 180 minutes in two intervals', () => {
  const result = subtractIntervals([slot(19, 22), slot(21, 23)], [slot(20, 21)]);
  expect(result.length).toBe(2);
  expect(result[0].start.toISOString()).toBe(slot(19, 20).start.toISOString());
  expect(result[0].end.toISOString()).toBe(slot(19, 20).end.toISOString());
  expect(result[1].start.toISOString()).toBe(slot(21, 23).start.toISOString());
  expect(result[1].end.toISOString()).toBe(slot(21, 23).end.toISOString());
  expect(result.reduce((acc, v) => acc + v.minutes, 0)).toBe(180);
});

test('intervals: closures cover whole slots, edges, and overlapping busy windows', () => {
  expect(subtractIntervals([slot(19, 20)], [slot(18, 21)])).toHaveLength(0);
  expect(subtractIntervals([slot(19, 20)], [slot(20, 21)])[0].minutes).toBe(60);
  expect(
    subtractIntervals([slot(18, 24)], [slot(19, 21), slot(20, 22)]).map(
      (v) => v.minutes,
    ),
  ).toEqual([60, 120]);
  expect(subtractIntervals([], [slot(19, 20)])).toHaveLength(0);
});

test('models: all session statuses, windows, activities JSON round trip', () => {
  const statuses: SessionStatus[] = [
    'planned',
    'completed',
    'missed',
    'cancelled',
  ];
  for (const status of statuses) {
    const s = createPlannerSession({
      id: 's',
      taskId: 'T01',
      startsAt: DEMO_NOW,
      endsAt: new Date(DEMO_NOW.getTime() + 60 * 60 * 1000),
      status,
      remainingAfter: status === 'completed' ? 90 : null,
      closedAt: status === 'completed' || status === 'missed' ? DEMO_NOW : null,
    });
    expect(
      plannerSessionToJson(plannerSessionFromJson(plannerSessionToJson(s))),
    ).toEqual(plannerSessionToJson(s));
  }

  const week = createTimeWindow({
    id: 'w',
    weekday: 7,
    startMinute: 0,
    endMinute: 1440,
  });
  expect(
    timeWindowToJson(timeWindowFromJson(timeWindowToJson(week))),
  ).toEqual(timeWindowToJson(week));

  const kinds: ActivityKind[] = ['routine', 'event', 'blocked'];
  for (const kind of kinds) {
    const a = createActivity({
      id: 'a',
      kind,
      label: '',
      weekday: kind === 'routine' ? 1 : null,
      date: kind === 'routine' ? null : '2026-11-09',
      startMinute: 0,
      endMinute: 1440,
    });
    expect(activityToJson(activityFromJson(activityToJson(a)))).toEqual(
      activityToJson(a),
    );
  }
});

test('models: snapshot round trip preserves nulls, UTC, and rejects invalid dates/JSON', () => {
  const snapshot = demoSnapshot();
  const json = plannerSnapshotToJson(snapshot);
  expect(plannerSnapshotToJson(plannerSnapshotFromJson(json))).toEqual(json);

  const taskJson = (json.tasks as Record<string, unknown>[])[0];
  const parsedWithOffset = taskFromJson({
    ...taskJson,
    deadline_at: '2026-11-11T18:00:00+07:00',
  });
  expect(parsedWithOffset.deadlineAt.toISOString()).toBe(
    '2026-11-11T11:00:00.000Z',
  );
  expect(parsedWithOffset.course).toBeNull();

  expect(() =>
    taskFromJson({ ...taskJson, deadline_at: '2026-02-30T18:00:00Z' }),
  ).toThrow(ValidationFormatError);
  expect(() =>
    taskFromJson({ ...taskJson, deadline_at: '2026-11-09T25:00:00Z' }),
  ).toThrow(ValidationFormatError);
  expect(() =>
    taskFromJson({ ...taskJson, deadline_at: '2026-11-11T18:00:00' }),
  ).toThrow(ValidationFormatError);
  expect(() =>
    taskFromJson({ ...taskJson, remaining_minutes: -1 }),
  ).toThrow(ValidationFormatError);
  expect(() => taskFromJson({ ...taskJson, title: ' ' })).toThrow(
    ValidationFormatError,
  );
  expect(() =>
    timeWindowFromJson({
      id: 'w',
      weekday: 1,
      date: '2026-11-09',
      start_minute: 0,
      end_minute: 60,
    }),
  ).toThrow(ValidationFormatError);
  expect(() =>
    timeWindowFromJson({
      id: 'w',
      date: '2026-02-30',
      start_minute: 0,
      end_minute: 60,
    }),
  ).toThrow(ValidationFormatError);
  expect(() =>
    unallocatedFromJson({
      task_id: 't',
      minutes: 1,
      reason: 'unknown',
    }),
  ).toThrow(ValidationFormatError);

  for (const reason of UNALLOCATED_REASONS) {
    const item = createUnallocated({ taskId: 'T03', minutes: 120, reason });
    expect(unallocatedFromJson(unallocatedToJson(item)).reason).toBe(reason);
  }
});

test('schedule: demo_shortfall has exact deterministic sessions and T03=120', () => {
  const p = buildPreview(demoSnapshot(), DEMO_NOW);
  expect(
    p.sessions.map((s) => [
      s.taskId,
      s.startsAt.toISOString(),
      s.endsAt.toISOString(),
    ]),
  ).toEqual([
    ['T01', '2026-11-09T12:00:00.000Z', '2026-11-09T13:00:00.000Z'],
    ['T01', '2026-11-09T14:00:00.000Z', '2026-11-09T15:00:00.000Z'],
    ['T01', '2026-11-10T12:00:00.000Z', '2026-11-10T14:00:00.000Z'],
    ['T02', '2026-11-11T12:00:00.000Z', '2026-11-11T14:00:00.000Z'],
    ['T03', '2026-11-12T12:00:00.000Z', '2026-11-12T13:00:00.000Z'],
  ]);
  expect(p.unallocated).toHaveLength(1);
  expect(unallocatedToJson(p.unallocated[0])).toEqual({
    task_id: 'T03',
    minutes: 120,
    reason: 'insufficient_capacity',
  });
  expect(p.windowEnd.toISOString()).toBe('2026-11-22T17:00:00.000Z');
  expect(
    schedulePreviewToJson(schedulePreviewFromJson(schedulePreviewToJson(p))),
  ).toEqual(schedulePreviewToJson(p));
});

test('schedule: added_capacity removes shortfall', () => {
  const s = sample({
    windows: [
      ...demoSnapshot().timeWindows,
      createTimeWindow({
        id: 'extra',
        date: '2026-11-12',
        startMinute: 1200,
        endMinute: 1320,
      }),
    ],
  });
  const p = buildPreview(s, DEMO_NOW);
  expect(p.unallocated).toHaveLength(0);
  const t03 = p.sessions.filter((item) => item.taskId === 'T03');
  expect(
    t03.map((item) => [item.startsAt.toISOString(), item.endsAt.toISOString()]),
  ).toEqual([['2026-11-12T12:00:00.000Z', '2026-11-12T15:00:00.000Z']]);
});

test('schedule: deadline_mid_slot and adjacent sessions respect half-open intervals', () => {
  const end = new Date(Date.UTC(2026, 10, 9, 13, 30, 0));
  const s = sample({
    tasks: [
      makeTask('b', new Date(end.getTime() + 2 * 60 * 60 * 1000)),
      makeTask('a', end, 90),
    ],
    windows: [
      createTimeWindow({
        id: 'w',
        date: '2026-11-09',
        startMinute: 1200,
        endMinute: 1320,
      }),
    ],
    activities: [],
  });
  const p = buildPreview(s, DEMO_NOW);
  expect(
    p.sessions.map((item) => [
      item.taskId,
      item.startsAt.toISOString(),
      item.endsAt.toISOString(),
    ]),
  ).toEqual([
    ['a', '2026-11-09T13:00:00.000Z', '2026-11-09T13:30:00.000Z'],
    ['b', '2026-11-09T13:30:00.000Z', '2026-11-09T14:30:00.000Z'],
  ]);
  expect(unallocatedToJson(p.unallocated[0])).toEqual({
    task_id: 'a',
    minutes: 60,
    reason: 'insufficient_capacity',
  });
});

test('schedule: ceil_now rounds sub-minute up and WIB midnight bounds 14 dates', () => {
  const now = new Date(Date.UTC(2026, 10, 9, 12, 0, 0, 1));
  const p = buildPreview(demoSnapshot(), now);
  expect(p.windowStart.toISOString()).toBe('2026-11-09T12:01:00.000Z');
  expect(p.sessions[0].startsAt.toISOString()).toBe(p.windowStart.toISOString());
  expect(p.windowEnd.toISOString()).toBe('2026-11-22T17:00:00.000Z');

  const late = buildPreview(
    demoSnapshot(),
    new Date(Date.UTC(2026, 10, 9, 16, 59, 59)),
  );
  expect(late.windowStart.toISOString()).toBe('2026-11-09T17:00:00.000Z');
  expect(late.windowEnd.toISOString()).toBe('2026-11-22T17:00:00.000Z');
});

test('schedule: stable_order, past_deadline, outside_horizon, completed overlap & started planned block', () => {
  const end = new Date(Date.UTC(2026, 10, 10, 0, 0, 0));
  const s = sample({
    tasks: [
      makeTask('z', end),
      makeTask('b', end),
      makeTask('a', end),
      makeTask('old', end, 60, new Date(DEMO_NOW.getTime() - 24 * 60 * 60 * 1000)),
      makeTask('zero', end, 0),
    ],
    activities: [],
    windows: [
      createTimeWindow({
        id: 'w',
        date: '2026-11-09',
        startMinute: 1140,
        endMinute: 1380,
      }),
    ],
  });
  const p = buildPreview(s, DEMO_NOW);
  expect(p.sessions.map((v) => v.taskId)).toEqual(['old', 'a', 'b', 'z']);

  const reasonsSnap = sample({
    tasks: [
      makeTask('past', DEMO_NOW),
      makeTask('edge', new Date(Date.UTC(2026, 10, 22, 17, 0, 0))),
      makeTask('future', new Date(Date.UTC(2026, 11, 1, 0, 0, 0))),
    ],
    windows: [],
  });
  const rp = buildPreview(reasonsSnap, DEMO_NOW);
  expect(rp.unallocated.map(unallocatedToJson)).toEqual([
    { task_id: 'past', minutes: 60, reason: 'past_deadline' },
    { task_id: 'edge', minutes: 60, reason: 'insufficient_capacity' },
    { task_id: 'future', minutes: 60, reason: 'outside_horizon' },
  ]);

  const completedSnap = sample({
    sessions: [
      createPlannerSession({
        id: 's1',
        taskId: 'T01',
        startsAt: DEMO_NOW,
        endsAt: new Date(Date.UTC(2026, 10, 9, 12, 30, 0)),
        status: 'completed',
        remainingAfter: 240,
        closedAt: DEMO_NOW,
      }),
    ],
  });
  expect(
    buildPreview(completedSnap, DEMO_NOW).sessions[0].startsAt.toISOString(),
  ).toBe('2026-11-09T12:30:00.000Z');

  const startedPlannedSnap = sample({
    sessions: [
      createPlannerSession({
        id: 's2',
        taskId: 'T01',
        startsAt: DEMO_NOW,
        endsAt: new Date(Date.UTC(2026, 10, 9, 12, 30, 0)),
        status: 'planned',
      }),
    ],
  });
  expect(() => buildPreview(startedPlannedSnap, DEMO_NOW)).toThrow();
});

test('schedule: weekly expansion endMinute 1440, blocked overrides manual, and smart pacing 60/10', () => {
  const weeklyInput = sample({
    windows: [
      createTimeWindow({
        id: 'weekly',
        weekday: 1,
        startMinute: 1380,
        endMinute: 1440,
      }),
    ],
    activities: [],
  });
  const wins = expandWindows(weeklyInput, DEMO_NOW);
  expect(wins).toHaveLength(2);
  expect(wins[0].start.toISOString()).toBe('2026-11-09T16:00:00.000Z');
  expect(wins[0].end.toISOString()).toBe('2026-11-09T17:00:00.000Z');

  const blockedInput = sample({
    windows: [
      createTimeWindow({
        id: 'a',
        date: '2026-11-09',
        startMinute: 1140,
        endMinute: 1380,
      }),
      createTimeWindow({
        id: 'b',
        date: '2026-11-09',
        startMinute: 1200,
        endMinute: 1260,
      }),
    ],
    activities: [
      createActivity({
        id: 'x',
        date: '2026-11-09',
        startMinute: 1200,
        endMinute: 1260,
        kind: 'blocked',
        label: 'Tutup',
      }),
    ],
  });
  expect(
    expandWindows(blockedInput, DEMO_NOW).reduce((acc, v) => acc + v.minutes, 0),
  ).toBe(180);

  const pacingSnap = sample({
    tasks: [makeTask('P1', new Date(Date.UTC(2026, 10, 10, 0, 0, 0)), 120)],
    windows: [
      createTimeWindow({
        id: 'w',
        date: '2026-11-09',
        startMinute: 1140,
        endMinute: 1270,
      }),
    ],
    activities: [],
  });
  const paced = buildPreview(pacingSnap, DEMO_NOW, {
    pacing: PACING_BALANCED_60_10,
  });
  expect(
    paced.sessions.map((s) => [s.startsAt.toISOString(), s.endsAt.toISOString()]),
  ).toEqual([
    ['2026-11-09T12:00:00.000Z', '2026-11-09T13:00:00.000Z'],
    ['2026-11-09T13:10:00.000Z', '2026-11-09T14:10:00.000Z'],
  ]);
  expect(paced.unallocated).toHaveLength(0);
});

test('schedule: 50 tasks across 14 dates completes rapidly and preserves invariants', () => {
  const tasks: Task[] = [];
  for (let i = 0; i < 50; i++) {
    tasks.push(
      createTask({
        id: `T-${String(i).padStart(2, '0')}`,
        title: `Tugas kapasitas ${i}`,
        deadlineAt: new Date(DEMO_NOW.getTime() + 6 * (i + 1) * 60 * 60 * 1000),
        remainingMinutes: 90,
        createdAt: DEMO_NOW,
      }),
    );
  }
  const windows: TimeWindow[] = [];
  for (let d = 1; d <= 7; d++) {
    windows.push(
      createTimeWindow({
        id: `W-${d}`,
        weekday: d,
        startMinute: 480,
        endMinute: 1320,
      }),
    );
  }
  const activities = [];
  for (let d = 1; d <= 5; d++) {
    activities.push(
      createActivity({
        id: `A-${d}`,
        kind: 'routine',
        label: `Kuliah ${d}`,
        weekday: d,
        startMinute: 600,
        endMinute: 780,
      }),
    );
  }
  const input = createPlannerSnapshot({
    revision: 1,
    tasks,
    timeWindows: windows,
    activities,
    sessions: [],
  });

  const t0 = performance.now();
  const preview = buildPreview(input, DEMO_NOW);
  const elapsed = performance.now() - t0;
  expect(preview.sessions.length).toBeGreaterThan(0);
  expect(elapsed).toBeLessThanOrEqual(1000);

  const scheduledMinutes = new Map<string, number>();
  for (const s of preview.sessions) {
    const mins = (s.endsAt.getTime() - s.startsAt.getTime()) / 60000;
    scheduledMinutes.set(s.taskId, (scheduledMinutes.get(s.taskId) ?? 0) + mins);
  }
  const unallocMap = new Map(preview.unallocated.map((u) => [u.taskId, u.minutes]));
  for (const t of tasks) {
    expect((scheduledMinutes.get(t.id) ?? 0) + (unallocMap.get(t.id) ?? 0)).toBe(
      t.remainingMinutes,
    );
  }
});
