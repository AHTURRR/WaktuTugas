import {
  Activity,
  ValidationFormatError,
  createActivity,
} from './models';
import { pad2, pad4, toWibParts, wibDateToUtc } from './time';

export interface IcsImportedSegment {
  readonly date: string;
  readonly startMinute: number;
  readonly endMinute: number;
  readonly label: string;
}

export function segmentToBlockedActivity(
  segment: IcsImportedSegment,
  id: string,
): Activity {
  return createActivity({
    id,
    date: segment.date,
    startMinute: segment.startMinute,
    endMinute: segment.endMinute,
    kind: 'blocked',
    label: segment.label,
  });
}

export interface IcsImportCandidate {
  readonly uid: string;
  readonly summary: string;
  readonly startsAtUtc: Date;
  readonly endsAtUtc: Date;
  readonly sourceTimeZone: string;
  readonly segments: readonly IcsImportedSegment[];
  readonly isDuplicate: boolean;
}

export interface IcsSkippedEvent {
  readonly summary: string;
  readonly reason: string;
}

export interface IcsParseResult {
  readonly candidates: readonly IcsImportCandidate[];
  readonly skipped: readonly IcsSkippedEvent[];
}

interface IcsProp {
  name: string;
  params: Record<string, string>;
  value: string;
}

const TZ_ALIASES: Record<string, string> = {
  UTC: 'UTC',
  GMT: 'UTC',
  Z: 'UTC',
  WIB: 'Asia/Jakarta',
  'SE ASIA STANDARD TIME': 'Asia/Jakarta',
  WITA: 'Asia/Makassar',
  WIT: 'Asia/Jayapura',
  'SINGAPORE STANDARD TIME': 'Asia/Singapore',
  'TOKYO STANDARD TIME': 'Asia/Tokyo',
  'EASTERN STANDARD TIME': 'America/New_York',
  'PACIFIC STANDARD TIME': 'America/Los_Angeles',
  'GMT STANDARD TIME': 'Europe/London',
};

function parseProperty(line: string): IcsProp | null {
  const colonIndex = line.indexOf(':');
  if (colonIndex <= 0) return null;
  const left = line.slice(0, colonIndex);
  const value = line.slice(colonIndex + 1);
  const parts = left.split(';');
  const name = parts[0].trim().toUpperCase();
  const params: Record<string, string> = {};
  for (let i = 1; i < parts.length; i++) {
    const eq = parts[i].indexOf('=');
    if (eq > 0) {
      const k = parts[i].slice(0, eq).trim().toUpperCase();
      const v = parts[i].slice(eq + 1).trim();
      params[k] = v;
    }
  }
  return { name, params, value };
}

function unescapeText(input: string): string {
  return input
    .replace(/\\n/g, ' ')
    .replace(/\\N/g, ' ')
    .replace(/\\,/g, ',')
    .replace(/\\;/g, ';')
    .replace(/\\\\/g, '\\')
    .trim();
}

function isAllDay(prop: IcsProp): boolean {
  if (prop.params.VALUE?.toUpperCase() === 'DATE') return true;
  return /^\d{8}$/.test(prop.value.trim());
}

function resolveIanaTimeZone(tzid: string): string | null {
  const cleaned = tzid.replace(/"/g, '').trim();
  const target = TZ_ALIASES[cleaned.toUpperCase()] ?? cleaned;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: target });
    return target;
  } catch {
    return null;
  }
}

function wallClockInZoneAsUtcMs(utcMs: number, timeZone: string): number {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const parts = formatter.formatToParts(new Date(utcMs));
  const map: Record<string, number> = {};
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = Number(p.value);
  }
  const h = map.hour === 24 ? 0 : map.hour;
  return Date.UTC(map.year, map.month - 1, map.day, h, map.minute, map.second);
}

function zonedWallClockToUtc(
  timeZone: string,
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
): Date {
  if (timeZone === 'UTC') {
    return new Date(Date.UTC(year, month - 1, day, hour, minute, second));
  }
  if (timeZone === 'Asia/Jakarta') {
    return wibDateToUtc(year, month, day, hour, minute, second);
  }
  const desiredWallMs = Date.UTC(year, month - 1, day, hour, minute, second);
  const offset1 = wallClockInZoneAsUtcMs(desiredWallMs, timeZone) - desiredWallMs;
  const guess1 = desiredWallMs - offset1;
  const offset2 = wallClockInZoneAsUtcMs(guess1, timeZone) - guess1;
  return new Date(desiredWallMs - offset2);
}

