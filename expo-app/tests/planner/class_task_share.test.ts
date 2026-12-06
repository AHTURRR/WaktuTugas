import { describe, expect, it } from 'vitest';
import {
  buildClassShareUrl,
  buildClassTaskPack,
  decodeClassTaskInput,
  encodeClassTaskPack,
  findDuplicateTaskIndices,
  formatClassShareMessage,
} from '../../src/planner/classTaskShare';
import { createTask } from '../../src/planner/models';

describe('Class Task Share (Impor Tugas Sekelas)', () => {
  const createdAt = new Date('2026-12-06T00:00:00.000Z');
  const sampleTasks = [
    createTask({
      id: 't-1',
      title: 'Laporan Praktikum Basis Data',
      course: 'Basis Data',
      deadlineAt: new Date('2026-12-10T16:59:00.000Z'),
      remainingMinutes: 90,
      createdAt,
      focusMode: 'deep',
      notes: 'Kumpulkan PDF + file SQL di e-learning',
    }),
    createTask({
      id: 't-2',
      title: 'Ringkasan Jurnal Etika Profesi',
      course: 'Etika Profesi',
      deadlineAt: new Date('2026-12-12T16:59:00.000Z'),
      remainingMinutes: 45,
      createdAt,
      focusMode: 'light',
      notes: null,
    }),
  ];

  it('encodes and decodes raw WT1 token, full share URL, and full WhatsApp message', () => {
    const pack = buildClassTaskPack(sampleTasks, 'TI-4A');
    const token = encodeClassTaskPack(pack);
    const url = buildClassShareUrl(pack);
    const waMessage = formatClassShareMessage(pack);

    expect(token.startsWith('WT1:')).toBe(true);
    expect(url).toContain('https://waktutugas.vercel.app/tasks?kelas=');
    expect(waMessage).toContain('Daftar Tugas Kelas (TI-4A)');
    expect(waMessage).toContain('Laporan Praktikum Basis Data');

    for (const input of [token, url, waMessage]) {
      const decoded = decodeClassTaskInput(input);
      expect(decoded.ok).toBe(true);
      if (!decoded.ok) continue;
      expect(decoded.pack.className).toBe('TI-4A');
      expect(decoded.pack.tasks).toHaveLength(2);
      expect(decoded.pack.tasks[0]).toEqual({
        title: 'Laporan Praktikum Basis Data',
        course: 'Basis Data',
        deadlineIso: '2026-12-10T16:59:00.000Z',
        remainingMinutes: 90,
        focusMode: 'deep',
        notes: 'Kumpulkan PDF + file SQL di e-learning',
      });
      expect(decoded.pack.tasks[1].focusMode).toBe('light');
      expect(decoded.pack.tasks[1].remainingMinutes).toBe(45);
    }
  });

  it('detects duplicate tasks case-insensitively on title, course, and deadline minute', () => {
    const pack = buildClassTaskPack(sampleTasks, 'TI-4A');
    const existing = [
      createTask({
        id: 'existing-1',
        title: '  laporan   praktikum basis data ',
        course: 'basis data',
        deadlineAt: new Date('2026-12-10T16:59:30.000Z'),
        remainingMinutes: 60,
        createdAt,
        focusMode: 'deep',
      }),
    ];

    const dupes = findDuplicateTaskIndices(pack.tasks, existing);
    expect(dupes.has(0)).toBe(true);
    expect(dupes.has(1)).toBe(false);
  });

  it('returns friendly Indonesian errors for invalid or corrupted inputs', () => {
    const empty = decodeClassTaskInput('   ');
    expect(empty.ok).toBe(false);

    const garbage = decodeClassTaskInput('halo ges nanti kumpul jam 8 ya');
    expect(garbage.ok).toBe(false);

    const corrupt = decodeClassTaskInput('WT1:!!!not-valid-base64!!!');
    expect(corrupt.ok).toBe(false);
  });
});
