import {
  EstimationCalibration,
  FocusHistoryRecord,
  calibrateEstimation,
} from './estimationCalibration';
import { PlannerSnapshot } from './models';
import { minutesBetween, toWibParts, wibDateToUtc } from './time';

export interface CourseFocusStat {
  readonly courseLabel: string;
  readonly focusMinutes: number;
  readonly completedSessions: number;
  readonly realityFactor: number | null;
}

export interface StudyInsightsReport {
  readonly totalCompletedSessions: number;
  readonly totalMissedSessions: number;
  readonly totalCompletedMinutes: number;
  readonly activeDaysLast14: number;
  readonly completionRatePercent: number | null;
  readonly courseStats: readonly CourseFocusStat[];
  readonly overallCalibration: EstimationCalibration | null;
  readonly isEmpty: boolean;
}

export function computeStudyInsights(
  snapshot: PlannerSnapshot,
  focusHistory: readonly FocusHistoryRecord[],
  now: Date,
): StudyInsightsReport {
  const taskById = new Map(snapshot.tasks.map((t) => [t.id, t]));
  const recordBySession = new Map(focusHistory.map((r) => [r.sessionId, r]));

  const todayWib = toWibParts(now);
  const cutoff14 = wibDateToUtc(todayWib.year, todayWib.month, todayWib.day - 13);
  const maxStamp = now.getTime() + 24 * 60 * 60 * 1000;

  let completedCount = 0;
  let missedCount = 0;
  let totalMinutes = 0;
  const activeDayKeys = new Set<string>();
  const minutesByCourse = new Map<string, number>();
  const sessionsByCourse = new Map<string, number>();
  const rawCourseByLabel = new Map<string, string | null>();

  for (const session of snapshot.sessions) {
    if (session.status === 'missed') {
      missedCount++;
      continue;
    }
    if (session.status !== 'completed') continue;

    completedCount++;
    const plannedMinutes = minutesBetween(session.startsAt, session.endsAt);
    const rec = recordBySession.get(session.id);
    const effectiveMinutes =
      session.measuredFocusMinutes !== null && session.measuredFocusMinutes > 0
        ? session.measuredFocusMinutes
        : rec && rec.actualMinutes > 0
          ? rec.actualMinutes
          : plannedMinutes;
    totalMinutes += effectiveMinutes;

    const stamp = session.closedAt ?? session.startsAt;
    if (stamp.getTime() >= cutoff14.getTime() && stamp.getTime() <= maxStamp) {
      const w = toWibParts(stamp);
      activeDayKeys.add(`${w.year}-${w.month}-${w.day}`);
    }

    const rawCourse = taskById.get(session.taskId)?.course?.trim() ?? null;
    const label = !rawCourse ? 'Tanpa mata kuliah' : rawCourse;
    minutesByCourse.set(label, (minutesByCourse.get(label) ?? 0) + effectiveMinutes);
    sessionsByCourse.set(label, (sessionsByCourse.get(label) ?? 0) + 1);
    rawCourseByLabel.set(label, rawCourse || null);
  }

  const overallCal = calibrateEstimation({
    records: focusHistory,
    snapshot,
  });

  const courseStats: CourseFocusStat[] = [];
  for (const [label, mins] of minutesByCourse.entries()) {
    const rawCourse = rawCourseByLabel.get(label) ?? null;
    let courseFactor: number | null = null;
    if (rawCourse !== null) {
      const cal = calibrateEstimation({
        records: focusHistory,
        snapshot,
        course: rawCourse,
      });
      if (cal && cal.courseLabel !== null) {
        courseFactor = cal.realityFactor;
      }
    }
    courseStats.push({
      courseLabel: label,
      focusMinutes: mins,
      completedSessions: sessionsByCourse.get(label) ?? 0,
      realityFactor: courseFactor,
    });
  }

  courseStats.sort((a, b) => {
    const cmp = b.focusMinutes - a.focusMinutes;
    return cmp !== 0 ? cmp : a.courseLabel.localeCompare(b.courseLabel);
  });

  const closedTotal = completedCount + missedCount;
  const rate =
    closedTotal === 0 ? null : Math.round((completedCount * 100) / closedTotal);

  return {
    totalCompletedSessions: completedCount,
    totalMissedSessions: missedCount,
    totalCompletedMinutes: totalMinutes,
    activeDaysLast14: activeDayKeys.size,
    completionRatePercent: rate,
    courseStats,
    overallCalibration: overallCal,
    isEmpty: completedCount === 0 && missedCount === 0,
  };
}
