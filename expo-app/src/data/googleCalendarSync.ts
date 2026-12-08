import type { Activity, PlannerSession, Task } from '../planner/models';
import { dateTimeLabel, toWibParts, wibDateKey, wibDateToUtc } from '../planner/time';

export const GCAL_LABEL_PREFIX = '[GCal] ';

export interface GoogleCalendarActivityCandidate {
  readonly label: string;
  readonly date: string;
  readonly startMinute: number;
  readonly endMinute: number;
}

export type GoogleCalendarSyncErrorCode =
  | 'auth_expired'
  | 'insufficient_scope'
  | 'api_not_enabled'
  | 'network'
  | 'unknown';

export class GoogleCalendarSyncError extends Error {
  readonly code: GoogleCalendarSyncErrorCode;

  constructor(code: GoogleCalendarSyncErrorCode, message: string) {
    super(message);
    this.name = 'GoogleCalendarSyncError';
    this.code = code;
  }
}

export interface GoogleCalendarSyncResult {
  readonly total: number;
  readonly created: number;
  readonly updated: number;
  readonly removed: number;
  readonly failed: number;
}

export interface GoogleCalendarClearResult {
  readonly removed: number;
  readonly failed: number;
}

interface GoogleCalendarEventSummary {
  readonly id: string;
  readonly extendedProperties?: {
    readonly private?: {
      readonly sessionId?: string;
    };
  };
}

/**
 * Google Calendar event IDs must use base32hex characters [a-v0-9] (length 5..1024).
 * Standard UUID hex digits [a-f0-9] are a valid subset of base32hex.
 */
export function toGoogleCalendarEventId(sessionId: string): string {
  const clean = sessionId.toLowerCase().replace(/[^a-v0-9]/g, '');
  const base = clean.length >= 5 ? clean : clean.padEnd(5, '0');
  return `a0${base}`.slice(0, 64);
}

function buildEventPayload(
  session: PlannerSession,
  task: Task | undefined,
  includeId: boolean,
): Record<string, unknown> {
  const title = task?.title?.trim() || 'Sesi Belajar';
  const lines: string[] = ['Disinkronkan otomatis dari WaktuTugas.'];
  if (task?.course?.trim()) {
    lines.push(`Mata kuliah: ${task.course.trim()}`);
  }
  if (task?.deadlineAt) {
    lines.push(`Tenggat tugas: ${dateTimeLabel(task.deadlineAt)} WIB`);
  }
  if (task?.notes?.trim()) {
    lines.push(`Catatan: ${task.notes.trim()}`);
  }

  const payload: Record<string, unknown> = {
    summary: `[WaktuTugas] ${title}`,
    description: lines.join('\n'),
    start: {
      dateTime: session.startsAt.toISOString(),
      timeZone: 'Asia/Jakarta',
    },
    end: {
      dateTime: session.endsAt.toISOString(),
      timeZone: 'Asia/Jakarta',
    },
    reminders: {
      useDefault: true,
    },
    extendedProperties: {
      private: {
        source: 'waktutugas',
        sessionId: session.id,
        taskId: session.taskId,
      },
    },
  };

  if (includeId) {
    payload.id = toGoogleCalendarEventId(session.id);
  }
  return payload;
}

async function classifyGoogleError(
  status: number,
  response: Response,
): Promise<GoogleCalendarSyncError> {
  let reason = '';
  let message = '';
  try {
    const body = (await response.json()) as {
      error?: {
        message?: string;
        errors?: Array<{ reason?: string; message?: string }>;
      };
    };
    message = body?.error?.message ?? '';
    reason = body?.error?.errors?.[0]?.reason ?? '';
  } catch {}

  if (status === 401) {
    return new GoogleCalendarSyncError(
      'auth_expired',
      'Sesi akses Google Calendar berakhir. Hubungkan ulang akun Google Anda.',
    );
  }
  if (status === 403) {
    const lower = `${reason} ${message}`.toLowerCase();
    if (lower.includes('insufficient') || lower.includes('scope')) {
      return new GoogleCalendarSyncError(
        'insufficient_scope',
        'Izin Google Calendar belum diberikan. Hubungkan ulang akun Google dan izinkan akses kalender.',
      );
    }
    if (lower.includes('accessnotconfigured') || lower.includes('not been used')) {
      return new GoogleCalendarSyncError(
        'api_not_enabled',
        'Google Calendar API belum diaktifkan di Google Cloud Console proyek ini.',
      );
    }
    return new GoogleCalendarSyncError(
      'insufficient_scope',
      'Akses ke Google Calendar ditolak. Coba hubungkan ulang akun Google Anda.',
    );
  }
  return new GoogleCalendarSyncError(
    'unknown',
    message || `Gagal menyinkronkan ke Google Calendar (HTTP ${status}).`,
  );
}

