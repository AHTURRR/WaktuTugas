export type NoteBlockType =
  | 'paragraph'
  | 'heading'
  | 'todo'
  | 'bullet'
  | 'callout';

export interface NoteBlock {
  id: string;
  type: NoteBlockType;
  text: string;
  checked?: boolean;
}

export const MAX_NOTE_LENGTH = 1000;

export const NOTE_BLOCK_META: Record<
  NoteBlockType,
  { label: string; shortLabel: string; slash: string; placeholder: string }
> = {
  paragraph: {
    label: 'Paragraf',
    shortLabel: 'Teks',
    slash: '/teks',
    placeholder: 'Tulis catatan atau ketik /',
  },
  heading: {
    label: 'Judul',
    shortLabel: 'H1',
    slash: '/judul',
    placeholder: 'Judul bagian…',
  },
  todo: {
    label: 'Checklist',
    shortLabel: 'Todo',
    slash: '/todo',
    placeholder: 'Item checklist…',
  },
  bullet: {
    label: 'Poin',
    shortLabel: 'Poin',
    slash: '/poin',
    placeholder: 'Poin catatan…',
  },
  callout: {
    label: 'Catatan penting',
    shortLabel: 'Info',
    slash: '/info',
    placeholder: 'Sorotan penting…',
  },
};

export const NOTE_BLOCK_ORDER: readonly NoteBlockType[] = [
  'heading',
  'todo',
  'bullet',
  'callout',
  'paragraph',
];

let blockSeq = 0;

export function makeNoteBlockId(): string {
  blockSeq += 1;
  return `nb-${Date.now().toString(36)}-${blockSeq}`;
}

export function createNoteBlock(
  type: NoteBlockType = 'paragraph',
  text = '',
  checked = false,
): NoteBlock {
  return {
    id: makeNoteBlockId(),
    type,
    text,
    checked: type === 'todo' ? checked : undefined,
  };
}

/**
 * Parse markdown-like plain text from `task.notes` into Notion-style blocks.
 * Fully backwards compatible with existing plain-text notes.
 */