function parseDateTimeToUtc(prop: IcsProp): {
  utc: Date | null;
  sourceTzLabel: string | null;
  error: string | null;
} {
  const raw = prop.value.trim();
  const tzid = prop.params.TZID?.trim();

  const match = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z)?$/.exec(raw);
  if (!match) {
    return {
      utc: null,
      sourceTzLabel: null,
      error: 'Format tanggal atau jam acara tidak dapat ditafsirkan.',
    };
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6]);
  const isUtcZ = match[7] === 'Z';

  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    hour > 23 ||
    minute > 59 ||
    second > 59
  ) {
    return {
      utc: null,
      sourceTzLabel: null,
      error: 'Nilai tanggal atau jam acara di luar rentang valid.',
    };
  }

  const checkDate = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
  if (
    checkDate.getUTCFullYear() !== year ||
    checkDate.getUTCMonth() !== month - 1 ||
    checkDate.getUTCDate() !== day
  ) {
    return {
      utc: null,
      sourceTzLabel: null,
      error: 'Tanggal kalender tidak valid.',
    };
  }

  if (isUtcZ) {
    return { utc: checkDate, sourceTzLabel: 'UTC', error: null };
  }

  if (tzid && tzid.length > 0) {
    const iana = resolveIanaTimeZone(tzid);
    if (!iana) {
      return {
        utc: null,
        sourceTzLabel: null,
        error: `Zona waktu "${tzid}" tidak dapat ditafsirkan.`,
      };
    }
    return {
      utc: zonedWallClockToUtc(iana, year, month, day, hour, minute, second),
      sourceTzLabel: tzid,
      error: null,
    };
  }

  // Floating time tanpa Z maupun TZID ditafsirkan sebagai WIB.
  return {
    utc: wibDateToUtc(year, month, day, hour, minute, second),
    sourceTzLabel: 'WIB (lokal)',
    error: null,
  };
}

const MAX_ICS_SEGMENT_DAYS = 31;

function splitToWibSegments(
  startUtc: Date,
  endUtc: Date,
  label: string,
): IcsImportedSegment[] {
  const segments: IcsImportedSegment[] = [];
  let cursor = startUtc;
  let days = 0;

  while (cursor.getTime() < endUtc.getTime() && days < MAX_ICS_SEGMENT_DAYS) {
    days++;
    const cp = toWibParts(cursor);
    const nextMidnight = wibDateToUtc(cp.year, cp.month, cp.day + 1, 0, 0, 0);
    const segmentEnd =
      endUtc.getTime() < nextMidnight.getTime() ? endUtc : nextMidnight;

    const startMin = cp.hour * 60 + cp.minute;
    const endParts = toWibParts(segmentEnd);
    const endMin =
      segmentEnd.getTime() === nextMidnight.getTime()
        ? 1440
        : endParts.hour * 60 + endParts.minute;

    if (endMin > startMin) {
      const dateStr = `${pad4(cp.year)}-${pad2(cp.month)}-${pad2(cp.day)}`;
      segments.push({
        date: dateStr,
        startMinute: startMin,
        endMinute: endMin,
        label,
      });
    }
    cursor = nextMidnight;
  }
  return segments;
}

function segmentKey(
  date: string,
  startMinute: number,
  endMinute: number,
  label: string,
): string {
  return `${date}|${startMinute}|${endMinute}|${label.trim().toLowerCase()}`;
}

function isAlreadyImported(
  segments: readonly IcsImportedSegment[],
  existingActivities: readonly Activity[],
  alreadyParsedCandidates: readonly IcsImportCandidate[],
): boolean {
  if (segments.length === 0) return false;
  const existingKeys = new Set<string>();
  for (const a of existingActivities) {
    if (a.kind === 'blocked' && a.date !== null) {
      existingKeys.add(segmentKey(a.date, a.startMinute, a.endMinute, a.label));
    }
  }
  for (const c of alreadyParsedCandidates) {
    for (const s of c.segments) {
      existingKeys.add(segmentKey(s.date, s.startMinute, s.endMinute, s.label));
    }
  }
  return segments.every((s) =>
    existingKeys.has(segmentKey(s.date, s.startMinute, s.endMinute, s.label)),
  );
}

