import { PlannerSnapshot, Task } from './models';
import { expandWindows } from './schedule';
import { horizonEnd, minutesBetween } from './time';

export type CrunchLevel = 'safe' | 'elevated' | 'critical' | 'deficit';

export interface DeadlineCrunchPoint {
  readonly deadlineAt: Date;
  readonly cumulativeDemandMinutes: number;
  readonly cumulativeAvailableMinutes: number;
  readonly densityRatio: number;
  readonly densityPercent: number;
  readonly deficitMinutes: number;
  readonly level: CrunchLevel;
  readonly tasksUpToDeadline: readonly Task[];
}

export interface DeadlineCrunchReport {
  readonly peak: DeadlineCrunchPoint | null;
  readonly milestones: readonly DeadlineCrunchPoint[];
  readonly level: CrunchLevel;
  readonly hasWarning: boolean;
}

export function analyzeDeadlineCrunch(
  snapshot: PlannerSnapshot,
  now: Date,
): DeadlineCrunchReport {
  const end = horizonEnd(now);
  const activeTasks = snapshot.tasks
    .filter(
      (t) =>
        t.remainingMinutes > 0 &&
        t.deadlineAt.getTime() > now.getTime() &&
        t.deadlineAt.getTime() <= end.getTime(),
    )
    .sort((a, b) => a.deadlineAt.getTime() - b.deadlineAt.getTime());

  if (activeTasks.length === 0) {
    return {
      peak: null,
      milestones: [],
      level: 'safe',
      hasWarning: false,
    };
  }

  const availableSlots = expandWindows(snapshot, now);
  const uniqueDeadlines: Date[] = [];
  for (const t of activeTasks) {
    const last = uniqueDeadlines[uniqueDeadlines.length - 1];
    if (!last || last.getTime() !== t.deadlineAt.getTime()) {
      uniqueDeadlines.push(t.deadlineAt);
    }
  }

  const milestones: DeadlineCrunchPoint[] = [];
  for (const deadline of uniqueDeadlines) {
    const tasksUpTo = activeTasks.filter(
      (t) => t.deadlineAt.getTime() <= deadline.getTime(),
    );
    const demand = tasksUpTo.reduce((sum, t) => sum + t.remainingMinutes, 0);

    let availMinutes = 0;
    for (const slot of availableSlots) {
      if (slot.start.getTime() >= deadline.getTime()) continue;
      const limit =
        slot.end.getTime() < deadline.getTime() ? slot.end : deadline;
      const mins = minutesBetween(slot.start, limit);
      if (mins > 0) availMinutes += mins;
    }

    const ratio =
      availMinutes === 0 ? (demand > 0 ? 2.0 : 0.0) : demand / availMinutes;

    const level: CrunchLevel =
      (availMinutes === 0 && demand > 0) || ratio > 1.0
        ? 'deficit'
        : ratio >= 0.8
          ? 'critical'
          : ratio >= 0.65
            ? 'elevated'
            : 'safe';

    milestones.push({
      deadlineAt: deadline,
      cumulativeDemandMinutes: demand,
      cumulativeAvailableMinutes: availMinutes,
      densityRatio: ratio,
      densityPercent: Math.round(ratio * 100),
      deficitMinutes: demand > availMinutes ? demand - availMinutes : 0,
      level,
      tasksUpToDeadline: tasksUpTo,
    });
  }

  let peak: DeadlineCrunchPoint | null = null;
  for (const m of milestones) {
    if (!peak || m.densityRatio > peak.densityRatio) {
      peak = m;
    }
  }
  const level = peak?.level ?? 'safe';
  return {
    peak,
    milestones,
    level,
    hasWarning: level === 'critical' || level === 'deficit',
  };
}
