import { PlannerSnapshot, SchedulePreview, Task } from './models';
import { expandWindows } from './schedule';
import {
  addMinutes,
  ceilMinute,
  minutesBetween,
  toWibParts,
  wibDateKey,
  wibDateToUtc,
} from './time';

export type TimelineBlockKind =
  | 'freeWindow'
  | 'activity'
  | 'plannedSession'
  | 'completedSession'
  | 'missedSession'
  | 'proposedSession';

export interface TimelineBlock {
  readonly kind: TimelineBlockKind;
  readonly startsAt: Date;
  readonly endsAt: Date;
  readonly minutes: number;
  readonly label: string;
  readonly sessionId: string | null;
  readonly taskId: string | null;
  readonly activityId?: string | null;
}

export interface DayTimelineSummary {
  readonly dateUtc: Date;
  readonly dateKey: string;
  readonly availableMinutes: number;
  readonly allocatedMinutes: number;
  readonly freeRemainingMinutes: number;
  readonly utilizationRatio: number;
  readonly sessionCount: number;
  readonly blocks: readonly TimelineBlock[];
  readonly deadlines: readonly Task[];
}

export interface ScheduleTimelineModel {
  readonly isPreviewMode: boolean;
  readonly totalAvailableMinutes: number;
  readonly totalAllocatedMinutes: number;
  readonly totalShortfallMinutes: number;
  readonly totalFreeRemainingMinutes: number;
  readonly utilizationRatio: number;
  readonly days: readonly DayTimelineSummary[];
}

