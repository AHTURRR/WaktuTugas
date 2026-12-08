/**
 * Utilitas zona waktu Asia/Jakarta (WIB, UTC+7 tetap tanpa DST) dan pemformatan
 * tanggal/jam bahasa Indonesia deterministik (tidak bergantung pada ICU perangkat).
 */

export const WIB_OFFSET_MINUTES = 420;
export const WIB_OFFSET_MS = WIB_OFFSET_MINUTES * 60 * 1000;
export const MINUTE_MS = 60 * 1000;

export const WEEKDAYS_ID = [
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
  'Minggu',
] as const;

export const WEEKDAYS_SHORT_ID = [
  'Sen',
  'Sel',
  'Rab',
  'Kam',
  'Jum',
  'Sab',
  'Min',
] as const;

export const MONTHS_SHORT_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;

export const MONTHS_LONG_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

export interface WibParts {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
  hour: number; // 0..23
  minute: number; // 0..59
  second: number; // 0..59
  /** ISO weekday: 1 = Senin .. 7 = Minggu (sesuai Dart DateTime.weekday). */
  weekday: number;
}

export function pad2(n: number): string {
  return String(Math.trunc(n)).padStart(2, '0');
}

export function pad4(n: number): string {
  return String(Math.trunc(n)).padStart(4, '0');
}

export function toWibParts(date: Date): WibParts {
  const shifted = new Date(date.getTime() + WIB_OFFSET_MS);
  const jsDay = shifted.getUTCDay(); // 0=Sun..6=Sat
  const weekday = jsDay === 0 ? 7 : jsDay;
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
    second: shifted.getUTCSeconds(),
    weekday,
  };
}

/**
 * Mengonversi tanggal/jam dinding WIB (Asia/Jakarta) ke instan Date UTC.
 * Mendukung overflow hari/menit (mis. day + 14 atau day - 13).
 */
export function wibDateToUtc(
  year: number,
  month: number,
  day: number,
  hour = 0,
  minute = 0,
  second = 0,
): Date {
  const wibAsUtcMs = Date.UTC(year, month - 1, day, hour, minute, second, 0);
  return new Date(wibAsUtcMs - WIB_OFFSET_MS);
}

export function wibDateKey(date: Date): string {
  const p = toWibParts(date);
  return `${pad4(p.year)}-${pad2(p.month)}-${pad2(p.day)}`;
}

export function parseDateKeyParts(dateKey: string): {
  year: number;
  month: number;
  day: number;
} {
  const [y, m, d] = dateKey.split('-').map(Number);
  return { year: y, month: m, day: d };
}

export function dateKeyToUtcMidnightWib(dateKey: string): Date {
  const { year, month, day } = parseDateKeyParts(dateKey);
  return wibDateToUtc(year, month, day, 0, 0, 0);
}

export function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const { year, month, day } = parseDateKeyParts(dateKey);
  const utc = new Date(Date.UTC(year, month - 1, day + deltaDays));
  return `${pad4(utc.getUTCFullYear())}-${pad2(utc.getUTCMonth() + 1)}-${pad2(utc.getUTCDate())}`;
}

export function ceilMinute(instant: Date): Date {
  const ms = instant.getTime();
  return new Date(Math.ceil(ms / MINUTE_MS) * MINUTE_MS);
}

export function horizonEnd(now: Date): Date {
  const p = toWibParts(now);
  return wibDateToUtc(p.year, p.month, p.day + 14, 0, 0, 0);
}

export function minutesBetween(start: Date, end: Date): number {
  return Math.trunc((end.getTime() - start.getTime()) / MINUTE_MS);
}

export function addMinutes(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * MINUTE_MS);
}

export function timeLabel(minuteOfDay: number): string {
  const h = Math.floor(minuteOfDay / 60);
  const m = minuteOfDay % 60;
  return `${pad2(h)}:${pad2(m)}`;
}

export function parseTimeText(
  text: string,
  options?: { allowEnd?: boolean },
): number | null {
  const trimmed = text.trim();
  if (!/^\d{2}:\d{2}$/.test(trimmed)) return null;
  const [h, m] = trimmed.split(':').map(Number);
  if (options?.allowEnd && h === 24 && m === 0) return 1440;
  if (h > 23 || m > 59) return null;
  return h * 60 + m;
}

export function clockLabel(value: Date): string {
  const p = toWibParts(value);
  return `${pad2(p.hour)}:${pad2(p.minute)}`;
}

export function dateTimeLabel(value: Date): string {
  const p = toWibParts(value);
  return `${p.day} ${MONTHS_SHORT_ID[p.month - 1]} ${p.year}, ${pad2(p.hour)}:${pad2(p.minute)} WIB`;
}

export function dateLabel(value: Date): string {
  const p = toWibParts(value);
  return `${WEEKDAYS_ID[p.weekday - 1]}, ${p.day} ${MONTHS_LONG_ID[p.month - 1]} ${p.year}`;
}

export function shortDateLabel(dateKey: string): string {
  const { year, month, day } = parseDateKeyParts(dateKey);
  return `${day} ${MONTHS_SHORT_ID[month - 1]} ${year}`;
}

export function dayMonthLabel(value: Date): string {
  const p = toWibParts(value);
  return `${p.day} ${MONTHS_SHORT_ID[p.month - 1]}`;
}

export function fullShortDayLabel(value: Date): string {
  const p = toWibParts(value);
  return `${WEEKDAYS_ID[p.weekday - 1]}, ${p.day} ${MONTHS_SHORT_ID[p.month - 1]}`;
}

export function formatMinutesDuration(minutes: number): string {
  const safe = Math.max(0, Math.trunc(minutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h === 0) return `${m} menit`;
  if (m === 0) return `${h} jam`;
  return `${h} jam ${m} menit`;
}
