import { FocusMode } from './models';
import { toWibParts, wibDateToUtc } from './time';

export interface ParsedAnnouncementTask {
  id: string;
  title: string;
  course: string | null;
  deadlineAt: Date;
  estimatedMinutes: number;
  focusMode: FocusMode;
  referenceUrl: string | null;
  notes: string;
  confidence: 'high' | 'medium';
}

const MONTHS_ID_MAP: Record<string, number> = {
  januari: 1,
  jan: 1,
  februari: 2,
  feb: 2,
  maret: 3,
  mar: 3,
  april: 4,
  apr: 4,
  mei: 5,
  may: 5,
  juni: 6,
  jun: 6,
  juli: 7,
  jul: 7,
  agustus: 8,
  agu: 8,
  agt: 8,
  aug: 8,
  september: 9,
  sep: 9,
  sept: 9,
  oktober: 10,
  okt: 10,
  oct: 10,
  november: 11,
  nov: 11,
  desember: 12,
  des: 12,
  dec: 12,
};

// ISO weekday: 1 = Monday .. 7 = Sunday
const WEEKDAYS_ID_MAP: Record<string, number> = {
  senin: 1,
  selasa: 2,
  rabu: 3,
  kamis: 4,
  jumat: 5,
  "jum'at": 5,
  sabtu: 6,
  minggu: 7,
  ahad: 7,
};

const URL_REGEX = /https?:\/\/[^\s<>()]+/i;

function extractUrl(text: string): string | null {
  const match = text.match(URL_REGEX);
  if (!match) return null;
  return match[0].replace(/[.,;!?)]+$/, '');
}

function extractTimeWib(text: string): { hour: number; minute: number; found: boolean } {
  // Matches: "jam 23:59", "pukul 18.00", "23:59 WIB", "15.30"
  const explicit = text.match(
    /(?:jam|pukul|pkl\.?)\s*(\d{1,2})(?:[:.](\d{2}))?/i,
  );
  if (explicit) {
    const h = Math.min(23, Math.max(0, Number(explicit[1])));
    const m = explicit[2] ? Math.min(59, Math.max(0, Number(explicit[2]))) : 0;
    return { hour: h, minute: m, found: true };
  }

  const clockOnly = text.match(/\b([01]?\d|2[0-3])[:.]([0-5]\d)\s*(?:wib)?\b/i);
  if (clockOnly) {
    return {
      hour: Number(clockOnly[1]),
      minute: Number(clockOnly[2]),
      found: true,
    };
  }

  return { hour: 23, minute: 59, found: false };
}

function isValidWibCalendarDate(
  year: number,
  month: number,
  day: number,
): boolean {
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const probe = wibDateToUtc(year, month, day, 12, 0);
  const parts = toWibParts(probe);
  return parts.year === year && parts.month === month && parts.day === day;
}

