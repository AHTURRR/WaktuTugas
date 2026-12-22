import { describe, expect, it } from 'vitest';
import {
  COURSE_TASK_TEMPLATES,
  MAX_NOTE_LENGTH,
  NOTE_TEMPLATES,
  computeChecklistStats,
  createNoteBlock,
  isSlashTrigger,
  matchSlashCommands,
  parseNoteBlocks,
  serializeNoteBlocks,
} from '../../src/planner/noteBlocks';

describe('noteBlocks (Notion-style workspace)', () => {
  it('parses markdown-style notes into typed blocks', () => {
    const raw = [
      '# Outline Bab 3',
      '- [x] Riset literatur',
      '- [ ] Tulis metode',
      '- Poin penting dosen',
      '> Cek format APA sebelum kirim',
      'Catatan paragraf biasa',
    ].join('\n');

    const blocks = parseNoteBlocks(raw);
    expect(blocks.map((b) => b.type)).toEqual([
      'heading',
      'todo',
      'todo',
      'bullet',
      'callout',
      'paragraph',
    ]);
    expect(blocks[0].text).toBe('Outline Bab 3');
    expect(blocks[1].checked).toBe(true);
    expect(blocks[2].checked).toBe(false);
    expect(blocks[3].text).toBe('Poin penting dosen');
    expect(blocks[4].text).toBe('Cek format APA sebelum kirim');
    expect(blocks[5].text).toBe('Catatan paragraf biasa');
  });

  it('round-trips blocks back to clean markdown and respects MAX_NOTE_LENGTH', () => {
    const blocks = [
      createNoteBlock('heading', 'Judul'),
      createNoteBlock('todo', 'Langkah 1', true),
      createNoteBlock('todo', 'Langkah 2', false),
      createNoteBlock('bullet', 'Referensi A'),
      createNoteBlock('callout', 'Penting'),
      createNoteBlock('paragraph', 'Isi catatan'),
    ];
    const serialized = serializeNoteBlocks(blocks);
    expect(serialized).toBe(
      [
        '# Judul',
        '- [x] Langkah 1',
        '- [ ] Langkah 2',
        '- Referensi A',
        '> Penting',
        'Isi catatan',
      ].join('\n'),
    );

    const huge = [createNoteBlock('paragraph', 'x'.repeat(MAX_NOTE_LENGTH + 200))];
    expect(serializeNoteBlocks(huge)).toHaveLength(MAX_NOTE_LENGTH);
  });

  it('computes checklist stats ignoring blank todo blocks', () => {
    const blocks = [
      createNoteBlock('todo', 'Selesai', true),
      createNoteBlock('todo', 'Belum', false),
      createNoteBlock('todo', '   ', false),
      createNoteBlock('paragraph', 'Bukan todo'),
    ];
    expect(computeChecklistStats(blocks)).toEqual({ done: 1, total: 2 });
  });

  it('detects slash triggers and filters commands', () => {
    expect(isSlashTrigger('/')).toBe(true);
    expect(isSlashTrigger('/todo')).toBe(true);
    expect(isSlashTrigger('Halo')).toBe(false);
    expect(matchSlashCommands('/')).toHaveLength(5);
    expect(matchSlashCommands('/to')).toEqual(['todo']);
    expect(matchSlashCommands('/info')).toEqual(['callout']);
    expect(NOTE_TEMPLATES.length).toBeGreaterThanOrEqual(3);
  });

  it('provides 1-click course task templates with valid notes and durations', () => {
    expect(COURSE_TASK_TEMPLATES.length).toBeGreaterThanOrEqual(5);
    for (const tpl of COURSE_TASK_TEMPLATES) {
      expect(tpl.defaultTitle.trim().length).toBeGreaterThan(0);
      expect(tpl.estimatedMinutes).toBeGreaterThan(0);
      const rendered = tpl.notes();
      expect(rendered.length).toBeGreaterThan(0);
      expect(rendered.length).toBeLessThanOrEqual(MAX_NOTE_LENGTH);
      const parsed = parseNoteBlocks(rendered);
      expect(parsed.some((b) => b.type === 'todo')).toBe(true);
    }
  });
});
