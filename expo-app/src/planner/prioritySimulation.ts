import { TaskImpact } from './capacitySimulation';
import { PlannerSnapshot, SchedulePreview, Task } from './models';
import { buildPreview } from './schedule';
import { minutesBetween } from './time';

export interface PrioritySimulationResult {
  readonly targetTask: Task;
  readonly referenceNow: Date;
  readonly snapshotRevision: number;
  readonly baselinePreview: SchedulePreview;
  readonly prioritizedPreview: SchedulePreview;
  readonly beforeAllocatedMinutes: number;
  readonly afterAllocatedMinutes: number;
  readonly beforeUnallocatedMinutes: number;
  readonly afterUnallocatedMinutes: number;
  readonly gainedMinutes: number;
  readonly hasImprovement: boolean;
  readonly isFullyResolved: boolean;
  readonly otherTasksImpact: readonly TaskImpact[];
  readonly lostTasks: readonly TaskImpact[];
  readonly totalOtherLostMinutes: number;
}

function allocatedMinutesFor(preview: SchedulePreview, taskId: string): number {
  return preview.sessions
    .filter((s) => s.taskId === taskId)
    .reduce((sum, s) => sum + minutesBetween(s.startsAt, s.endsAt), 0);
}

function unallocatedMinutesFor(preview: SchedulePreview, taskId: string): number {
  return preview.unallocated
    .filter((u) => u.taskId === taskId)
    .reduce((sum, u) => sum + u.minutes, 0);
}

export function simulateTaskPriority(params: {
  snapshot: PlannerSnapshot;
  now: Date;
  targetTask: Task;
  baselinePreview?: SchedulePreview | null;
}): PrioritySimulationResult {
  const { snapshot, now, targetTask } = params;
  const baselinePreview = params.baselinePreview ?? buildPreview(snapshot, now);
  const prioritizedPreview = buildPreview(snapshot, now, {
    prioritizedTaskId: targetTask.id,
  });

  const beforeAllocated = allocatedMinutesFor(baselinePreview, targetTask.id);
  const afterAllocated = allocatedMinutesFor(prioritizedPreview, targetTask.id);
  const beforeUnallocated = unallocatedMinutesFor(
    baselinePreview,
    targetTask.id,
  );
  const afterUnallocated = unallocatedMinutesFor(
    prioritizedPreview,
    targetTask.id,
  );

  const otherImpacts: TaskImpact[] = [];
  for (const task of snapshot.tasks) {
    if (task.id === targetTask.id) continue;
    const beforeSessions = baselinePreview.sessions.filter(
      (s) => s.taskId === task.id,
    );
    const afterSessions = prioritizedPreview.sessions.filter(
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
    if (minuteDelta !== 0 || timingsShifted) {
      otherImpacts.push({
        task,
        beforeMinutes,
        afterMinutes,
        minuteDelta,
        timingsShifted,
        hasChange: true,
      });
    }
  }

  const gainedMinutes = afterAllocated - beforeAllocated;
  const lostTasks = otherImpacts.filter((i) => i.minuteDelta < 0);
  const totalOtherLostMinutes = lostTasks.reduce(
    (sum, i) => sum + -i.minuteDelta,
    0,
  );

  return {
    targetTask,
    referenceNow: now,
    snapshotRevision: snapshot.revision,
    baselinePreview,
    prioritizedPreview,
    beforeAllocatedMinutes: beforeAllocated,
    afterAllocatedMinutes: afterAllocated,
    beforeUnallocatedMinutes: beforeUnallocated,
    afterUnallocatedMinutes: afterUnallocated,
    gainedMinutes,
    hasImprovement: gainedMinutes > 0,
    isFullyResolved: beforeUnallocated > 0 && afterUnallocated === 0,
    otherTasksImpact: otherImpacts,
    lostTasks,
    totalOtherLostMinutes,
  };
}
