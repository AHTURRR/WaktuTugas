import { describe, expect, it } from 'vitest';
import { parseAnnouncementTasks } from '../src/planner/announcementParser';
import { predictTrulyFreeSlots } from '../src/planner/freeSlotPredictor';
import { parseIcsCalendar } from '../src/planner/icsImport';
import { emptySnapshot } from '../src/planner/models';
import { toWibParts, wibDateToUtc } from '../src/planner/time';
import {
  ChunkedSecureStorage,
  MemoryKeyValueDriver,
} from '../src/data/secureKv';

describe('Audit Hardening & Bugfix Regressions', () => {
  it('predictTrulyFreeSlots handles Quiet Hours ending at 00:00 WIB without throwing', () => {
    const now = wibDateToUtc(2026, 12, 25, 8, 0);
    const slots = predictTrulyFreeSlots({
      snapshot: emptySnapshot(),
      now,
      quietHours: { enabled: true, startMinute: 21 * 60, endMinute: 0 },
      horizonDays: 3,
      dayStartMinute: 7 * 60,
      dayEndMinute: 23 * 60,
    });
    expect(slots.length).toBeGreaterThan(0);
    for (const slot of slots) {
      expect(slot.endMinute).toBeLessThanOrEqual(21 * 60);
    }
  });

  it('parseIcsCalendar ignores nested VALARM SUMMARY and caps multi-decade events', () => {
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'BEGIN:VEVENT',
      'UID:ev-valarm-1',
      'SUMMARY:Kuliah Basis Data',
      'DTSTART:20261226T020000Z',
      'DTEND:20261226T040000Z',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'SUMMARY:Alarm Reminder',
      'TRIGGER:-PT15M',
      'END:VALARM',
      'END:VEVENT',
      'BEGIN:VEVENT',
      'UID:ev-huge-2',
      'SUMMARY:Libur Panjang',
      'DTSTART:20261226T000000Z',
      'DTEND:20461226T000000Z',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');

    const result = parseIcsCalendar(ics, []);
    const kuliah = result.candidates.find((c) => c.summary === 'Kuliah Basis Data');
    expect(kuliah).toBeDefined();
    expect(result.candidates.some((c) => c.summary === 'Alarm Reminder')).toBe(false);
    const huge = result.candidates.find((c) => c.summary === 'Libur Panjang');
    expect(huge).toBeDefined();
    expect(huge!.segments.length).toBeLessThanOrEqual(31);
  });

  it('parseAnnouncementTasks inherits header deadline on multi-item lists and rejects invalid dates', () => {
    const now = wibDateToUtc(2026, 12, 20, 9, 0);
    const multiMsg = [
      'Tugas Mata Kuliah Jaringan Komputer deadline 28 Desember 2026 jam 20:00 WIB:',
      '1. Konfigurasi VLAN di Packet Tracer',
      '2. Tulis laporan hasil ping antar subnet',
    ].join('\n');

    const parsed = parseAnnouncementTasks(multiMsg, now);
    expect(parsed).toHaveLength(2);
    for (const item of parsed) {
      const p = toWibParts(item.deadlineAt);
      expect(p.year).toBe(2026);
      expect(p.month).toBe(12);
      expect(p.day).toBe(28);
      expect(item.confidence).toBe('high');
    }

    // Invalid calendar date (31 Februari) must not silently roll over to March 3
    const invalidMsg = 'Kerjakan tugas makalah deadline 31 Februari 2026';
    const invalidParsed = parseAnnouncementTasks(invalidMsg, now);
    expect(invalidParsed).toHaveLength(1);
    expect(invalidParsed[0].confidence).toBe('medium');
    expect(toWibParts(invalidParsed[0].deadlineAt).month).not.toBe(3);
  });

  it('ChunkedSecureStorage serializes concurrent overwrites without corrupting values', async () => {
    const driver = new MemoryKeyValueDriver();
    const store = new ChunkedSecureStorage(driver, 10);
    const bigPayload = 'A'.repeat(35);
    const smallPayload = 'SHORT';

    await Promise.all([
      store.setItem('sb-session', bigPayload),
      store.setItem('sb-session', smallPayload),
    ]);

    expect(await store.getItem('sb-session')).toBe(smallPayload);

    await store.setItem('sb-session', bigPayload);
    expect(await store.getItem('sb-session')).toBe(bigPayload);
  });
});
