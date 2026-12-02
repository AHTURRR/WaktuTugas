import { PlannerSession, PlannerSnapshot } from './models';
import { minutesBetween } from './time';

export interface FocusHistoryRecord {
  readonly sessionId: string;
  readonly taskId: string;
  readonly course: string | null;
  readonly actualMinutes: number;
  readonly remainingBefore: number;
  readonly remainingAfter: number;
  readonly recordedAtUtc: Date;
}

export function reducedMinutesOf(record: FocusHistoryRecord): number {
  return record.remainingBefore > record.remainingAfter
    ? record.remainingBefore - record.remainingAfter
    : 0;
}

export function focusHistoryToJson(r: FocusHistoryRecord): Record<string, unknown> {
  return {
    session_id: r.sessionId,
    task_id: r.taskId,
    course: r.course,
    actual_minutes: r.actualMinutes,
    remaining_before: r.remainingBefore,
    remaining_after: r.remainingAfter,
    recorded_at_utc: r.recordedAtUtc.toISOString(),
  };
}

export function focusHistoryFromJson(j: Record<string, unknown>): FocusHistoryRecord {
  return {
    sessionId: String(j.session_id),
    taskId: String(j.task_id),
    course: typeof j.course === 'string' ? j.course : null,
    actualMinutes: Number(j.actual_minutes),
    remainingBefore: Number(j.remaining_before),
    remainingAfter: Number(j.remaining_after),
    recordedAtUtc: new Date(String(j.recorded_at_utc)),
  };
}

export interface EstimationCalibration {
  readonly courseLabel: string | null;
  readonly sampleCount: number;
  readonly realityFactor: number;
  readonly totalActualMinutes: number;
  readonly totalReducedMinutes: number;
  readonly isUnderestimating: boolean;
  readonly isOverestimating: boolean;
}

export function suggestCapacityMinutes(
  calibration: EstimationCalibration,
  userEstimate: number,
): number {
  if (userEstimate <= 0) return 0;
  const raw = Math.round(userEstimate * calibration.realityFactor);
  const rounded = Math.floor((raw + 2) / 5) * 5;
  return rounded < 5 ? 5 : rounded;
}

export function calibrateEstimation(params: {
  records: readonly FocusHistoryRecord[];
  snapshot?: PlannerSnapshot | null;
  course?: string | null;
}): EstimationCalibration | null {
  const normalizedCourse = params.course?.trim().toLowerCase() ?? null;
  const allSamples: { course: string | null; actual: number; reduced: number }[] = [];

  for (const r of params.records) {
    const reduced = reducedMinutesOf(r);
    if (r.actualMinutes > 0 && reduced > 0) {
      allSamples.push({
        course: r.course?.trim() || null,
        actual: r.actualMinutes,
        reduced,
      });
    }
  }

  if (allSamples.length === 0 && params.snapshot) {
    const taskById = new Map(params.snapshot.tasks.map((t) => [t.id, t]));
    const byTask = new Map<string, PlannerSession[]>();
    for (const s of params.snapshot.sessions) {
      if (s.status === 'completed' && s.remainingAfter !== null) {
        const list = byTask.get(s.taskId) ?? [];
        list.push(s);
        byTask.set(s.taskId, list);
      }
    }
    for (const [taskId, list] of byTask.entries()) {
      list.sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
      const task = taskById.get(taskId);
      for (let i = 1; i < list.length; i++) {
        const prev = list[i - 1];
        const curr = list[i];
        const reduced = (prev.remainingAfter ?? 0) - (curr.remainingAfter ?? 0);
        const actual =
          curr.measuredFocusMinutes !== null && curr.measuredFocusMinutes > 0
            ? curr.measuredFocusMinutes
            : minutesBetween(curr.startsAt, curr.endsAt);
        if (actual > 0 && reduced > 0) {
          allSamples.push({
            course: task?.course?.trim() || null,
            actual,
            reduced,
          });
        }
      }
    }
  }

  if (allSamples.length === 0) return null;

  let filtered = allSamples;
  let label: string | null = null;
  if (normalizedCourse && normalizedCourse.length > 0) {
    const matches = allSamples.filter(
      (s) => s.course?.toLowerCase() === normalizedCourse,
    );
    if (matches.length > 0) {
      filtered = matches;
      label = params.course!.trim();
    }
  }

  const totalActual = filtered.reduce((sum, s) => sum + s.actual, 0);
  const totalReduced = filtered.reduce((sum, s) => sum + s.reduced, 0);
  if (totalReduced <= 0) return null;

  const clamped = Math.min(3.0, Math.max(0.5, totalActual / totalReduced));
  return {
    courseLabel: label,
    sampleCount: filtered.length,
    realityFactor: clamped,
    totalActualMinutes: totalActual,
    totalReducedMinutes: totalReduced,
    isUnderestimating: clamped > 1.1,
    isOverestimating: clamped < 0.9,
  };
}
