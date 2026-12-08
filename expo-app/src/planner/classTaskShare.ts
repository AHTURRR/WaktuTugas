import { FocusMode, Task } from './models';
import { dateTimeLabel } from './time';

export const CLASS_SHARE_TOKEN_PREFIX = 'WT1:';
export const DEFAULT_CLASS_SHARE_BASE_URL = 'https://waktutugas.vercel.app';
export const MAX_SHARED_CLASS_TASKS = 30;

export interface SharedClassTaskItem {
  readonly title: string;
  readonly course: string | null;
  readonly deadlineIso: string;
  readonly remainingMinutes: number;
  readonly focusMode: FocusMode;
  readonly notes: string | null;
}

export interface SharedClassTaskPack {
  readonly version: 1;
  readonly className: string | null;
  readonly tasks: readonly SharedClassTaskItem[];
}

export type DecodeClassTaskResult =
  | { readonly ok: true; readonly pack: SharedClassTaskPack }
  | { readonly ok: false; readonly error: string };

interface WireTask {
  n: string;
  k?: string;
  d: string;
  m: number;
  f?: 's' | 'd' | 'l';
  o?: string;
}

interface WirePack {
  v: 1;
  c?: string;
  t: WireTask[];
}

const BASE64_ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function utf8ToBytes(str: string): Uint8Array {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(str);
  }
  const bytes: number[] = [];
  for (let i = 0; i < str.length; i++) {
    let code = str.charCodeAt(i);
    if (code < 0x80) {
      bytes.push(code);
    } else if (code < 0x800) {
      bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else if (code >= 0xd800 && code <= 0xdbff && i + 1 < str.length) {
      const next = str.charCodeAt(++i);
      code = 0x10000 + (((code & 0x3ff) << 10) | (next & 0x3ff));
      bytes.push(
        0xf0 | (code >> 18),
        0x80 | ((code >> 12) & 0x3f),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f),
      );
    } else {
      bytes.push(
        0xe0 | (code >> 12),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f),
      );
    }
  }
  return new Uint8Array(bytes);
}

function bytesToUtf8(bytes: Uint8Array): string {
  if (typeof TextDecoder !== 'undefined') {
    return new TextDecoder().decode(bytes);
  }
  let out = '';
  let i = 0;
  while (i < bytes.length) {
    const b0 = bytes[i++];
    if (b0 < 0x80) {
      out += String.fromCharCode(b0);
    } else if ((b0 & 0xe0) === 0xc0 && i < bytes.length) {
      const b1 = bytes[i++];
      out += String.fromCharCode(((b0 & 0x1f) << 6) | (b1 & 0x3f));
    } else if ((b0 & 0xf0) === 0xe0 && i + 1 < bytes.length) {
      const b1 = bytes[i++];
      const b2 = bytes[i++];
      out += String.fromCharCode(
        ((b0 & 0x0f) << 12) | ((b1 & 0x3f) << 6) | (b2 & 0x3f),
      );
    } else if ((b0 & 0xf8) === 0xf0 && i + 2 < bytes.length) {
      const b1 = bytes[i++];
      const b2 = bytes[i++];
      const b3 = bytes[i++];
      const cp =
        (((b0 & 0x07) << 18) |
          ((b1 & 0x3f) << 12) |
          ((b2 & 0x3f) << 6) |
          (b3 & 0x3f)) -
        0x10000;
      out += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 0x3ff));
    }
  }
  return out;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const has1 = i + 1 < bytes.length;
    const has2 = i + 2 < bytes.length;
    const b1 = has1 ? bytes[i + 1] : 0;
    const b2 = has2 ? bytes[i + 2] : 0;
    const triple = (b0 << 16) | (b1 << 8) | b2;
    out += BASE64_ALPHABET[(triple >> 18) & 0x3f];
    out += BASE64_ALPHABET[(triple >> 12) & 0x3f];
    if (has1) out += BASE64_ALPHABET[(triple >> 6) & 0x3f];
    if (has2) out += BASE64_ALPHABET[triple & 0x3f];
  }
  return out.replace(/\+/g, '-').replace(/\//g, '_');
}

