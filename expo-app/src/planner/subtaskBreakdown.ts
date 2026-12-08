import type { Subtask } from './models';

export type TaskArchetype = 'writing' | 'presentation' | 'coding' | 'exam' | 'general';

const ARCHETYPE_STEPS: Record<TaskArchetype, readonly string[]> = {
  writing: [
    'Pahami instruksi & kumpulkan referensi utama',
    'Susun kerangka dan poin inti tulisan',
    'Tulis draf bagian utama',
    'Lengkapi kesimpulan & daftar pustaka',
    'Review akhir, rapikan format, & siap kumpulkan',
  ],
  presentation: [
    'Pahami topik & rangkum poin materi inti',
    'Susun alur dan draf isi setiap slide',
    'Rapikan visual, contoh, & desain slide',
    'Latihan penyampaian & cek kesesuaian durasi',
    'Cek akhir file presentasi sebelum tampil',
  ],
  coding: [
    'Pahami spesifikasi & siapkan struktur proyek',
    'Implementasikan logika/fitur inti',
    'Uji coba skenario normal & kasus batas (edge case)',
    'Perbaiki bug & rapikan kode',
    'Siapkan dokumentasi singkat / hasil pengujian',
  ],
  exam: [
    'Petakan daftar bab & topik yang diujikan',
    'Buat ringkasan konsep inti & rumus penting',
    'Kerjakan latihan soal atau contoh kasus',
    'Evaluasi jawaban keliru & perkuat bagian lemah',
    'Review kilat catatan akhir',
  ],
  general: [
    'Pahami instruksi tugas & siapkan bahan yang diperlukan',
    'Kerjakan bagian inti tahap pertama',
    'Lanjutkan & lengkapi bagian utama',
    'Periksa kelengkapan hasil terhadap rubrik tugas',
    'Finalisasi & siap dikumpulkan',
  ],
};

export function detectTaskArchetype(
  title: string,
  course?: string | null,
): TaskArchetype {
  const hay = `${title} ${course ?? ''}`.toLowerCase();
  if (/(presentasi|slide|ppt|powerpoint|pitch|seminar|paparan)/.test(hay)) {
    return 'presentation';
  }
  if (/(coding|kode|program|aplikasi|web|api|database|sql|praktikum|algoritma|git|react|flutter|python|java)/.test(hay)) {
    return 'coding';
  }
  if (/(ujian|kuis|quiz|uts|uas|latihan soal|tryout|remedial|hafalan)/.test(hay)) {
    return 'exam';
  }
  if (/(makalah|esai|essay|laporan|skripsi|jurnal|artikel|rangkuman|resume|review|paper|bab\s*\d)/.test(hay)) {
    return 'writing';
  }
  return 'general';
}

export function suggestSubtaskBreakdown(params: {
  title: string;
  course?: string | null;
  remainingMinutes: number;
  existingSubtasks?: readonly Pick<Subtask, 'title'>[];
}): { archetype: TaskArchetype; steps: string[] } {
  const { title, course, remainingMinutes, existingSubtasks = [] } = params;
  const archetype = detectTaskArchetype(title, course);
  const template = ARCHETYPE_STEPS[archetype];

  const desiredCount =
    remainingMinutes <= 45 ? 2 : remainingMinutes <= 90 ? 3 : remainingMinutes <= 150 ? 4 : 5;
  const selected =
    desiredCount === 2
      ? [template[0], template[template.length - 1]]
      : desiredCount === 3
        ? [template[0], template[2], template[template.length - 1]]
        : template.slice(0, desiredCount);

  const perStepMinutes = Math.max(
    10,
    Math.round(Math.max(15, remainingMinutes) / selected.length / 5) * 5,
  );

  const existingNormalized = new Set(
    existingSubtasks.map((s) => s.title.trim().toLowerCase()),
  );

  const steps: string[] = [];
  for (const base of selected) {
    const label = `${base} (±${perStepMinutes} mnt)`.slice(0, 120);
    if (
      existingNormalized.has(label.toLowerCase()) ||
      existingNormalized.has(base.toLowerCase())
    ) {
      continue;
    }
    existingNormalized.add(label.toLowerCase());
    steps.push(label);
  }

  return { archetype, steps };
}
