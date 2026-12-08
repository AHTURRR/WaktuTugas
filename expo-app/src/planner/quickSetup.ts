import { TimeWindow, createTimeWindow } from './models';
import { toWibParts, wibDateToUtc } from './time';

export interface StudySlotPreset {
  readonly id: 'morning' | 'afternoon' | 'evening' | 'night';
  readonly label: string;
  readonly rangeLabel: string;
  readonly startMinute: number;
  readonly endMinute: number;
}

export const STUDY_SLOT_PRESETS: readonly StudySlotPreset[] = [
  {
    id: 'morning',
    label: 'Pagi',
    rangeLabel: '07:00–09:00',
    startMinute: 7 * 60,
    endMinute: 9 * 60,
  },
  {
    id: 'afternoon',
    label: 'Siang',
    rangeLabel: '13:00–15:00',
    startMinute: 13 * 60,
    endMinute: 15 * 60,
  },
  {
    id: 'evening',
    label: 'Sore',
    rangeLabel: '16:00–18:00',
    startMinute: 16 * 60,
    endMinute: 18 * 60,
  },
  {
    id: 'night',
    label: 'Malam',
    rangeLabel: '19:00–22:00',
    startMinute: 19 * 60,
    endMinute: 22 * 60,
  },
];

export const QUICK_DEADLINE_DAYS = [1, 3, 7] as const;
export const QUICK_DURATION_MINUTES = [30, 60, 90, 120] as const;

export function buildQuickSetupWindows(params: {
  presetIds: readonly StudySlotPreset['id'][];
  weekdays: readonly number[];
  existingWindows: readonly TimeWindow[];
  idPrefix?: string;
}): TimeWindow[] {
  const { presetIds, weekdays, existingWindows, idPrefix = 'qs-tw' } = params;
  const presets = STUDY_SLOT_PRESETS.filter((p) => presetIds.includes(p.id));
  const uniqueDays = Array.from(
    new Set(weekdays.filter((d) => Number.isInteger(d) && d >= 1 && d <= 7)),
  ).sort((a, b) => a - b);

  const existingKeys = new Set(
    existingWindows
      .filter((w) => w.weekday !== null)
      .map((w) => `${w.weekday}|${w.startMinute}|${w.endMinute}`),
  );

  const created: TimeWindow[] = [];
  for (const day of uniqueDays) {
    for (const preset of presets) {
      const key = `${day}|${preset.startMinute}|${preset.endMinute}`;
      if (existingKeys.has(key)) continue;
      existingKeys.add(key);
      created.push(
        createTimeWindow({
          id: `${idPrefix}-${day}-${preset.id}`,
          weekday: day,
          startMinute: preset.startMinute,
          endMinute: preset.endMinute,
        }),
      );
    }
  }
  return created;
}

export function computeQuickDeadlineUtc(now: Date, daysFromNow: number): Date {
  const p = toWibParts(now);
  return wibDateToUtc(p.year, p.month, p.day + Math.max(1, daysFromNow), 23, 59);
}