function base64UrlToBytes(input: string): Uint8Array | null {
  const cleaned = input.replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '');
  if (!cleaned || cleaned.length % 4 === 1) return null;
  const out: number[] = [];
  for (let i = 0; i < cleaned.length; i += 4) {
    const c0 = BASE64_ALPHABET.indexOf(cleaned[i]);
    const c1 = BASE64_ALPHABET.indexOf(cleaned[i + 1]);
    const has2 = i + 2 < cleaned.length;
    const has3 = i + 3 < cleaned.length;
    const c2 = has2 ? BASE64_ALPHABET.indexOf(cleaned[i + 2]) : 0;
    const c3 = has3 ? BASE64_ALPHABET.indexOf(cleaned[i + 3]) : 0;
    if (c0 < 0 || c1 < 0 || (has2 && c2 < 0) || (has3 && c3 < 0)) {
      return null;
    }
    const triple = (c0 << 18) | (c1 << 12) | (c2 << 6) | c3;
    out.push((triple >> 16) & 0xff);
    if (has2) out.push((triple >> 8) & 0xff);
    if (has3) out.push(triple & 0xff);
  }
  return new Uint8Array(out);
}

function clampMinutes(value: number): number {
  if (!Number.isFinite(value)) return 60;
  return Math.max(15, Math.min(2400, Math.round(value)));
}

function trimOptional(value: string | null | undefined, maxLen: number): string | null {
  const trimmed = (value ?? '').trim();
  if (!trimmed) return null;
  return trimmed.slice(0, maxLen);
}

export function buildClassTaskPack(
  tasks: readonly Task[],
  className?: string | null,
): SharedClassTaskPack {
  const limited = tasks.slice(0, MAX_SHARED_CLASS_TASKS);
  return {
    version: 1,
    className: trimOptional(className, 40),
    tasks: limited.map((t) => ({
      title: t.title.trim().slice(0, 120),
      course: trimOptional(t.course, 60),
      deadlineIso: t.deadlineAt.toISOString(),
      remainingMinutes: clampMinutes(
        t.remainingMinutes > 0 ? t.remainingMinutes : 60,
      ),
      focusMode: t.focusMode,
      notes: trimOptional(t.notes, 200),
    })),
  };
}

export function encodeClassTaskPack(pack: SharedClassTaskPack): string {
  const wire: WirePack = {
    v: 1,
    t: pack.tasks.slice(0, MAX_SHARED_CLASS_TASKS).map((item) => {
      const entry: WireTask = {
        n: item.title.trim().slice(0, 120),
        d: item.deadlineIso,
        m: clampMinutes(item.remainingMinutes),
      };
      if (item.course) entry.k = item.course.trim().slice(0, 60);
      if (item.focusMode === 'deep') entry.f = 'd';
      else if (item.focusMode === 'light') entry.f = 'l';
      if (item.notes) entry.o = item.notes.trim().slice(0, 200);
      return entry;
    }),
  };
  if (pack.className) {
    wire.c = pack.className.trim().slice(0, 40);
  }
  const bytes = utf8ToBytes(JSON.stringify(wire));
  return `${CLASS_SHARE_TOKEN_PREFIX}${bytesToBase64Url(bytes)}`;
}

export function buildClassShareUrl(
  pack: SharedClassTaskPack,
  baseUrl: string = DEFAULT_CLASS_SHARE_BASE_URL,
): string {
  const token = encodeClassTaskPack(pack);
  const cleanBase = baseUrl.replace(/\/+$/, '');
  return `${cleanBase}/tasks?kelas=${encodeURIComponent(token)}`;
}

export function formatClassShareMessage(
  pack: SharedClassTaskPack,
  baseUrl: string = DEFAULT_CLASS_SHARE_BASE_URL,
): string {
  const token = encodeClassTaskPack(pack);
  const url = buildClassShareUrl(pack, baseUrl);
  const header = pack.className
    ? `Daftar Tugas Kelas (${pack.className})`
    : 'Daftar Tugas Kelas';
  const lines = pack.tasks.map((item, idx) => {
    const coursePart = item.course ? ` — ${item.course}` : '';
    const deadlineText = dateTimeLabel(new Date(item.deadlineIso));
    return `${idx + 1}. ${item.title}${coursePart} (Deadline: ${deadlineText} · ${item.remainingMinutes} mnt)`;
  });
  return [
    header,
    ...lines,
    '',
    'Impor langsung 1 klik di WaktuTugas:',
    url,
    '',
    'Atau salin kode ini lalu tempel di menu Impor Kelas:',
    token,
  ].join('\n');
}

