import { subtractIntervals } from './intervals';
import {
  FOCUS_MODE_META,
  PlannerSnapshot,
  ProposedSession,
  SchedulePreview,
  TimeInterval,
  TimeWindow,
  Unallocated,
  createInterval,
  createProposedSession,
  createSchedulePreview,
  createUnallocated,
} from './models';
import {
  addMinutes,
  ceilMinute,
  horizonEnd,
  minutesBetween,
  pad2,
  pad4,
  toWibParts,
  wibDateToUtc,
} from './time';

export interface PacingConfig {
  readonly id: '60_10' | '90_15';
  readonly maxBlockMinutes: number;
  readonly breakMinutes: number;
  readonly label: string;
}

export const PACING_BALANCED_60_10: PacingConfig = Object.freeze({
  id: '60_10',
  maxBlockMinutes: 60,
  breakMinutes: 10,
  label: '60 mnt fokus + 10 mnt rehat',
});

export const PACING_DEEP_90_15: PacingConfig = Object.freeze({
  id: '90_15',
  maxBlockMinutes: 90,
  breakMinutes: 15,
  label: '90 mnt fokus + 15 mnt rehat',
});

export function pacingFromId(value: string | null | undefined): PacingConfig | null {
  if (value === '60_10') return PACING_BALANCED_60_10;
  if (value === '90_15') return PACING_DEEP_90_15;
  return null;
}

export function expandTimeWindows(
  windows: readonly TimeWindow[],
  now: Date,
  startFloor = ceilMinute(now),
  endLimit = horizonEnd(now),
): TimeInterval[] {
  const today = toWibParts(now);
  const result: TimeInterval[] = [];
  for (let offset = 0; offset < 14; offset++) {
    const dayStartUtc = wibDateToUtc(today.year, today.month, today.day + offset);
    const dayParts = toWibParts(dayStartUtc);
    const dateKey = `${pad4(dayParts.year)}-${pad2(dayParts.month)}-${pad2(dayParts.day)}`;
    for (const window of windows) {
      if (window.date !== dateKey && window.weekday !== dayParts.weekday) {
        continue;
      }
      const a = addMinutes(dayStartUtc, window.startMinute);
      const b = addMinutes(dayStartUtc, window.endMinute);
      const clippedStart = a.getTime() < startFloor.getTime() ? startFloor : a;
      const clippedEnd = b.getTime() > endLimit.getTime() ? endLimit : b;
      if (clippedEnd.getTime() > clippedStart.getTime()) {
        result.push(createInterval(clippedStart, clippedEnd));
      }
    }
  }
  return result;
}

export function expandWindows(
  input: PlannerSnapshot,
  now: Date,
): TimeInterval[] {
  const start = ceilMinute(now);
  const end = horizonEnd(now);
  const busy = expandTimeWindows(input.activities, now, start, end);
  for (const session of input.sessions) {
    if (session.status === 'completed') {
      busy.push(createInterval(session.startsAt, session.endsAt));
    }
  }
  return subtractIntervals(
    expandTimeWindows(input.timeWindows, now, start, end),
    busy,
  );
}

