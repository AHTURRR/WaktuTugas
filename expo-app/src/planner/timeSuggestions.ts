import {
  CapacitySimulationResult,
  simulateCapacityAddition,
} from './capacitySimulation';
import { subtractIntervals } from './intervals';
import {
  PlannerSnapshot,
  SchedulePreview,
  Task,
  TimeInterval,
  TimeWindow,
  createInterval,
  createTimeWindow,
} from './models';
import { buildPreview, expandTimeWindows } from './schedule';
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

export interface TimeSuggestion {
  readonly candidateWindow: TimeWindow;
  readonly startsAt: Date;
  readonly endsAt: Date;
  readonly addedMinutes: number;
  readonly simulation: CapacitySimulationResult;
  readonly harmMinutes: number;
  readonly impactedTaskCount: number;
}

export type EmptySuggestionReason =
  | 'pastOrNearDeadline'
  | 'blockedOrAlreadyAllocated'
  | 'noShortfallReduction';

export interface TimeSuggestionSearchResult {
  readonly suggestions: readonly TimeSuggestion[];
  readonly emptyReason: EmptySuggestionReason | null;
  readonly emptyExplanation: string | null;
  readonly isEmpty: boolean;
}

function compareSuggestions(a: TimeSuggestion, b: TimeSuggestion): number {
  const reductionCmp =
    b.simulation.shortfallReduction - a.simulation.shortfallReduction;
  if (reductionCmp !== 0) return reductionCmp;

  const harmCmp = a.harmMinutes - b.harmMinutes;
  if (harmCmp !== 0) return harmCmp;

  const countCmp = a.impactedTaskCount - b.impactedTaskCount;
  if (countCmp !== 0) return countCmp;

  const durationCmp = a.addedMinutes - b.addedMinutes;
  if (durationCmp !== 0) return durationCmp;

  return a.startsAt.getTime() - b.startsAt.getTime();
}

