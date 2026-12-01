import { FOCUS_MODE_META, PlannerSnapshot } from './models';
import { minutesBetween, pad2, pad4 } from './time';

export interface IcsExportResult {
  readonly content: string;
  readonly exportedCount: number;
}

function icsUtcTimestamp(dt: Date): string {
  return (
    `${pad4(dt.getUTCFullYear())}${pad2(dt.getUTCMonth() + 1)}${pad2(dt.getUTCDate())}` +
    `T${pad2(dt.getUTCHours())}${pad2(dt.getUTCMinutes())}${pad2(dt.getUTCSeconds())}Z`
  );
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n/g, '\\n')
    .replace(/\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function utf8ByteLength(ch: string): number {
  const code = ch.codePointAt(0) ?? 0;
  if (code <= 0x7f) return 1;
  if (code <= 0x7ff) return 2;
  if (code <= 0xffff) return 3;
  return 4;
}

/**
 * Melipat baris iCalendar agar tidak melebihi 75 oktet UTF-8 (RFC 5545 §3.1).
 */
export function foldIcsLine(line: string): string {
  let totalBytes = 0;
  for (const ch of line) {
    totalBytes += utf8ByteLength(ch);
  }
  if (totalBytes <= 75) return line;

  let out = '';
  let chunkBytes = 0;
  for (const ch of line) {
    const chLen = utf8ByteLength(ch);
    if (chunkBytes + chLen > 75 && chunkBytes > 0) {
      out += '\r\n ';
      chunkBytes = 1;
    }
    out += ch;
    chunkBytes += chLen;
  }
  return out;
}

export function exportSessionsToIcs(
  snapshot: PlannerSnapshot,
  nowUtc: Date,
): IcsExportResult {
  const taskById = new Map(snapshot.tasks.map((t) => [t.id, t]));
  const upcoming = snapshot.sessions
    .filter(
      (s) => s.status === 'planned' && s.endsAt.getTime() > nowUtc.getTime(),
    )
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//WaktuTugas//Jadwal Belajar//ID',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:WaktuTugas — Jadwal Belajar',
    'X-WR-TIMEZONE:Asia/Jakarta',
  ];

  const stamp = icsUtcTimestamp(nowUtc);
  for (const session of upcoming) {
    const task = taskById.get(session.taskId);
    const summary = !task
      ? 'Sesi Belajar'
      : task.course === null
        ? `[WaktuTugas] ${task.title}`
        : `[${task.course}] ${task.title}`;

    const descParts: string[] = [
      `Durasi rencana: ${minutesBetween(session.startsAt, session.endsAt)} menit`,
    ];
    if (task) descParts.push(`Mode fokus: ${FOCUS_MODE_META[task.focusMode].label}`);
    if (task?.notes) descParts.push(`Catatan: ${task.notes}`);
    if (task?.referenceUrl) descParts.push(`Tautan: ${task.referenceUrl}`);
    if (task) {
      const remainingSubs = task.subtasks.filter((s) => !s.isCompleted);
      if (remainingSubs.length > 0) {
        descParts.push(
          `Subtugas tersisa: ${remainingSubs.map((s) => s.title).join('; ')}`,
        );
      }
    }

    lines.push('BEGIN:VEVENT');
    lines.push(`UID:waktutugas-session-${session.id}@waktutugas.app`);
    lines.push(`DTSTAMP:${stamp}`);
    lines.push(`DTSTART:${icsUtcTimestamp(session.startsAt)}`);
    lines.push(`DTEND:${icsUtcTimestamp(session.endsAt)}`);
    lines.push(`SUMMARY:${escapeIcsText(summary)}`);
    lines.push(`DESCRIPTION:${escapeIcsText(descParts.join('\n'))}`);
    lines.push('STATUS:CONFIRMED');
    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  const content = `${lines.map(foldIcsLine).join('\r\n')}\r\n`;
  return { content, exportedCount: upcoming.length };
}