function extractDeadlineUtc(
  text: string,
  now: Date,
): { deadlineAt: Date; foundDate: boolean } {
  const lower = text.toLowerCase();
  const nowParts = toWibParts(now);
  const { hour, minute } = extractTimeWib(text);

  // 1. YYYY-MM-DD
  const isoMatch = text.match(/\b(20\d{2})-(\d{1,2})-(\d{1,2})\b/);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const mo = Number(isoMatch[2]);
    const d = Number(isoMatch[3]);
    if (isValidWibCalendarDate(y, mo, d)) {
      return {
        deadlineAt: wibDateToUtc(y, mo, d, hour, minute),
        foundDate: true,
      };
    }
  }

  // 2. DD Month [YYYY] (e.g., "26 Desember 2026" or "26 Des")
  const monthNames = Object.keys(MONTHS_ID_MAP).join('|');
  const namedDateRegex = new RegExp(
    `\\b(\\d{1,2})\\s+(${monthNames})(?:\\s+(20\\d{2}))?\\b`,
    'i',
  );
  const namedMatch = lower.match(namedDateRegex);
  if (namedMatch) {
    const day = Number(namedMatch[1]);
    const month = MONTHS_ID_MAP[namedMatch[2].toLowerCase()];
    let year = namedMatch[3] ? Number(namedMatch[3]) : nowParts.year;
    if (isValidWibCalendarDate(year, month, day)) {
      if (!namedMatch[3]) {
        const candidate = wibDateToUtc(year, month, day, hour, minute);
        // If date already passed by more than 30 days, roll over to next year
        if (candidate.getTime() < now.getTime() - 30 * 24 * 60 * 60 * 1000) {
          year += 1;
        }
      }
      if (isValidWibCalendarDate(year, month, day)) {
        return {
          deadlineAt: wibDateToUtc(year, month, day, hour, minute),
          foundDate: true,
        };
      }
    }
  }

  // 3. DD/MM[/YYYY] or DD-MM[-YYYY]
  const slashMatch = text.match(/\b(\d{1,2})[/-](\d{1,2})(?:[/-](20\d{2}))?\b/);
  if (slashMatch) {
    const day = Number(slashMatch[1]);
    const month = Number(slashMatch[2]);
    let year = slashMatch[3] ? Number(slashMatch[3]) : nowParts.year;
    if (isValidWibCalendarDate(year, month, day)) {
      if (!slashMatch[3]) {
        const candidate = wibDateToUtc(year, month, day, hour, minute);
        if (candidate.getTime() < now.getTime() - 30 * 24 * 60 * 60 * 1000) {
          year += 1;
        }
      }
      if (isValidWibCalendarDate(year, month, day)) {
        return {
          deadlineAt: wibDateToUtc(year, month, day, hour, minute),
          foundDate: true,
        };
      }
    }
  }

  // 4. Relative words: hari ini, besok, lusa, minggu depan
  if (/\bhari ini\b/i.test(lower)) {
    return {
      deadlineAt: wibDateToUtc(
        nowParts.year,
        nowParts.month,
        nowParts.day,
        hour,
        minute,
      ),
      foundDate: true,
    };
  }
  if (/\bbesok\b/i.test(lower)) {
    return {
      deadlineAt: wibDateToUtc(
        nowParts.year,
        nowParts.month,
        nowParts.day + 1,
        hour,
        minute,
      ),
      foundDate: true,
    };
  }
  if (/\blusa\b/i.test(lower)) {
    return {
      deadlineAt: wibDateToUtc(
        nowParts.year,
        nowParts.month,
        nowParts.day + 2,
        hour,
        minute,
      ),
      foundDate: true,
    };
  }
  if (/\bminggu depan\b/i.test(lower)) {
    return {
      deadlineAt: wibDateToUtc(
        nowParts.year,
        nowParts.month,
        nowParts.day + 7,
        hour,
        minute,
      ),
      foundDate: true,
    };
  }

  // 5. Named weekday (Senin .. Minggu)
  const weekdayPattern = new RegExp(
    `\\b(${Object.keys(WEEKDAYS_ID_MAP).join('|')})\\b`,
    'i',
  );
  const wdMatch = lower.match(weekdayPattern);
  if (wdMatch) {
    const targetWd = WEEKDAYS_ID_MAP[wdMatch[1].toLowerCase()];
    let delta = targetWd - nowParts.weekday;
    if (delta <= 0) delta += 7;
    return {
      deadlineAt: wibDateToUtc(
        nowParts.year,
        nowParts.month,
        nowParts.day + delta,
        hour,
        minute,
      ),
      foundDate: true,
    };
  }

  // Default fallback: 3 days from now at 23:59 WIB
  return {
    deadlineAt: wibDateToUtc(
      nowParts.year,
      nowParts.month,
      nowParts.day + 3,
      hour,
      minute,
    ),
    foundDate: false,
  };
}

function extractCourse(text: string): string | null {
  // Pattern 1: [Mata Kuliah] at start
  const bracket = text.match(/\[([^\]]{2,50})\]/);
  if (bracket) return bracket[1].trim();

  // Pattern 2: "mata kuliah X", "matkul X", "MK X"
  const mkMatch = text.match(
    /(?:mata\s+kuliah|matkul|mk\.?)\s+([A-Za-z0-9 &/.-]{2,45}?)(?=\s*(?:ada\s+tugas|tugas|:|,|\.|;|\n|$))/i,
  );
  if (mkMatch) return mkMatch[1].trim();

  // Pattern 3: "Info tugas PBP:" or "Tugas Basis Data:"
  const colonMatch = text.match(
    /(?:info\s+)?tugas\s+([A-Za-z0-9 &/.-]{2,40})\s*:/i,
  );
  if (colonMatch) return colonMatch[1].trim();

  return null;
}

function estimateEffort(text: string): {
  estimatedMinutes: number;
  focusMode: FocusMode;
} {
  const lower = text.toLowerCase();

  // Explicit duration hint like "2 jam" or "90 menit"
  const explicitHours = lower.match(/\b(\d{1,2})\s*jam\b/);
  if (explicitHours && !/(?:jam\s*\d|pukul)/i.test(explicitHours[0])) {
    const hrs = Number(explicitHours[1]);
    if (hrs >= 1 && hrs <= 8) {
      return {
        estimatedMinutes: hrs * 60,
        focusMode: hrs >= 2 ? 'deep' : 'standard',
      };
    }
  }
  const explicitMins = lower.match(/\b(\d{2,3})\s*(?:menit|mnt)\b/);
  if (explicitMins) {
    const mins = Math.min(480, Math.max(15, Number(explicitMins[1])));
    return {
      estimatedMinutes: mins,
      focusMode: mins >= 120 ? 'deep' : mins <= 60 ? 'light' : 'standard',
    };
  }

  if (/\b(makalah|essay|esai|paper|jurnal|skripsi|proposal)\b/i.test(lower)) {
    return { estimatedMinutes: 180, focusMode: 'deep' };
  }
  if (/\b(uts|uas|ujian|kuis|quiz)\b/i.test(lower)) {
    return { estimatedMinutes: 180, focusMode: 'deep' };
  }
  if (
    /\b(praktikum|coding|program|aplikasi|laporan|erd|database|api|project|proyek)\b/i.test(
      lower,
    )
  ) {
    return { estimatedMinutes: 150, focusMode: 'deep' };
  }
  if (/\b(presentasi|ppt|slide|video)\b/i.test(lower)) {
    return { estimatedMinutes: 120, focusMode: 'standard' };
  }
  if (/\b(resume|rangkum|ringkas|baca|review|kelompok|diskusi)\b/i.test(lower)) {
    return { estimatedMinutes: 60, focusMode: 'light' };
  }
  return { estimatedMinutes: 90, focusMode: 'standard' };
}

