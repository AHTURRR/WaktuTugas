import { FocusMode } from './models';
import {
  MAX_NOTE_LENGTH,
  NoteBlock,
  createNoteBlock,
  serializeNoteBlocks,
} from './noteBlocks';

export type TaskArchetype =
  | 'coding'
  | 'paper'
  | 'presentation'
  | 'exam'
  | 'review'
  | 'group'
  | 'general';

export interface CopilotEstimate {
  readonly minutes: number;
  readonly focusMode: FocusMode;
  readonly sessionPlan: string;
  readonly reason: string;
}

export function detectTaskArchetype(
  title: string,
  course?: string | null,
): TaskArchetype {
  const combined = `${title} ${course ?? ''}`.toLowerCase();
  if (
    /\b(coding|kode|program|aplikasi|api|backend|frontend|database|erd|sql|web|mobile|flutter|react|praktikum|lab|algoritma|jaringan)\b/i.test(
      combined,
    )
  ) {
    return 'coding';
  }
  if (
    /\b(makalah|esai|essay|paper|skripsi|proposal|artikel|karya ilmiah|laporan)\b/i.test(
      combined,
    )
  ) {
    return 'paper';
  }
  if (/\b(presentasi|ppt|slide|pitch|demo|video)\b/i.test(combined)) {
    return 'presentation';
  }
  if (/\b(uts|uas|ujian|kuis|quiz|tryout|tes)\b/i.test(combined)) {
    return 'exam';
  }
  if (/\b(resume|rangkum|ringkas|review|baca|jurnal|buku)\b/i.test(combined)) {
    return 'review';
  }
  if (/\b(kelompok|tim|diskusi|kolaborasi)\b/i.test(combined)) {
    return 'group';
  }
  return 'general';
}

export function generateCopilotOutlineBlocks(input: {
  title: string;
  course?: string | null;
}): NoteBlock[] {
  const cleanTitle = input.title.trim() || 'Tugas Kuliah';
  const archetype = detectTaskArchetype(cleanTitle, input.course);

  switch (archetype) {
    case 'coding':
      return [
        createNoteBlock('heading', `Rencana Teknis: ${cleanTitle.slice(0, 40)}`),
        createNoteBlock('todo', 'Pahami spesifikasi soal & input/output', false),
        createNoteBlock('todo', 'Susun struktur folder / skema data inti', false),
        createNoteBlock('todo', 'Implementasi fitur utama & uji kasus tepi', false),
        createNoteBlock('todo', 'Screenshot hasil & rapikan laporan/repo', false),
        createNoteBlock('callout', 'Commit bertahap agar progres aman'),
      ];
    case 'paper':
      return [
        createNoteBlock('heading', `Outline: ${cleanTitle.slice(0, 44)}`),
        createNoteBlock('todo', 'Kumpulkan 3–5 referensi jurnal kredibel', false),
        createNoteBlock('todo', 'Tulis pendahuluan & rumusan masalah', false),
        createNoteBlock('todo', 'Susun pembahasan utama dengan sitasi', false),
        createNoteBlock('todo', 'Tulis kesimpulan, daftar pustaka & cek typo', false),
        createNoteBlock('callout', 'Sisakan 20 menit terakhir untuk cek format & plagiasi'),
      ];
    case 'presentation':
      return [
        createNoteBlock('heading', `Slide: ${cleanTitle.slice(0, 46)}`),
        createNoteBlock('todo', 'Tentukan 3 pesan inti yang ingin disampaikan', false),
        createNoteBlock('todo', 'Desain slide ringkas (maks 6 poin per slide)', false),
        createNoteBlock('todo', 'Siapkan contoh visual atau demo singkat', false),
        createNoteBlock('todo', 'Latihan bicara & ukur durasi presentasi', false),
      ];
    case 'exam':
      return [
        createNoteBlock('heading', `Target Belajar: ${cleanTitle.slice(0, 40)}`),
        createNoteBlock('todo', 'Daftar semua topik/bab yang masuk kisi-kisi', false),
        createNoteBlock('todo', 'Buat rangkuman 1 halaman rumus/konsep inti', false),
        createNoteBlock('todo', 'Kerjakan latihan soal dengan timer', false),
        createNoteBlock('todo', 'Ulangi khusus soal yang masih salah', false),
        createNoteBlock('callout', 'Active recall lebih efektif daripada sekadar membaca ulang'),
      ];
    case 'review':
      return [
        createNoteBlock('heading', `Ringkasan: ${cleanTitle.slice(0, 44)}`),
        createNoteBlock('todo', 'Baca cepat abstrak, subjudul & kesimpulan', false),
        createNoteBlock('todo', 'Catat 3–5 poin temuan/argumen utama', false),
        createNoteBlock('todo', 'Tulis tanggapan kritis 1 paragraf', false),
      ];
    case 'group':
      return [
        createNoteBlock('heading', `Koordinasi: ${cleanTitle.slice(0, 42)}`),
        createNoteBlock('todo', 'Sepakati pembagian tugas & batas kumpul internal', false),
        createNoteBlock('todo', 'Selesaikan bagian sendiri lebih awal', false),
        createNoteBlock('todo', 'Gabungkan dokumen & samakan format akhir', false),
      ];
    default:
      return [
        createNoteBlock('heading', `Langkah: ${cleanTitle.slice(0, 44)}`),
        createNoteBlock('todo', 'Baca instruksi & kriteria penilaian', false),
        createNoteBlock('todo', 'Kerjakan bagian inti terlebih dahulu', false),
        createNoteBlock('todo', 'Periksa ulang kelengkapan & unggah tepat waktu', false),
      ];
  }
}

