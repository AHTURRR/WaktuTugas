import { PlannerSnapshot } from './models';
import {
  dayMonthLabel,
  formatMinutesDuration,
  minutesBetween,
  toWibParts,
  wibDateKey,
  wibDateToUtc,
} from './time';

export type WrappedThemeId = 'cobalt' | 'midnight' | 'butter';

export interface WeeklyWrappedStats {
  readonly userName: string;
  readonly rangeLabel: string;
  readonly totalFocusMinutes: number;
  readonly focusDurationLabel: string;
  readonly completedSessions: number;
  readonly completedTasks: number;
  readonly activeDays: number;
  readonly topCourse: string | null;
  readonly photoCount: number;
  readonly personaTitle: string;
  readonly personaTagline: string;
}

function getMondayStartWib(now: Date): Date {
  const p = toWibParts(now);
  // weekday: 1 (Mon) .. 7 (Sun)
  const delta = p.weekday - 1;
  return wibDateToUtc(p.year, p.month, p.day - delta, 0, 0);
}

function pickPersona(input: {
  totalFocusMinutes: number;
  activeDays: number;
  completedSessions: number;
}): { title: string; tagline: string } {
  if (input.totalFocusMinutes >= 360 && input.activeDays >= 4) {
    return {
      title: 'Deep Focus Master',
      tagline: 'Ritme belajarmu stabil dan solid minggu ini.',
    };
  }
  if (input.activeDays >= 4) {
    return {
      title: 'Pejuang Konsisten',
      tagline: 'Sedikit demi sedikit tapi hadir hampir setiap hari.',
    };
  }
  if (input.totalFocusMinutes >= 180) {
    return {
      title: 'Sprinter Fokus',
      tagline: 'Sekali duduk, langsung tuntas banyak pekerjaan.',
    };
  }
  if (input.completedSessions >= 1) {
    return {
      title: 'Mulai Melangkah',
      tagline: 'Langkah awal terbaik selalu dimulai dari satu sesi.',
    };
  }
  return {
    title: 'Siap Tancap Gas',
    tagline: 'Minggu baru, jadwal rapi, pikiran lebih lega.',
  };
}

export function buildWeeklyWrappedStats(input: {
  snapshot: PlannerSnapshot;
  now: Date;
  photoCount?: number;
  userName?: string | null;
}): WeeklyWrappedStats {
  const weekStart = getMondayStartWib(input.now);
  const startParts = toWibParts(weekStart);
  const weekEndExclusive = wibDateToUtc(
    startParts.year,
    startParts.month,
    startParts.day + 7,
    0,
    0,
  );
  const lastDayInclusive = wibDateToUtc(
    startParts.year,
    startParts.month,
    startParts.day + 6,
    0,
    0,
  );
  const endParts = toWibParts(lastDayInclusive);
  const rangeLabel = `${dayMonthLabel(weekStart)} – ${dayMonthLabel(lastDayInclusive)} ${endParts.year}`;

  const taskMap = new Map(input.snapshot.tasks.map((t) => [t.id, t]));
  const activeDayKeys = new Set<string>();
  const courseMinutes = new Map<string, number>();

  let totalFocusMinutes = 0;
  let completedSessions = 0;

  for (const s of input.snapshot.sessions) {
    if (s.status !== 'completed') continue;
    const tMs = s.startsAt.getTime();
    if (tMs < weekStart.getTime() || tMs >= weekEndExclusive.getTime()) {
      continue;
    }
    const mins =
      s.measuredFocusMinutes !== null && s.measuredFocusMinutes > 0
        ? s.measuredFocusMinutes
        : minutesBetween(s.startsAt, s.endsAt);
    totalFocusMinutes += mins;
    completedSessions += 1;
    activeDayKeys.add(wibDateKey(s.startsAt));

    const task = taskMap.get(s.taskId);
    const courseName = task?.course?.trim();
    if (courseName) {
      courseMinutes.set(
        courseName,
        (courseMinutes.get(courseName) ?? 0) + mins,
      );
    }
  }

  let topCourse: string | null = null;
  let topCourseMins = 0;
  for (const [course, mins] of courseMinutes.entries()) {
    if (mins > topCourseMins) {
      topCourseMins = mins;
      topCourse = course;
    }
  }

  const completedTasks = input.snapshot.tasks.filter(
    (t) => t.remainingMinutes === 0,
  ).length;
  const activeDays = activeDayKeys.size;
  const persona = pickPersona({
    totalFocusMinutes,
    activeDays,
    completedSessions,
  });

  return {
    userName: input.userName?.trim() || 'Mahasiswa',
    rangeLabel,
    totalFocusMinutes,
    focusDurationLabel:
      totalFocusMinutes > 0 ? formatMinutesDuration(totalFocusMinutes) : '0 mnt',
    completedSessions,
    completedTasks,
    activeDays,
    topCourse,
    photoCount: Math.max(0, input.photoCount ?? 0),
    personaTitle: persona.title,
    personaTagline: persona.tagline,
  };
}

export function formatWrappedShareCaption(stats: WeeklyWrappedStats): string {
  const lines = [
    `✨ WaktuTugas Wrapped (${stats.rangeLabel})`,
    `⏱️ Total fokus: ${stats.focusDurationLabel}`,
    `✅ ${stats.completedSessions} sesi selesai · ${stats.activeDays}/7 hari aktif · ${stats.completedTasks} tugas tuntas`,
    stats.topCourse ? `📚 Mata kuliah utama: ${stats.topCourse}` : null,
    `🏆 ${stats.personaTitle} — ${stats.personaTagline}`,
    `Atur jadwal kuliahmu di https://waktutugas.vercel.app`,
  ].filter((x): x is string => x !== null);
  return lines.join('\n');
}
