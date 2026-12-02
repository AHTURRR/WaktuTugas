import {
  PlannerSnapshot,
  SchedulePreview,
  Task,
  TimeWindow,
  createPlannerSnapshot,
} from './models';
import { buildPreview, expandWindows } from './schedule';
import {
  addMinutes,
  dateKeyToUtcMidnightWib,
  minutesBetween,
} from './time';

export interface TaskImpact {
  readonly task: Task;
  readonly beforeMinutes: number;
  readonly afterMinutes: number;
  readonly minuteDelta: number;
  readonly timingsShifted: boolean;
  readonly hasChange: boolean;
}

export interface CapacitySimulationResult {
  readonly candidateWindow: TimeWindow;
  readonly candidateDurationMinutes: number;
  readonly effectiveCapacityAddedMinutes: number;
  readonly isCollidingWithBusy: boolean;
  readonly collidingMinutes: number;
  readonly isPastDeadline: boolean;
  readonly beforeUnallocatedMinutes: number;
  readonly afterUnallocatedMinutes: number;
  readonly shortfallReduction: number;
  readonly isFullyResolved: boolean;
  readonly isPartiallyResolved: boolean;
  readonly hasNoEffectOnShortfall: boolean;
  readonly simulatedPreview: SchedulePreview;
  readonly otherTasksImpact: readonly TaskImpact[];
}

export function simulateCapacityAddition(params: {
  snapshot: PlannerSnapshot;
  now: Date;
  targetTask: Task;
  candidateWindow: TimeWindow;
  baselinePreview?: SchedulePreview | null;
}): CapacitySimulationResult {
  const { snapshot, now, targetTask, candidateWindow } = params;
  const basePreview = params.baselinePreview ?? buildPreview(snapshot, now);

  const simulatedSnapshot = createPlannerSnapshot({
    revision: snapshot.revision,
    tasks: snapshot.tasks,
    timeWindows: [...snapshot.timeWindows, candidateWindow],
    activities: snapshot.activities,
    sessions: snapshot.sessions,
  });

  const candidateDuration =
    candidateWindow.endMinute - candidateWindow.startMinute;
  const baseWindows = expandWindows(snapshot, now);
  const simulatedWindows = expandWindows(simulatedSnapshot, now);

  const baseAvail = baseWindows.reduce((sum, i) => sum + i.minutes, 0);
  const simAvail = simulatedWindows.reduce((sum, i) => sum + i.minutes, 0);

  const effectiveAdded = Math.max(
    0,
    Math.min(candidateDuration, simAvail - baseAvail),
  );
  const collidingMinutes = candidateDuration - effectiveAdded;
  const isCollidingWithBusy = collidingMinutes > 0;

  const simulatedPreview = buildPreview(simulatedSnapshot, now);

  let isPastDeadline = false;
  if (candidateWindow.date !== null) {
    const slotStartUtc = addMinutes(
      dateKeyToUtcMidnightWib(candidateWindow.date),
      candidateWindow.startMinute,
    );
    if (slotStartUtc.getTime() >= targetTask.deadlineAt.getTime()) {
      isPastDeadline = true;
    }
  }

  const beforeUnallocated =
    basePreview.unallocated.find(
      (u) =>
        u.taskId === targetTask.id && u.reason === 'insufficient_capacity',
    )?.minutes ?? 0;

  const afterUnallocated =
    simulatedPreview.unallocated.find(
      (u) =>
        u.taskId === targetTask.id && u.reason === 'insufficient_capacity',
    )?.minutes ?? 0;

  const otherImpacts: TaskImpact[] = [];
  for (const task of snapshot.tasks) {
    if (task.id === targetTask.id) continue;
    const beforeSessions = basePreview.sessions.filter(
      (s) => s.taskId === task.id,
    );
    const afterSessions = simulatedPreview.sessions.filter(
      (s) => s.taskId === task.id,
    );
    const beforeMinutes = beforeSessions.reduce(
      (sum, s) => sum + minutesBetween(s.startsAt, s.endsAt),
      0,
    );
    const afterMinutes = afterSessions.reduce(
      (sum, s) => sum + minutesBetween(s.startsAt, s.endsAt),
      0,
    );
    let timingsShifted = beforeSessions.length !== afterSessions.length;
    if (!timingsShifted) {
      for (let i = 0; i < beforeSessions.length; i++) {
        if (
          beforeSessions[i].startsAt.getTime() !==
            afterSessions[i].startsAt.getTime() ||
          beforeSessions[i].endsAt.getTime() !==
            afterSessions[i].endsAt.getTime()
        ) {
          timingsShifted = true;
          break;
        }
      }
    }
    const minuteDelta = afterMinutes - beforeMinutes;
    const hasChange = minuteDelta !== 0 || timingsShifted;
    if (hasChange) {
      otherImpacts.push({
        task,
        beforeMinutes,
        afterMinutes,
        minuteDelta,
        timingsShifted,
        hasChange,
      });
    }
  }

  return {
    candidateWindow,
    candidateDurationMinutes: candidateDuration,
    effectiveCapacityAddedMinutes: effectiveAdded,
    isCollidingWithBusy,
    collidingMinutes,
    isPastDeadline,
    beforeUnallocatedMinutes: beforeUnallocated,
    afterUnallocatedMinutes: afterUnallocated,
    shortfallReduction: beforeUnallocated - afterUnallocated,
    isFullyResolved: afterUnallocated === 0,
    isPartiallyResolved:
      afterUnallocated > 0 && afterUnallocated < beforeUnallocated,
    hasNoEffectOnShortfall: afterUnallocated >= beforeUnallocated,
    simulatedPreview,
    otherTasksImpact: otherImpacts,
  };
}