async function listWaktuTugasEvents(
  accessToken: string,
  fetcher: typeof fetch,
): Promise<GoogleCalendarEventSummary[]> {
  const events: GoogleCalendarEventSummary[] = [];
  let pageToken: string | undefined;

  do {
    const params = new URLSearchParams({
      privateExtendedProperty: 'source=waktutugas',
      maxResults: '250',
      singleEvents: 'false',
    });
    if (pageToken) {
      params.set('pageToken', pageToken);
    }

    let res: Response;
    try {
      res = await fetcher(
        `https://www.googleapis.com/calendar/v3/calendars/primary/events?${params.toString()}`,
        {
          method: 'GET',
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );
    } catch {
      throw new GoogleCalendarSyncError(
        'network',
        'Tidak dapat terhubung ke Google Calendar. Periksa koneksi internet Anda.',
      );
    }

    if (res.status === 401 || res.status === 403) {
      throw await classifyGoogleError(res.status, res);
    }
    if (!res.ok) {
      throw await classifyGoogleError(res.status, res);
    }

    const body = (await res.json()) as {
      items?: GoogleCalendarEventSummary[];
      nextPageToken?: string;
    };
    if (Array.isArray(body.items)) {
      events.push(...body.items);
    }
    pageToken = body.nextPageToken;
  } while (pageToken);

  return events;
}

async function deleteCalendarEvent(
  accessToken: string,
  eventId: string,
  fetcher: typeof fetch,
): Promise<boolean> {
  let res: Response;
  try {
    res = await fetcher(
      `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(eventId)}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    );
  } catch {
    throw new GoogleCalendarSyncError(
      'network',
      'Tidak dapat terhubung ke Google Calendar. Periksa koneksi internet Anda.',
    );
  }

  if (res.status === 401 || res.status === 403) {
    throw await classifyGoogleError(res.status, res);
  }
  return res.ok || res.status === 404 || res.status === 410;
}

export async function removeSyncedGoogleCalendarEvents(params: {
  accessToken: string;
  fetcher?: typeof fetch;
}): Promise<GoogleCalendarClearResult> {
  const { accessToken, fetcher = fetch } = params;
  const existing = await listWaktuTugasEvents(accessToken, fetcher);
  let removed = 0;
  let failed = 0;

  for (const ev of existing) {
    if (!ev.id) continue;
    const ok = await deleteCalendarEvent(accessToken, ev.id, fetcher);
    if (ok) {
      removed += 1;
    } else {
      failed += 1;
    }
  }

  return { removed, failed };
}

export async function syncSessionsToGoogleCalendar(params: {
  accessToken: string;
  sessions: readonly PlannerSession[];
  taskById: (taskId: string) => Task | undefined;
  now?: Date;
  cleanStale?: boolean;
  fetcher?: typeof fetch;
}): Promise<GoogleCalendarSyncResult> {
  const {
    accessToken,
    sessions,
    taskById,
    now = new Date(),
    cleanStale = true,
    fetcher = fetch,
  } = params;

  const upcoming = sessions.filter(
    (s) => s.status === 'planned' && s.endsAt.getTime() > now.getTime(),
  );
  const activeEventIds = new Set(upcoming.map((s) => toGoogleCalendarEventId(s.id)));
  const activeSessionIds = new Set(upcoming.map((s) => s.id));

  let created = 0;
  let updated = 0;
  let removed = 0;
  let failed = 0;

  const headers = {
    Authorization: `Bearer ${accessToken}`,
    'Content-Type': 'application/json',
  };

  for (const session of upcoming) {
    const eventId = toGoogleCalendarEventId(session.id);
    const task = taskById(session.taskId);
    const putUrl = `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(eventId)}`;

    let putRes: Response;
    try {
      putRes = await fetcher(putUrl, {
        method: 'PUT',
        headers,
        body: JSON.stringify(buildEventPayload(session, task, false)),
      });
    } catch {
      throw new GoogleCalendarSyncError(
        'network',
        'Tidak dapat terhubung ke Google Calendar. Periksa koneksi internet Anda.',
      );
    }

    if (putRes.ok) {
      updated += 1;
      continue;
    }

    if (putRes.status === 401 || putRes.status === 403) {
      throw await classifyGoogleError(putRes.status, putRes);
    }

    if (putRes.status === 404 || putRes.status === 410) {
      let postRes: Response;
      try {
        postRes = await fetcher(
          'https://www.googleapis.com/calendar/v3/calendars/primary/events',
          {
            method: 'POST',
            headers,
            body: JSON.stringify(buildEventPayload(session, task, true)),
          },
        );
      } catch {
        throw new GoogleCalendarSyncError(
          'network',
          'Tidak dapat terhubung ke Google Calendar. Periksa koneksi internet Anda.',
        );
      }

      if (postRes.ok) {
        created += 1;
        continue;
      }
      if (postRes.status === 401 || postRes.status === 403) {
        throw await classifyGoogleError(postRes.status, postRes);
      }
      if (postRes.status === 409) {
        // Rare race or deleted-event tombstone: fall back to creating without custom ID
        const retryRes = await fetcher(
          'https://www.googleapis.com/calendar/v3/calendars/primary/events',
          {
            method: 'POST',
            headers,
            body: JSON.stringify(buildEventPayload(session, task, false)),
          },
        );
        if (retryRes.ok) {
          created += 1;
          continue;
        }
      }
      failed += 1;
      continue;
    }

    failed += 1;
  }

  if (cleanStale) {
    try {
      const existing = await listWaktuTugasEvents(accessToken, fetcher);
      for (const ev of existing) {
        if (!ev.id) continue;
        const evSessionId = ev.extendedProperties?.private?.sessionId;
        const stillActive =
          activeEventIds.has(ev.id) ||
          (evSessionId ? activeSessionIds.has(evSessionId) : false);
        if (!stillActive) {
          const ok = await deleteCalendarEvent(accessToken, ev.id, fetcher);
          if (ok) removed += 1;
          else failed += 1;
        }
      }
    } catch (err) {
      if (err instanceof GoogleCalendarSyncError) {
        throw err;
      }
    }
  }

  return {
    total: upcoming.length,
    created,
    updated,
    removed,
    failed,
  };
}

interface GoogleCalendarListedEvent {
  readonly id?: string;
  readonly status?: string;
  readonly summary?: string;
  readonly start?: { readonly dateTime?: string; readonly date?: string };
  readonly end?: { readonly dateTime?: string; readonly date?: string };
  readonly extendedProperties?: {
    readonly private?: {
      readonly source?: string;
    };
  };
}

function wibDateKeyToUtc(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return wibDateToUtc(y, m, d, 0, 0);
}

function formatGcalLabel(summary: string | undefined): string {
  const clean = (summary ?? '').trim() || 'Acara Google Calendar';
  const maxBody = 120 - GCAL_LABEL_PREFIX.length;
  return `${GCAL_LABEL_PREFIX}${clean.slice(0, maxBody)}`.trim();
}

function splitInstantRangeToWibSegments(
  startUtc: Date,
  endUtc: Date,
  label: string,
  windowStartDate: string,
  windowEndDate: string,
): GoogleCalendarActivityCandidate[] {
  if (endUtc.getTime() <= startUtc.getTime()) return [];

  const segments: GoogleCalendarActivityCandidate[] = [];
  let cursor = new Date(startUtc.getTime());

  // Cap at 31 daily segments per event to prevent runaway multi-month blocks
  for (let guard = 0; guard < 31 && cursor.getTime() < endUtc.getTime(); guard++) {
    const dayKey = wibDateKey(cursor);
    const nextDayStart = new Date(wibDateKeyToUtc(dayKey).getTime() + 86_400_000);
    const segEnd = endUtc.getTime() < nextDayStart.getTime() ? endUtc : nextDayStart;

    if (dayKey >= windowStartDate && dayKey <= windowEndDate) {
      const startParts = toWibParts(cursor);
      const startMinute = startParts.hour * 60 + startParts.minute;
      const endMinute =
        segEnd.getTime() >= nextDayStart.getTime()
          ? 1440
          : toWibParts(segEnd).hour * 60 + toWibParts(segEnd).minute;

      if (endMinute > startMinute && startMinute >= 0 && startMinute <= 1439) {
        segments.push({
          label,
          date: dayKey,
          startMinute,
          endMinute: Math.min(1440, endMinute),
        });
      }
    }

    cursor = nextDayStart;
  }

  return segments;
}

export function activitySignature(a: {
  label: string;
  date: string | null;
  startMinute: number;
  endMinute: number;
}): string {
  return `${a.date ?? ''}|${a.startMinute}|${a.endMinute}|${a.label.trim().toLowerCase()}`;
}

export function isGoogleCalendarImportedActivity(activity: Activity): boolean {
  return (
    activity.kind === 'event' &&
    activity.date !== null &&
    activity.label.startsWith(GCAL_LABEL_PREFIX)
  );
}

/**
 * Mengambil seluruh acara dari Google Calendar pengguna (primary) untuk `horizonDays`
 * hari ke depan (default 30 hari) dan mengonversinya menjadi segmen harian WIB
 * agar dapat ditampilkan langsung di kalender & jadwal WaktuTugas.
 */
export async function fetchGoogleCalendarActivities(params: {
  accessToken: string;
  now?: Date;
  horizonDays?: number;
  fetcher?: typeof fetch;
}): Promise<GoogleCalendarActivityCandidate[]> {
  const {
    accessToken,
    now = new Date(),
    horizonDays = 30,
    fetcher = fetch,
  } = params;

  const startDateKey = wibDateKey(now);
  const windowStartUtc = wibDateKeyToUtc(startDateKey);
  const windowEndUtc = new Date(
    windowStartUtc.getTime() + horizonDays * 86_400_000,
  );
  const endDateKey = wibDateKey(new Date(windowEndUtc.getTime() - 1000));

  const rawEvents: GoogleCalendarListedEvent[] = [];
  let pageToken: string | undefined;

  do {
    const query = new URLSearchParams({
      singleEvents: 'true',
      orderBy: 'startTime',
      maxResults: '250',
      timeMin: windowStartUtc.toISOString(),
      timeMax: windowEndUtc.toISOString(),
    });
    if (pageToken) {
      query.set('pageToken', pageToken);
    }

    let res: Response;
    try {
      res = await fetcher(
        `https://www.googleapis.com/calendar/v3/calendars/primary/events?${query.toString()}`,
        {
          method: 'GET',
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );
    } catch {
      throw new GoogleCalendarSyncError(
        'network',
        'Tidak dapat terhubung ke Google Calendar. Periksa koneksi internet Anda.',
      );
    }

    if (res.status === 401 || res.status === 403) {
      throw await classifyGoogleError(res.status, res);
    }
    if (!res.ok) {
      throw await classifyGoogleError(res.status, res);
    }

    const body = (await res.json()) as {
      items?: GoogleCalendarListedEvent[];
      nextPageToken?: string;
    };
    if (Array.isArray(body.items)) {
      rawEvents.push(...body.items);
    }
    pageToken = body.nextPageToken;
  } while (pageToken);

  const deduped = new Map<string, GoogleCalendarActivityCandidate>();

  for (const ev of rawEvents) {
    if (ev.status === 'cancelled') continue;
    if (ev.extendedProperties?.private?.source === 'waktutugas') continue;

    const label = formatGcalLabel(ev.summary);

    if (ev.start?.dateTime && ev.end?.dateTime) {
      const startUtc = new Date(ev.start.dateTime);
      const endUtc = new Date(ev.end.dateTime);
      if (Number.isNaN(startUtc.getTime()) || Number.isNaN(endUtc.getTime())) {
        continue;
      }
      for (const seg of splitInstantRangeToWibSegments(
        startUtc,
        endUtc,
        label,
        startDateKey,
        endDateKey,
      )) {
        deduped.set(activitySignature(seg), seg);
      }
    } else if (ev.start?.date && ev.end?.date) {
      // All-day event: end.date is exclusive in Google Calendar API
      let cursorUtc = wibDateKeyToUtc(ev.start.date);
      const endExclusiveUtc = wibDateKeyToUtc(ev.end.date);
      for (let guard = 0; guard < 31 && cursorUtc.getTime() < endExclusiveUtc.getTime(); guard++) {
        const dayKey = wibDateKey(cursorUtc);
        if (dayKey >= startDateKey && dayKey <= endDateKey) {
          const seg: GoogleCalendarActivityCandidate = {
            label,
            date: dayKey,
            startMinute: 0,
            endMinute: 1440,
          };
          deduped.set(activitySignature(seg), seg);
        }
        cursorUtc = new Date(cursorUtc.getTime() + 86_400_000);
      }
    }
  }

  return [...deduped.values()];
}
