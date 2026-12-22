import { describe, expect, it } from 'vitest';
import {
  SAMPLE_WA_ANNOUNCEMENT,
  parseAnnouncementTasks,
} from '../../src/planner/announcementParser';
import { toWibParts, wibDateToUtc } from '../../src/planner/time';

describe('announcementParser (Auto-Input Tugas dari Chat WA)', () => {
  // Reference "now": Tuesday 22 December 2026 10:00 WIB
  const now = wibDateToUtc(2026, 12, 22, 10, 0);

  it('extracts course, title, named date, time, URL, and deep effort from WA chat', () => {
    const results = parseAnnouncementTasks(SAMPLE_WA_ANNOUNCEMENT, now);
    expect(results).toHaveLength(1);
    const task = results[0];
    expect(task.course).toBe('Basis Data');
    expect(task.title.toLowerCase()).toContain('erd');
    expect(task.referenceUrl).toBe('https://lms.kampus.ac.id/tugas-erd');
    expect(task.estimatedMinutes).toBe(150);
    expect(task.focusMode).toBe('deep');
    expect(task.confidence).toBe('high');

    const dl = toWibParts(task.deadlineAt);
    expect(dl.year).toBe(2026);
    expect(dl.month).toBe(12);
    expect(dl.day).toBe(26);
    expect(dl.hour).toBe(23);
    expect(dl.minute).toBe(59);
  });

  it('handles relative Indonesian dates like besok and lusa', () => {
    const results = parseAnnouncementTasks(
      'Info tugas PBP: buat laporan praktikum 4, dikumpulkan besok jam 18.00 WIB.',
      now,
    );
    expect(results).toHaveLength(1);
    const task = results[0];
    expect(task.course).toBe('PBP');
    expect(task.title.toLowerCase()).toContain('laporan praktikum 4');
    const dl = toWibParts(task.deadlineAt);
    expect(dl.day).toBe(23);
    expect(dl.hour).toBe(18);
    expect(dl.minute).toBe(0);
  });

  it('splits multi-task numbered lists into multiple tasks', () => {
    const multi = [
      '1. Makalah Etika Profesi deadline 28/12 jam 20:00',
      '2. Presentasi Jaringan Komputer dikumpulkan lusa jam 15.30',
    ].join('\n');

    const results = parseAnnouncementTasks(multi, now);
    expect(results).toHaveLength(2);
    expect(results[0].estimatedMinutes).toBe(180);
    expect(toWibParts(results[0].deadlineAt).day).toBe(28);
    expect(toWibParts(results[0].deadlineAt).hour).toBe(20);

    expect(results[1].estimatedMinutes).toBe(120);
    expect(toWibParts(results[1].deadlineAt).day).toBe(24);
    expect(toWibParts(results[1].deadlineAt).hour).toBe(15);
    expect(toWibParts(results[1].deadlineAt).minute).toBe(30);
  });

  it('returns empty array on blank input', () => {
    expect(parseAnnouncementTasks('   \n  ', now)).toEqual([]);
  });
});