export function parseNoteBlocks(raw: string): NoteBlock[] {
  const normalized = (raw ?? '').replace(/\r\n/g, '\n');
  if (normalized.trim().length === 0) {
    return [createNoteBlock('paragraph', '')];
  }

  const lines = normalized.split('\n');
  const blocks: NoteBlock[] = [];

  for (const line of lines) {
    if (line.trim().length === 0) {
      continue;
    }

    const todoMatch = line.match(/^\s*-\s+\[([ xX])\]\s*(.*)$/);
    if (todoMatch) {
      blocks.push(
        createNoteBlock(
          'todo',
          todoMatch[2],
          todoMatch[1].toLowerCase() === 'x',
        ),
      );
      continue;
    }

    const headingMatch = line.match(/^\s*#{1,3}\s+(.*)$/);
    if (headingMatch) {
      blocks.push(createNoteBlock('heading', headingMatch[1]));
      continue;
    }

    const calloutMatch = line.match(/^\s*>\s*(.*)$/);
    if (calloutMatch) {
      blocks.push(createNoteBlock('callout', calloutMatch[1]));
      continue;
    }

    const bulletMatch = line.match(/^\s*[-*]\s+(.*)$/);
    if (bulletMatch) {
      blocks.push(createNoteBlock('bullet', bulletMatch[1]));
      continue;
    }

    blocks.push(createNoteBlock('paragraph', line));
  }

  return blocks.length > 0 ? blocks : [createNoteBlock('paragraph', '')];
}

/**
 * Serialize Notion-style blocks back into readable markdown text compatible with
 * Supabase `tasks.notes` (<= 1000 chars) and WhatsApp Bot.
 */
export function serializeNoteBlocks(blocks: readonly NoteBlock[]): string {
  const lines: string[] = [];
  for (const block of blocks) {
    const cleanText = block.text.replace(/\r?\n/g, ' ').trimEnd();
    if (cleanText.trim().length === 0) continue;

    switch (block.type) {
      case 'heading':
        lines.push(`# ${cleanText.trim()}`);
        break;
      case 'todo':
        lines.push(`- [${block.checked ? 'x' : ' '}] ${cleanText.trim()}`);
        break;
      case 'bullet':
        lines.push(`- ${cleanText.trim()}`);
        break;
      case 'callout':
        lines.push(`> ${cleanText.trim()}`);
        break;
      default:
        lines.push(cleanText.trim());
        break;
    }
  }
  return lines.join('\n').slice(0, MAX_NOTE_LENGTH);
}

export function computeChecklistStats(blocks: readonly NoteBlock[]): {
  done: number;
  total: number;
} {
  let total = 0;
  let done = 0;
  for (const b of blocks) {
    if (b.type === 'todo' && b.text.trim().length > 0) {
      total += 1;
      if (b.checked) done += 1;
    }
  }
  return { done, total };
}

export function isSlashTrigger(text: string): boolean {
  return text === '/' || text.startsWith('/');
}

export function matchSlashCommands(query: string): NoteBlockType[] {
  const q = query.replace(/^\/+/, '').trim().toLowerCase();
  if (!q) return [...NOTE_BLOCK_ORDER];
  return NOTE_BLOCK_ORDER.filter((type) => {
    const meta = NOTE_BLOCK_META[type];
    return (
      meta.label.toLowerCase().includes(q) ||
      meta.shortLabel.toLowerCase().includes(q) ||
      meta.slash.toLowerCase().includes(q)
    );
  });
}

export const NOTE_TEMPLATES: ReadonlyArray<{
  id: string;
  label: string;
  blocks: () => NoteBlock[];
}> = [
  {
    id: 'paper',
    label: 'Makalah',
    blocks: () => [
      createNoteBlock('heading', 'Outline Makalah'),
      createNoteBlock('todo', 'Riset minimal 3 sumber jurnal', false),
      createNoteBlock('todo', 'Susun pendahuluan & rumusan masalah', false),
      createNoteBlock('todo', 'Tulis pembahasan & kesimpulan', false),
      createNoteBlock('callout', 'Cek format sitasi sebelum submit'),
    ],
  },
  {
    id: 'slides',
    label: 'Presentasi',
    blocks: () => [
      createNoteBlock('heading', 'Rencana Slide'),
      createNoteBlock('todo', 'Buat poin utama maks 5 slide', false),
      createNoteBlock('todo', 'Siapkan contoh / demo', false),
      createNoteBlock('todo', 'Latihan durasi bicara', false),
    ],
  },
  {
    id: 'lab',
    label: 'Praktikum',
    blocks: () => [
      createNoteBlock('heading', 'Checklist Laporan'),
      createNoteBlock('todo', 'Screenshot hasil eksekusi', false),
      createNoteBlock('todo', 'Tulis analisis singkat', false),
      createNoteBlock('todo', 'Export PDF & unggah', false),
    ],
  },
];

import { FocusMode } from './models';

export interface CourseTaskTemplate {
  id: string;
  label: string;
  defaultTitle: string;
  estimatedMinutes: number;
  focusMode: FocusMode;
  daysUntilDeadline: number;
  notes: () => string;
}

export const COURSE_TASK_TEMPLATES: readonly CourseTaskTemplate[] = [
  {
    id: 'paper',
    label: 'Makalah',
    defaultTitle: 'Makalah / Essay',
    estimatedMinutes: 180,
    focusMode: 'deep',
    daysUntilDeadline: 5,
    notes: () => serializeNoteBlocks(NOTE_TEMPLATES[0].blocks()),
  },
  {
    id: 'slides',
    label: 'Presentasi',
    defaultTitle: 'Presentasi Kuliah',
    estimatedMinutes: 120,
    focusMode: 'standard',
    daysUntilDeadline: 3,
    notes: () => serializeNoteBlocks(NOTE_TEMPLATES[1].blocks()),
  },
  {
    id: 'lab',
    label: 'Praktikum',
    defaultTitle: 'Laporan Praktikum',
    estimatedMinutes: 150,
    focusMode: 'deep',
    daysUntilDeadline: 4,
    notes: () => serializeNoteBlocks(NOTE_TEMPLATES[2].blocks()),
  },
  {
    id: 'exam',
    label: 'UTS / UAS',
    defaultTitle: 'Persiapan Ujian',
    estimatedMinutes: 240,
    focusMode: 'deep',
    daysUntilDeadline: 7,
    notes: () =>
      serializeNoteBlocks([
        createNoteBlock('heading', 'Target Belajar Ujian'),
        createNoteBlock('todo', 'Rangkum materi pertemuan 1–7', false),
        createNoteBlock('todo', 'Kerjakan latihan soal tahun lalu', false),
        createNoteBlock('todo', 'Review topik yang masih bingung', false),
        createNoteBlock('callout', 'Fokus pahami konsep utama'),
      ]),
  },
  {
    id: 'group',
    label: 'Kelompok',
    defaultTitle: 'Tugas Kelompok',
    estimatedMinutes: 90,
    focusMode: 'light',
    daysUntilDeadline: 3,
    notes: () =>
      serializeNoteBlocks([
        createNoteBlock('heading', 'Koordinasi Kelompok'),
        createNoteBlock('todo', 'Sepakati pembagian bagian', false),
        createNoteBlock('todo', 'Kerjakan bagian masing-masing', false),
        createNoteBlock('todo', 'Gabungkan & cek akhir bersama', false),
      ]),
  },
];