export function buildPreview(
  snapshot: PlannerSnapshot,
  now: Date,
  options?: {
    prioritizedTaskId?: string | null;
    pacing?: PacingConfig | null;
  },
): SchedulePreview {
  const hasStartedPlanned = snapshot.sessions.some(
    (s) => s.status === 'planned' && s.startsAt.getTime() <= now.getTime(),
  );
  if (hasStartedPlanned) {
    throw new Error(
      'Tutup progres sesi yang sudah mulai sebelum menyusun ulang.',
    );
  }

  const prioritizedTaskId = options?.prioritizedTaskId ?? null;
  const pacing = options?.pacing ?? null;

  const start = ceilMinute(now);
  const end = horizonEnd(now);
  let available = expandWindows(snapshot, now);

  const tasks = snapshot.tasks
    .filter((t) => t.remainingMinutes > 0)
    .sort((a, b) => {
      if (prioritizedTaskId !== null) {
        if (a.id === prioritizedTaskId && b.id !== prioritizedTaskId) return -1;
        if (b.id === prioritizedTaskId && a.id !== prioritizedTaskId) return 1;
      }
      let result = a.deadlineAt.getTime() - b.deadlineAt.getTime();
      if (result === 0) {
        result = a.createdAt.getTime() - b.createdAt.getTime();
      }
      if (result === 0) {
        result = a.id.localeCompare(b.id);
      }
      return result;
    });

  const sessions: ProposedSession[] = [];
  const unallocated: Unallocated[] = [];

  for (const task of tasks) {
    let remaining = task.remainingMinutes;
    const unused: TimeInterval[] = [];
    const deepMin = FOCUS_MODE_META.deep.minSlotMinutes;

    for (const slot of available) {
      let cursor = slot.start;
      const limit =
        slot.end.getTime() < task.deadlineAt.getTime()
          ? slot.end
          : task.deadlineAt;

      while (remaining > 0 && cursor.getTime() < limit.getTime()) {
        const slotMinutes = minutesBetween(cursor, limit);
        if (slotMinutes <= 0) break;
        if (
          task.focusMode === 'deep' &&
          remaining >= deepMin &&
          slotMinutes < deepMin
        ) {
          break;
        }
        const cap =
          pacing === null
            ? slotMinutes
            : Math.min(slotMinutes, pacing.maxBlockMinutes);
        const minutes = Math.min(remaining, cap);
        if (minutes <= 0) break;
        const finish = addMinutes(cursor, minutes);
        sessions.push(
          createProposedSession({
            taskId: task.id,
            startsAt: cursor,
            endsAt: finish,
          }),
        );
        remaining -= minutes;
        if (
          pacing !== null &&
          pacing.breakMinutes > 0 &&
          minutes === pacing.maxBlockMinutes
        ) {
          const afterBreak = addMinutes(finish, pacing.breakMinutes);
          cursor =
            afterBreak.getTime() < slot.end.getTime() ? afterBreak : slot.end;
        } else {
          cursor = finish;
        }
      }
      if (cursor.getTime() < slot.end.getTime()) {
        unused.push(createInterval(cursor, slot.end));
      }
    }

    available = unused;

    if (remaining > 0) {
      unallocated.push(
        createUnallocated({
          taskId: task.id,
          minutes: remaining,
          reason:
            task.deadlineAt.getTime() <= now.getTime()
              ? 'past_deadline'
              : task.deadlineAt.getTime() > end.getTime()
                ? 'outside_horizon'
                : 'insufficient_capacity',
        }),
      );
    }
  }

  return createSchedulePreview({
    inputRevision: snapshot.revision,
    generatedAt: now,
    windowStart: start,
    windowEnd: end,
    sessions,
    unallocated,
  });
}

export function findInvalidPlannedSessionIds(
  snapshot: PlannerSnapshot,
  now: Date,
): string[] {
  const available = expandWindows(snapshot, now);
  const taskById = new Map(snapshot.tasks.map((t) => [t.id, t]));
  const totals = new Map<string, number>();
  const invalid: string[] = [];

  for (const s of snapshot.sessions) {
    if (s.status !== 'planned' || s.startsAt.getTime() <= now.getTime()) {
      continue;
    }
    const task = taskById.get(s.taskId);
    if (!task) {
      invalid.push(s.id);
      continue;
    }
    const dur = minutesBetween(s.startsAt, s.endsAt);
    const nextTotal = (totals.get(s.taskId) ?? 0) + dur;
    totals.set(s.taskId, nextTotal);

    const fitsInAvailable = available.some(
      (slot) =>
        slot.start.getTime() <= s.startsAt.getTime() &&
        slot.end.getTime() >= s.endsAt.getTime(),
    );
    if (
      s.endsAt.getTime() > task.deadlineAt.getTime() ||
      nextTotal > task.remainingMinutes ||
      !fitsInAvailable
    ) {
      invalid.push(s.id);
    }
  }
  return invalid;
}
