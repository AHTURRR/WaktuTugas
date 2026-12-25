import { subtractIntervals } from './intervals';
import {
  PlannerSnapshot,
  TimeInterval,
  TimeWindow,
  createInterval,
  createTimeWindow,
} from './models';
import { expandTimeWindows } from './schedule';
import {
  addMinutes,
  ceilMinute,
  minutesBetween,
  pad2,
  pad4,
  toWibParts,
  wibDateToUtc,
} from './time';

export interface QuietHoursRange {
  readonly enabled: boolean;
  readonly startMinute: number;
  readonly endMinute: number;
}

export interface PredictedFreeSlot {
  readonly dateKey: string;
  readonly startsAt: Date;
  readonly endsAt: Date;
  readonly startMinute: number;
  readonly endMinute: number;
  readonly minutes: number;
}

function buildQuietIntervalsForDay(
  dayStartUtc: Date,
  quiet: QuietHoursRange | undefined,
): TimeInterval[] {
  if (!quiet || !quiet.enabled) return [];
  const { startMinute, endMinute } = quiet;
  if (startMinute === endMinute) return [];
  if (startMinute < endMinute) {
    return [
      createInterval(
        addMinutes(dayStartUtc, startMinute),
        addMinutes(dayStartUtc, endMinute),
      ),
    ];
  }
  // Wraps past midnight (e.g. 22:00 -> 06:00 or 22:00 -> 00:00)
  const intervals: TimeInterval[] = [];
  if (endMinute > 0) {
    intervals.push(createInterval(dayStartUtc, addMinutes(dayStartUtc, endMinute)));
  }
  if (startMinute < 1440) {
    intervals.push(
      createInterval(
        addMinutes(dayStartUtc, startMinute),
        addMinutes(dayStartUtc, 1440),
      ),
    );
  }
  return intervals;
}

/**
 * Memprediksi celah waktu yang BENAR-BENAR kosong (bebas kegiatan rutin, acara,
 * blokir/hari istirahat, acara Google Calendar [GCal], sesi terjadwal/selesai,
 * waktu luang yang sudah ada, dan Quiet Hours) dalam rentang jam aktif harian (default 07:00–22:00 WIB).
 */
export function predictTrulyFreeSlots(params: {
  snapshot: PlannerSnapshot;
  now: Date;
  quietHours?: QuietHoursRange;
  horizonDays?: number;
  dayStartMinute?: number;
  dayEndMinute?: number;
  minSlotMinutes?: number;
  maxResults?: number;
}): PredictedFreeSlot[] {
  const {
    snapshot,
    now,
    quietHours,
    horizonDays = 7,
    dayStartMinute = 7 * 60,
    dayEndMinute = 22 * 60,
    minSlotMinutes = 30,
    maxResults = 6,
  } = params;

  const startFloor = ceilMinute(now);
  const today = toWibParts(now);
  const endLimit = wibDateToUtc(
    today.year,
    today.month,
    today.day + horizonDays,
  );

  // Build baseline waking-hour intervals for each day
  const waking: TimeInterval[] = [];
  const quietBlocks: TimeInterval[] = [];

  for (let offset = 0; offset < horizonDays; offset++) {
    const dayStartUtc = wibDateToUtc(today.year, today.month, today.day + offset);
    const a = addMinutes(dayStartUtc, dayStartMinute);
    const b = addMinutes(dayStartUtc, dayEndMinute);
    const clippedStart = a.getTime() < startFloor.getTime() ? startFloor : a;
    const clippedEnd = b.getTime() > endLimit.getTime() ? endLimit : b;
    if (clippedEnd.getTime() > clippedStart.getTime()) {
      waking.push(createInterval(clippedStart, clippedEnd));
    }
    quietBlocks.push(...buildQuietIntervalsForDay(dayStartUtc, quietHours));
  }

  // Everything that already occupies time
  const busy: TimeInterval[] = [
    ...expandTimeWindows(snapshot.activities, now, startFloor, endLimit),
    ...expandTimeWindows(snapshot.timeWindows, now, startFloor, endLimit),
    ...quietBlocks,
  ];

  for (const s of snapshot.sessions) {
    if (s.status === 'planned' || s.status === 'completed') {
      if (
        s.endsAt.getTime() > startFloor.getTime() &&
        s.startsAt.getTime() < endLimit.getTime()
      ) {
        const cs =
          s.startsAt.getTime() < startFloor.getTime() ? startFloor : s.startsAt;
        const ce =
          s.endsAt.getTime() > endLimit.getTime() ? endLimit : s.endsAt;
        if (ce.getTime() > cs.getTime()) {
          busy.push(createInterval(cs, ce));
        }
      }
    }
  }

  const freeIntervals = subtractIntervals(waking, busy);
  const predictions: PredictedFreeSlot[] = [];

  for (const iv of freeIntervals) {
    const mins = minutesBetween(iv.start, iv.end);
    if (mins < minSlotMinutes) continue;
    const sp = toWibParts(iv.start);
    const ep = toWibParts(iv.end);
    const dateKey = `${pad4(sp.year)}-${pad2(sp.month)}-${pad2(sp.day)}`;
    const startMinute = sp.hour * 60 + sp.minute;
    const endMinute =
      ep.day !== sp.day || ep.month !== sp.month || ep.year !== sp.year
        ? 1440
        : ep.hour * 60 + ep.minute;
    if (endMinute <= startMinute) continue;

    predictions.push({
      dateKey,
      startsAt: iv.start,
      endsAt: iv.end,
      startMinute,
      endMinute,
      minutes: endMinute - startMinute,
    });
  }

  return predictions.slice(0, maxResults);
}

export function predictedSlotToTimeWindow(
  slot: PredictedFreeSlot,
  id: string,
): TimeWindow {
  return createTimeWindow({
    id,
    date: slot.dateKey,
    startMinute: slot.startMinute,
    endMinute: slot.endMinute,
  });
}