export function buildScheduleTimeline(params: {
  snapshot: PlannerSnapshot;
  now: Date;
  preview?: SchedulePreview | null;
}): ScheduleTimelineModel {
  const { snapshot, now } = params;
  const preview = params.preview ?? null;
  const usePreview = preview !== null;
  const today = toWibParts(now);
  const available = expandWindows(snapshot, now);
  const taskById = new Map(snapshot.tasks.map((t) => [t.id, t]));

  const days: DayTimelineSummary[] = [];
  let totalAvail = 0;
  let totalAlloc = 0;

  for (let offset = 0; offset < 14; offset++) {
    const dayStartUtc = wibDateToUtc(today.year, today.month, today.day + offset);
    const dayEndUtc = wibDateToUtc(
      today.year,
      today.month,
      today.day + offset + 1,
    );
    const key = wibDateKey(dayStartUtc);
    const dayParts = toWibParts(dayStartUtc);

    const blocks: TimelineBlock[] = [];
    let dayAvail = 0;
    let dayAlloc = 0;

    for (const act of snapshot.activities) {
      if (act.date !== key && act.weekday !== dayParts.weekday) {
        continue;
      }
      const actStart = addMinutes(dayStartUtc, act.startMinute);
      const actEnd = addMinutes(dayStartUtc, act.endMinute);
      const mins = minutesBetween(actStart, actEnd);
      if (mins > 0) {
        const fallbackLabel =
          act.kind === 'routine'
            ? 'Kegiatan rutin'
            : act.kind === 'blocked'
              ? 'Waktu ditutup'
              : 'Acara';
        blocks.push({
          kind: 'activity',
          startsAt: actStart,
          endsAt: actEnd,
          minutes: mins,
          label: act.label.trim() || fallbackLabel,
          sessionId: null,
          taskId: null,
          activityId: act.id,
        });
      }
    }

    for (const slot of available) {
      if (
        slot.start.getTime() >= dayEndUtc.getTime() ||
        slot.end.getTime() <= dayStartUtc.getTime()
      ) {
        continue;
      }
      const cs =
        slot.start.getTime() < dayStartUtc.getTime() ? dayStartUtc : slot.start;
      const ce =
        slot.end.getTime() > dayEndUtc.getTime() ? dayEndUtc : slot.end;
      const mins = minutesBetween(cs, ce);
      if (mins > 0) {
        dayAvail += mins;
        blocks.push({
          kind: 'freeWindow',
          startsAt: cs,
          endsAt: ce,
          minutes: mins,
          label: 'Waktu luang tersedia',
          sessionId: null,
          taskId: null,
        });
      }
    }

    if (usePreview) {
      for (const s of preview.sessions) {
        if (
          s.startsAt.getTime() >= dayEndUtc.getTime() ||
          s.endsAt.getTime() <= dayStartUtc.getTime()
        ) {
          continue;
        }
        const cs =
          s.startsAt.getTime() < dayStartUtc.getTime() ? dayStartUtc : s.startsAt;
        const ce =
          s.endsAt.getTime() > dayEndUtc.getTime() ? dayEndUtc : s.endsAt;
        const mins = minutesBetween(cs, ce);
        if (mins > 0) {
          dayAlloc += mins;
          blocks.push({
            kind: 'proposedSession',
            startsAt: cs,
            endsAt: ce,
            minutes: mins,
            label: taskById.get(s.taskId)?.title ?? s.taskId,
            sessionId: null,
            taskId: s.taskId,
          });
        }
      }
    } else {
      for (const s of snapshot.sessions) {
        if (s.status === 'cancelled') continue;
        if (
          s.startsAt.getTime() >= dayEndUtc.getTime() ||
          s.endsAt.getTime() <= dayStartUtc.getTime()
        ) {
          continue;
        }
        const cs =
          s.startsAt.getTime() < dayStartUtc.getTime() ? dayStartUtc : s.startsAt;
        const ce =
          s.endsAt.getTime() > dayEndUtc.getTime() ? dayEndUtc : s.endsAt;
        const mins = minutesBetween(cs, ce);
        if (mins > 0) {
          dayAlloc += mins;
          // Bila sesi hari ini sudah berjalan sebagian sebelum `ceilMinute(now)`,
          // `expandWindows` memotong kapasitas luang mulai `ceilMinute(now)` sehingga
          // `dayAvail` bisa tampak lebih kecil 1+ menit (mis. 120/119 mnt). Pulihkan
          // menit sesi yang sudah terpotong agar kapasitas efektif hari tetap konsisten.
          const availStart = ceilMinute(now);
          if (cs.getTime() < availStart.getTime()) {
            const elapsedEnd =
              ce.getTime() < availStart.getTime() ? ce : availStart;
            const elapsedMins = minutesBetween(cs, elapsedEnd);
            if (elapsedMins > 0) {
              dayAvail += elapsedMins;
            }
          }
          const kind: TimelineBlockKind =
            s.status === 'completed'
              ? 'completedSession'
              : s.status === 'missed'
                ? 'missedSession'
                : 'plannedSession';
          blocks.push({
            kind,
            startsAt: cs,
            endsAt: ce,
            minutes: mins,
            label: taskById.get(s.taskId)?.title ?? s.taskId,
            sessionId: s.id,
            taskId: s.taskId,
          });
        }
      }
    }

    blocks.sort((a, b) => {
      const cmp = a.startsAt.getTime() - b.startsAt.getTime();
      if (cmp !== 0) return cmp;
      if (a.kind === 'freeWindow' && b.kind !== 'freeWindow') return 1;
      if (a.kind !== 'freeWindow' && b.kind === 'freeWindow') return -1;
      return 0;
    });

    const deadlines = snapshot.tasks
      .filter(
        (t) =>
          t.remainingMinutes > 0 &&
          t.deadlineAt.getTime() >= dayStartUtc.getTime() &&
          t.deadlineAt.getTime() < dayEndUtc.getTime(),
      )
      .sort((a, b) => a.deadlineAt.getTime() - b.deadlineAt.getTime());

    totalAvail += dayAvail;
    totalAlloc += dayAlloc;
    const utilizationRatio =
      dayAvail <= 0
        ? dayAlloc > 0
          ? 1.0
          : 0.0
        : Math.min(1.0, Math.max(0.0, dayAlloc / dayAvail));

    days.push({
      dateUtc: dayStartUtc,
      dateKey: key,
      availableMinutes: dayAvail,
      allocatedMinutes: dayAlloc,
      freeRemainingMinutes: dayAvail > dayAlloc ? dayAvail - dayAlloc : 0,
      utilizationRatio,
      sessionCount: blocks.filter(
        (b) => b.kind !== 'freeWindow' && b.kind !== 'activity',
      ).length,
      blocks,
      deadlines,
    });
  }

  const shortfall = usePreview
    ? preview.unallocated.reduce((sum, u) => sum + u.minutes, 0)
    : 0;

  const totalUtilization =
    totalAvail <= 0
      ? totalAlloc > 0
        ? 1.0
        : 0.0
      : Math.min(1.0, Math.max(0.0, totalAlloc / totalAvail));

  return {
    isPreviewMode: usePreview,
    totalAvailableMinutes: totalAvail,
    totalAllocatedMinutes: totalAlloc,
    totalShortfallMinutes: shortfall,
    totalFreeRemainingMinutes:
      totalAvail > totalAlloc ? totalAvail - totalAlloc : 0,
    utilizationRatio: totalUtilization,
    days,
  };
}