function extractTokenCandidate(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const urlMatch = trimmed.match(/[?&]kelas=([^\s&#]+)/i);
  if (urlMatch?.[1]) {
    try {
      const decoded = decodeURIComponent(urlMatch[1]).trim();
      if (decoded.startsWith(CLASS_SHARE_TOKEN_PREFIX)) {
        return decoded.slice(CLASS_SHARE_TOKEN_PREFIX.length);
      }
      return decoded;
    } catch {
      const fallback = urlMatch[1].trim();
      return fallback.startsWith(CLASS_SHARE_TOKEN_PREFIX)
        ? fallback.slice(CLASS_SHARE_TOKEN_PREFIX.length)
        : fallback;
    }
  }

  const tokenMatch = trimmed.match(/WT1:([A-Za-z0-9_-]+)/);
  if (tokenMatch?.[1]) {
    return tokenMatch[1];
  }

  if (/^[A-Za-z0-9_-]{16,}$/.test(trimmed)) {
    return trimmed;
  }

  return null;
}

export function decodeClassTaskInput(raw: string): DecodeClassTaskResult {
  const payload = extractTokenCandidate(raw);
  if (!payload) {
    return {
      ok: false,
      error:
        'Kode atau link tugas kelas tidak ditemukan. Tempel pesan WA, link, atau kode WT1:... dari teman sekelas.',
    };
  }

  const bytes = base64UrlToBytes(payload);
  if (!bytes) {
    return {
      ok: false,
      error: 'Format kode tugas kelas rusak atau terpotong. Minta teman mengirim ulang.',
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(bytesToUtf8(bytes));
  } catch {
    return {
      ok: false,
      error: 'Kode tugas kelas tidak bisa dibaca. Pastikan seluruh kode tersalin utuh.',
    };
  }

  if (
    !parsed ||
    typeof parsed !== 'object' ||
    (parsed as WirePack).v !== 1 ||
    !Array.isArray((parsed as WirePack).t)
  ) {
    return {
      ok: false,
      error: 'Versi paket tugas kelas tidak dikenali.',
    };
  }

  const wire = parsed as WirePack;
  const items: SharedClassTaskItem[] = [];
  for (const rawItem of wire.t.slice(0, MAX_SHARED_CLASS_TASKS)) {
    if (!rawItem || typeof rawItem !== 'object') continue;
    const title = typeof rawItem.n === 'string' ? rawItem.n.trim().slice(0, 120) : '';
    const deadlineRaw = typeof rawItem.d === 'string' ? rawItem.d.trim() : '';
    const deadlineDate = new Date(deadlineRaw);
    if (!title || Number.isNaN(deadlineDate.getTime())) continue;

    items.push({
      title,
      course: trimOptional(typeof rawItem.k === 'string' ? rawItem.k : null, 60),
      deadlineIso: deadlineDate.toISOString(),
      remainingMinutes: clampMinutes(Number(rawItem.m)),
      focusMode:
        rawItem.f === 'l'
          ? 'light'
          : rawItem.f === 'd'
            ? 'deep'
            : 'standard',
      notes: trimOptional(typeof rawItem.o === 'string' ? rawItem.o : null, 200),
    });
  }

  if (items.length === 0) {
    return {
      ok: false,
      error: 'Tidak ada tugas valid di dalam kode ini.',
    };
  }

  return {
    ok: true,
    pack: {
      version: 1,
      className: trimOptional(typeof wire.c === 'string' ? wire.c : null, 40),
      tasks: items,
    },
  };
}

function taskSignature(
  title: string,
  course: string | null | undefined,
  deadline: Date,
): string {
  const normTitle = title.trim().toLowerCase().replace(/\s+/g, ' ');
  const normCourse = (course ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
  const minuteBucket = Math.floor(deadline.getTime() / 60000);
  return `${normTitle}|${normCourse}|${minuteBucket}`;
}

export function findDuplicateTaskIndices(
  incoming: readonly SharedClassTaskItem[],
  existingTasks: readonly Task[],
): ReadonlySet<number> {
  const existingSignatures = new Set(
    existingTasks.map((t) => taskSignature(t.title, t.course, t.deadlineAt)),
  );
  const dupes = new Set<number>();
  incoming.forEach((item, idx) => {
    const sig = taskSignature(item.title, item.course, new Date(item.deadlineIso));
    if (existingSignatures.has(sig)) {
      dupes.add(idx);
    }
  });
  return dupes;
}
