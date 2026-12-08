import { Activity, PlannerSnapshot, createActivity } from './models';
import { PacingConfig, buildPreview } from './schedule';
import { toWibParts, wibDateKey } from './time';

export const ZERO_GUILT_REST_LABEL = 'Rehat — Hari ini lagi berat';

export interface ZeroGuiltShiftSummary {
  readonly todayDateKey: string;
  readonly restStartMinute: number;
  readonly todayPlannedCount: number;
  readonly nextScheduledSessions: number;
  readonly shortfallMinutes: number;
  readonly affectedShortfallTasks: number;
  readonly nextStartAt: Date | null;
}

export function buildRestRemainderActivity(
  now: Date,
  id: string,
): Activity {
  const parts = toWibParts(now);
  const startMinute = Math.min(1439, Math.max(0, parts.hour * 60 + parts.minute));
  return createActivity({
    id,
    kind: 'blocked',
    label: ZERO_GUILT_REST_LABEL,
    date: wibDateKey(now),
    startMinute,
    endMinute: 1440,
  });
}

export function simulateZeroGuiltShift(params: {
  snapshot: PlannerSnapshot;
  now: Date;
  pacing?: PacingConfig | null;
}): ZeroGuiltShiftSummary {
  const { snapshot, now, pacing = null } = params;
  const todayKey = wibDateKey(now);
  const parts = toWibParts(now);
  const restStartMinute = Math.min(
    1439,
    Math.max(0, parts.hour * 60 + parts.minute),
  );

  const todayPlannedCount = snapshot.sessions.filter(
    (s) =>
      s.status === 'planned' &&
      s.startsAt.getTime() > now.getTime() &&
      wibDateKey(s.startsAt) === todayKey,
  ).length;

  const restAct = buildRestRemainderActivity(now, `sim-rest-${todayKey}`);
  const simulatedSnapshot: PlannerSnapshot = {
    ...snapshot,
    activities: [...snapshot.activities, restAct],
    sessions: snapshot.sessions.filter(
      (s) => !(s.status === 'planned' && s.startsAt.getTime() <= now.getTime()),
    ),
  };

  const preview = buildPreview(simulatedSnapshot, now, { pacing });
  const shortfallMinutes = preview.unallocated.reduce(
    (sum, u) => sum + u.minutes,
    0,
  );
  const affectedShortfallTasks = new Set(
    preview.unallocated.map((u) => u.taskId),
  ).size;

  const sortedSessions = [...preview.sessions].sort(
    (a, b) => a.startsAt.getTime() - b.startsAt.getTime(),
  );

  return {
    todayDateKey: todayKey,
    restStartMinute,
    todayPlannedCount,
    nextScheduledSessions: preview.sessions.length,
    shortfallMinutes,
    affectedShortfallTasks,
    nextStartAt: sortedSessions[0]?.startsAt ?? null,
  };
}