export function suggestTimeSlots(params: {
  snapshot: PlannerSnapshot;
  now: Date;
  targetTask: Task;
  preferredStartMinute: number;
  preferredEndMinute: number;
  baselinePreview?: SchedulePreview | null;
  maxSuggestions?: number;
}): TimeSuggestionSearchResult {
  const {
    snapshot,
    now,
    targetTask,
    preferredStartMinute,
    preferredEndMinute,
    maxSuggestions = 3,
  } = params;

  if (
    preferredStartMinute < 0 ||
    preferredEndMinute > 1440 ||
    preferredStartMinute >= preferredEndMinute
  ) {
    return {
      suggestions: [],
      emptyReason: 'blockedOrAlreadyAllocated',
      emptyExplanation: 'Rentang jam belajar yang dipilih tidak valid.',
      isEmpty: true,
    };
  }

  const basePreview = params.baselinePreview ?? buildPreview(snapshot, now);
  const beforeShortfall =
    basePreview.unallocated.find(
      (u) =>
        u.taskId === targetTask.id && u.reason === 'insufficient_capacity',
    )?.minutes ?? 0;

  const startFloor = ceilMinute(now);
  const horizon = horizonEnd(now);
  const effectiveDeadline =
    targetTask.deadlineAt.getTime() < horizon.getTime()
      ? targetTask.deadlineAt
      : horizon;

  if (
    beforeShortfall <= 0 ||
    effectiveDeadline.getTime() <= startFloor.getTime()
  ) {
    return {
      suggestions: [],
      emptyReason: 'pastOrNearDeadline',
      emptyExplanation:
        'Tidak ada ruang waktu sebelum tenggat tugas dalam jendela perencanaan 14 hari.',
      isEmpty: true,
    };
  }

  const today = toWibParts(now);
  const busyIntervals: TimeInterval[] = [
    ...expandTimeWindows(snapshot.activities, now, startFloor, horizon),
    ...expandTimeWindows(snapshot.timeWindows, now, startFloor, horizon),
    ...snapshot.sessions
      .filter((s) => s.status === 'completed')
      .map((s) => createInterval(s.startsAt, s.endsAt)),
  ];

  let hadCandidateWindowBeforeDeadline = false;
  let hadFreeInterval = false;
  const rawCandidates: TimeSuggestion[] = [];

  for (let offset = 0; offset < 14; offset++) {
    const dayStartUtc = wibDateToUtc(today.year, today.month, today.day + offset);
    const dp = toWibParts(dayStartUtc);
    const dateStr = `${pad4(dp.year)}-${pad2(dp.month)}-${pad2(dp.day)}`;

    const rawStart = addMinutes(dayStartUtc, preferredStartMinute);
    const rawEnd = addMinutes(dayStartUtc, preferredEndMinute);
    const clippedStart =
      rawStart.getTime() < startFloor.getTime() ? startFloor : rawStart;
    const clippedEnd =
      rawEnd.getTime() > effectiveDeadline.getTime()
        ? effectiveDeadline
        : rawEnd;

    if (clippedEnd.getTime() <= clippedStart.getTime()) continue;
    hadCandidateWindowBeforeDeadline = true;

    const freeSlots = subtractIntervals(
      [createInterval(clippedStart, clippedEnd)],
      busyIntervals,
    );
    if (freeSlots.length === 0) continue;
    hadFreeInterval = true;

    for (const free of freeSlots) {
      const freeStartMin = minutesBetween(dayStartUtc, free.start);
      const freeEndMin = minutesBetween(dayStartUtc, free.end);
      const freeDuration = freeEndMin - freeStartMin;
      if (freeDuration <= 0) continue;

      const lengthsToTry =
        freeDuration > beforeShortfall
          ? [freeDuration, beforeShortfall]
          : [freeDuration];

      let bestForInterval: TimeSuggestion | null = null;
      for (const dur of lengthsToTry) {
        const candEndMin = freeStartMin + dur;
        const candWindow = createTimeWindow({
          id: `suggest-${dateStr}-${freeStartMin}-${candEndMin}`,
          date: dateStr,
          startMinute: freeStartMin,
          endMinute: candEndMin,
        });
        const sim = simulateCapacityAddition({
          snapshot,
          now,
          targetTask,
          candidateWindow: candWindow,
          baselinePreview: basePreview,
        });
        if (sim.shortfallReduction <= 0) continue;

        const harmMinutes = sim.otherTasksImpact
          .filter((i) => i.minuteDelta < 0)
          .reduce((sum, i) => sum + -i.minuteDelta, 0);

        const suggestion: TimeSuggestion = {
          candidateWindow: candWindow,
          startsAt: free.start,
          endsAt: addMinutes(free.start, dur),
          addedMinutes: dur,
          simulation: sim,
          harmMinutes,
          impactedTaskCount: sim.otherTasksImpact.length,
        };

        if (
          bestForInterval === null ||
          compareSuggestions(suggestion, bestForInterval) < 0
        ) {
          bestForInterval = suggestion;
        }
      }

      if (bestForInterval !== null) {
        rawCandidates.push(bestForInterval);
      }
    }
  }

  if (rawCandidates.length === 0) {
    if (!hadCandidateWindowBeforeDeadline) {
      return {
        suggestions: [],
        emptyReason: 'pastOrNearDeadline',
        emptyExplanation:
          'Rentang jam yang dipilih berada setelah tenggat tugas atau sudah terlewat.',
        isEmpty: true,
      };
    }
    if (!hadFreeInterval) {
      return {
        suggestions: [],
        emptyReason: 'blockedOrAlreadyAllocated',
        emptyExplanation:
          'Seluruh rentang jam yang dipilih sebelum tenggat sudah terisi waktu belajar atau terblokir kegiatan tetap dan penutupan.',
        isEmpty: true,
      };
    }
    return {
      suggestions: [],
      emptyReason: 'noShortfallReduction',
      emptyExplanation:
        'Slot luang yang ditemukan belum mengurangi kekurangan tugas ini karena prioritas tugas lain atau kapasitas yang belum mencukupi.',
      isEmpty: true,
    };
  }

  rawCandidates.sort(compareSuggestions);
  const top = rawCandidates.slice(0, maxSuggestions);
  return {
    suggestions: top,
    emptyReason: null,
    emptyExplanation: null,
    isEmpty: false,
  };
}