export function suggestCopilotEstimate(input: {
  title: string;
  course?: string | null;
  currentNotes?: string;
}): CopilotEstimate {
  const archetype = detectTaskArchetype(input.title, input.course);
  const wordBonus =
    (input.currentNotes ?? '').trim().length > 250 ? 30 : 0;

  switch (archetype) {
    case 'coding':
      return {
        minutes: 150 + wordBonus,
        focusMode: 'deep',
        sessionPlan: '3 sesi × 50m',
        reason: 'Tugas teknis/praktikum butuh waktu coding + debugging.',
      };
    case 'paper':
      return {
        minutes: 180 + wordBonus,
        focusMode: 'deep',
        sessionPlan: '3 sesi × 60m',
        reason: 'Penulisan makalah mencakup riset sumber, draf, dan sitasi.',
      };
    case 'exam':
      return {
        minutes: 180 + wordBonus,
        focusMode: 'deep',
        sessionPlan: '3 sesi × 60m',
        reason: 'Persiapan ujian paling efektif dipecah ke beberapa sesi fokus.',
      };
    case 'presentation':
      return {
        minutes: 120,
        focusMode: 'standard',
        sessionPlan: '2 sesi × 60m',
        reason: 'Cukup untuk menyusun materi slide dan latihan bicara.',
      };
    case 'review':
      return {
        minutes: 60,
        focusMode: 'light',
        sessionPlan: '2 sesi × 30m',
        reason: 'Bisa dicicil ringan untuk membaca dan merangkum poin inti.',
      };
    case 'group':
      return {
        minutes: 90,
        focusMode: 'light',
        sessionPlan: '2 sesi × 45m',
        reason: 'Mencakup pengerjaan bagian sendiri dan sinkronisasi tim.',
      };
    default:
      return {
        minutes: 90,
        focusMode: 'standard',
        sessionPlan: '2 sesi × 45m',
        reason: 'Estimasi seimbang dengan jeda istirahat singkat.',
      };
  }
}

export function generateCopilotStrategyBlock(input: {
  deadlineAt?: Date | null;
  now?: Date;
}): NoteBlock {
  const now = input.now ?? new Date();
  if (!input.deadlineAt) {
    return createNoteBlock(
      'callout',
      'Strategi: Mulai 25 menit pertama tanpa distraksi (Pomodoro) untuk mematahkan rasa malas.',
    );
  }
  const hoursLeft =
    (input.deadlineAt.getTime() - now.getTime()) / (60 * 60 * 1000);

  if (hoursLeft <= 24) {
    return createNoteBlock(
      'callout',
      'Mode Sprint (<24 jam): Fokus 20% bagian paling bernilai dulu, tutup tab lain, kerjakan blok 45m.',
    );
  }
  if (hoursLeft <= 72) {
    return createNoteBlock(
      'callout',
      'Strategi 2–3 Hari: Selesaikan draf 70% hari ini, revisi & finalisasi H-1 sebelum tenggat.',
    );
  }
  return createNoteBlock(
    'callout',
    'Strategi Anti-SKS: Cicil 30–45 menit per hari agar selesai santai 2 hari sebelum tenggat.',
  );
}

export function serializeWithinLimit(blocks: readonly NoteBlock[]): string {
  return serializeNoteBlocks(blocks).slice(0, MAX_NOTE_LENGTH);
}