function cleanTaskTitle(rawSegment: string, course: string | null): string {
  let s = rawSegment
    .replace(URL_REGEX, '')
    .replace(/^\s*(?:\d+[.)]|[-•*])\s*/, '')
    .replace(
      /^(?:assalamu['’]?alaikum|selamat\s+(?:pagi|siang|sore|malam)|halo|hai|permisi|info|pengumuman|teman-?teman|mahasiswa|semuanya|rekan-?rekan)[\s,!.:-]*/gi,
      '',
    )
    .replace(
      /^(?:untuk\s+)?(?:mata\s+kuliah|matkul|mk\.?)\s+[A-Za-z0-9 &/.-]{2,45}?\s*(?:ada\s+tugas|:|,)?\s*/i,
      '',
    )
    .replace(/^(?:info\s+)?tugas\s+[A-Za-z0-9 &/.-]{2,40}\s*:\s*/i, '')
    .replace(/^(?:ada\s+tugas|tugasnya|harap|dimohon|tolong|silakan)\s+/i, '');

  // Strip deadline tail phrases
  s = s.replace(
    /(?:,|\.|;|\()?\s*(?:deadline|dl|tenggat|dikumpulkan|pengumpulan|batas\s+waktu|maksimal|maks\.?|paling\s+lambat)\b.*$/i,
    '',
  );

  s = s.replace(/\s+/g, ' ').replace(/^[\s,.:;-]+|[\s,.:;-]+$/g, '');

  if (s.length < 3) {
    s = course ? `Tugas ${course}` : 'Tugas kuliah';
  }
  if (s.length > 100) {
    s = `${s.slice(0, 97).trim()}…`;
  }
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/**
 * Splits a multi-task WhatsApp announcement (e.g. numbered list `1. ... 2. ...`
 * or bullet lines) into individual candidate task segments.
 */
function splitIntoSegments(raw: string): string[] {
  const normalized = raw.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];

  const lines = normalized
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const numberedOrBulleted = lines.filter((l) =>
    /^(?:\d+[.)]|[-•*])\s+/.test(l),
  );
  if (numberedOrBulleted.length >= 2) {
    return numberedOrBulleted;
  }

  return [normalized];
}

export function parseAnnouncementTasks(
  rawText: string,
  now: Date = new Date(),
): ParsedAnnouncementTask[] {
  const trimmed = rawText.trim();
  if (!trimmed) return [];

  const globalCourse = extractCourse(trimmed);
  const globalUrl = extractUrl(trimmed);
  const globalDeadline = extractDeadlineUtc(trimmed, now);
  const segments = splitIntoSegments(trimmed);

  return segments.map((segment, index) => {
    const course = extractCourse(segment) ?? globalCourse;
    const url = extractUrl(segment) ?? globalUrl;
    const segDeadline = extractDeadlineUtc(segment, now);
    const deadlineAt = segDeadline.foundDate
      ? segDeadline.deadlineAt
      : globalDeadline.foundDate
        ? globalDeadline.deadlineAt
        : segDeadline.deadlineAt;
    const foundDate = segDeadline.foundDate || globalDeadline.foundDate;
    const { estimatedMinutes, focusMode } = estimateEffort(segment);
    const title = cleanTaskTitle(segment, course);

    const noteBody = `> Sumber pengumuman\n${segment.slice(0, 420)}`;

    return {
      id: `ai-task-${index + 1}`,
      title,
      course,
      deadlineAt,
      estimatedMinutes,
      focusMode,
      referenceUrl: url,
      notes: noteBody.slice(0, 950),
      confidence: foundDate ? 'high' : 'medium',
    };
  });
}

export const SAMPLE_WA_ANNOUNCEMENT =
  'Assalamualaikum teman-teman, untuk mata kuliah Basis Data ada tugas membuat ERD dan normalisasi 3NF, deadline Jumat 26 Desember 2026 jam 23:59 WIB di https://lms.kampus.ac.id/tugas-erd';
