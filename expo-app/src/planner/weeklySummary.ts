import { PlannerSnapshot } from './models';
import { minutesBetween, toWibParts, wibDateToUtc } from './time';

export interface WeeklySummary {
  readonly weekStart: Date;
  readonly weekEnd: Date;
  readonly lastDayInclusive: Date;
  readonly scheduledMinutes: number;
  readonly plannedCount: number;
  readonly completedCount: number;
  readonly missedCount: number;
  readonly cancelledCount: number;
  readonly measuredFocusMinutes: number | null;
  readonly isEmpty: boolean;
}

export function wibWeekBounds(now: Date): { start: Date; end: Date } {
  const local = toWibParts(now);
  const monday = wibDateToUtc(
    local.year,
    local.month,
    local.day - (local.weekday - 1),
  );
  const nextMonday = wibDateToUtc(
    local.year,
    local.month,
    local.day - (local.weekday - 1) + 7,
  );
  return { start: monday, end: nextMonday };
}

export function buildWeeklySummary(
  snapshot: PlannerSnapshot,
  now: Date,
): WeeklySummary {
  const { start, end } = wibWeekBounds(now);
  let minutes = 0;
  let planned = 0;
  let completed = 0;
  let missed = 0;
  let cancelled = 0;

  for (const s of snapshot.sessions) {
    const a = s.startsAt;
    const b = s.endsAt;
    if (a.getTime() >= end.getTime() || b.getTime() <= start.getTime()) {
      continue;
    }
    switch (s.status) {
      case 'planned':
        planned++;
        break;
      case 'completed':
        completed++;
        break;
      case 'missed':
        missed++;
        break;
      case 'cancelled':
        cancelled++;
        continue;
    }
    const clipStart = a.getTime() < start.getTime() ? start : a;
    const clipEnd = b.getTime() > end.getTime() ? end : b;
    minutes += minutesBetween(clipStart, clipEnd);
  }

  return {
    weekStart: start,
    weekEnd: end,
    lastDayInclusive: new Date(end.getTime() - 24 * 60 * 60 * 1000),
    scheduledMinutes: minutes,
    plannedCount: planned,
    completedCount: completed,
    missedCount: missed,
    cancelledCount: cancelled,
    measuredFocusMinutes: null,
    isEmpty: planned + completed + missed + cancelled === 0,
  };
}