export function parseIcsCalendar(
  rawContent: string,
  existingActivities: readonly Activity[] = [],
): IcsParseResult {
  const normalized = rawContent.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  if (normalized.trim().length === 0) {
    throw new ValidationFormatError('File .ics kosong.');
  }

  const unfoldedLines: string[] = [];
  for (const line of normalized.split('\n')) {
    if (
      (line.startsWith(' ') || line.startsWith('\t')) &&
      unfoldedLines.length > 0
    ) {
      unfoldedLines[unfoldedLines.length - 1] += line.slice(1);
    } else if (line.trim().length > 0) {
      unfoldedLines.push(line);
    }
  }

  const hasBeginCal = unfoldedLines.some(
    (l) => l.trim().toUpperCase() === 'BEGIN:VCALENDAR',
  );
  const hasEndCal = unfoldedLines.some(
    (l) => l.trim().toUpperCase() === 'END:VCALENDAR',
  );
  if (!hasBeginCal || !hasEndCal) {
    throw new ValidationFormatError(
      'File .ics tidak valid atau rusak (struktur VCALENDAR tidak lengkap).',
    );
  }

  const candidates: IcsImportCandidate[] = [];
  const skipped: IcsSkippedEvent[] = [];

  let currentEventLines: string[] | null = null;
  let inCalendar = false;
  let eventIndex = 0;

  for (const line of unfoldedLines) {
    const upper = line.trim().toUpperCase();
    if (upper === 'BEGIN:VCALENDAR') {
      inCalendar = true;
      continue;
    }
    if (upper === 'END:VCALENDAR') {
      if (currentEventLines !== null) {
        throw new ValidationFormatError(
          'File .ics rusak (terdapat VEVENT yang tidak ditutup).',
        );
      }
      inCalendar = false;
      continue;
    }
    if (!inCalendar) continue;

    if (upper === 'BEGIN:VEVENT') {
      if (currentEventLines !== null) {
        throw new ValidationFormatError(
          'File .ics rusak (VEVENT bersarang tidak valid).',
        );
      }
      currentEventLines = [];
      continue;
    }
    if (upper === 'END:VEVENT') {
      if (currentEventLines === null) {
        throw new ValidationFormatError(
          'File .ics rusak (END:VEVENT tanpa BEGIN:VEVENT).',
        );
      }
      eventIndex++;
      let uid: string | null = null;
      let summary: string | null = null;
      let dtStart: IcsProp | null = null;
      let dtEnd: IcsProp | null = null;
      let hasRecurrence = false;

      let nestedDepth = 0;
      for (const evLine of currentEventLines) {
        const upperLine = evLine.trim().toUpperCase();
        if (upperLine.startsWith('BEGIN:')) {
          nestedDepth++;
          continue;
        }
        if (upperLine.startsWith('END:')) {
          if (nestedDepth > 0) nestedDepth--;
          continue;
        }
        if (nestedDepth > 0) continue;

        const prop = parseProperty(evLine);
        if (!prop) continue;
        switch (prop.name) {
          case 'UID':
            uid = prop.value.trim();
            break;
          case 'SUMMARY':
            summary = unescapeText(prop.value.trim());
            break;
          case 'DTSTART':
            dtStart = prop;
            break;
          case 'DTEND':
            dtEnd = prop;
            break;
          case 'RRULE':
          case 'RDATE':
            hasRecurrence = true;
            break;
        }
      }

      const displaySummary =
        !summary || summary.length === 0 ? 'Kegiatan kalender' : summary;
      const clippedLabel =
        displaySummary.length > 120
          ? displaySummary.slice(0, 120)
          : displaySummary;

      if (hasRecurrence) {
        skipped.push({
          summary: displaySummary,
          reason: 'Aturan pengulangan (RRULE/RDATE) belum didukung.',
        });
      } else if (!dtStart || !dtEnd) {
        skipped.push({
          summary: displaySummary,
          reason: 'Acara harus memiliki jam mulai dan jam selesai.',
        });
      } else if (isAllDay(dtStart) || isAllDay(dtEnd)) {
        skipped.push({
          summary: displaySummary,
          reason: 'Acara sepanjang hari belum didukung pada versi pertama.',
        });
      } else {
        const startParsed = parseDateTimeToUtc(dtStart);
        const endParsed = parseDateTimeToUtc(dtEnd);
        if (startParsed.error) {
          skipped.push({ summary: displaySummary, reason: startParsed.error });
        } else if (endParsed.error) {
          skipped.push({ summary: displaySummary, reason: endParsed.error });
        } else if (
          endParsed.utc!.getTime() <= startParsed.utc!.getTime()
        ) {
          skipped.push({
            summary: displaySummary,
            reason: 'Jam selesai acara harus setelah jam mulai.',
          });
        } else {
          const segments = splitToWibSegments(
            startParsed.utc!,
            endParsed.utc!,
            clippedLabel,
          );
          if (segments.length === 0) {
            skipped.push({
              summary: displaySummary,
              reason: 'Durasi efektif acara terlalu singkat (< 1 menit).',
            });
          } else {
            const dup = isAlreadyImported(
              segments,
              existingActivities,
              candidates,
            );
            candidates.push({
              uid: !uid || uid.length === 0 ? `ics-ev-${eventIndex}` : uid,
              summary: displaySummary,
              startsAtUtc: startParsed.utc!,
              endsAtUtc: endParsed.utc!,
              sourceTimeZone: startParsed.sourceTzLabel!,
              segments,
              isDuplicate: dup,
            });
          }
        }
      }
      currentEventLines = null;
      continue;
    }
    if (currentEventLines !== null) {
      currentEventLines.push(line);
    }
  }

  if (currentEventLines !== null) {
    throw new ValidationFormatError(
      'File .ics rusak (BEGIN:VEVENT tidak ditutup dengan END:VEVENT).',
    );
  }

  return { candidates, skipped };
}
