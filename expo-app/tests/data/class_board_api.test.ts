import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/data/supabaseClient', () => ({
  getSupabaseClient: () => null,
}));

import {
  buildLiveClassUrl,
  extractLiveClassCode,
  fetchLiveClassBoardByCode,
  fetchMyLiveClassBoards,
  formatLiveClassWaMessage,
  generateClassBoardCode,
  incrementLiveClassMember,
  publishLiveClassBoard,
  resetDemoClassBoardsForTest,
} from '../../src/data/classBoardApi';
import { createTask } from '../../src/planner/models';

describe('classBoardApi (Link Tugas Sekelas Real-Time)', () => {
  beforeEach(() => {
    resetDemoClassBoardsForTest();
  });

  it('generates clean uppercase class codes and extracts them from URLs or raw input', () => {
    const code = generateClassBoardCode('IF-5B Semester 5');
    expect(code).toMatch(/^[A-Z0-9]{2,6}-\d{4}$/);

    expect(
      extractLiveClassCode('https://waktutugas.vercel.app/kelas/IF5B-4821'),
    ).toBe('IF5B-4821');
    expect(extractLiveClassCode('if5b-4821')).toBe('IF5B-4821');
    expect(extractLiveClassCode('WT1:eyJ2IjoxfQ')).toBeNull();
    expect(extractLiveClassCode('')).toBeNull();
  });

  it('publishes, updates, fetches, and increments member count in demo mode', async () => {
    const t1 = createTask({
      id: 't1',
      title: 'Makalah Basis Data',
      course: 'Basis Data',
      deadlineAt: new Date('2026-12-26T16:59:00Z'),
      remainingMinutes: 120,
      createdAt: new Date('2026-12-23T00:00:00Z'),
    });
    const t2 = createTask({
      id: 't2',
      title: 'Laporan Praktikum 4',
      course: 'PBP',
      deadlineAt: new Date('2026-12-27T16:59:00Z'),
      remainingMinutes: 90,
      createdAt: new Date('2026-12-23T00:00:00Z'),
    });

    const board = await publishLiveClassBoard({
      className: 'TI-5B',
      ownerName: 'Ahmad',
      tasks: [t1],
      isDemoMode: true,
    });

    expect(board.className).toBe('TI-5B');
    expect(board.tasks).toHaveLength(1);
    expect(board.memberCount).toBe(1);

    // Update same code with 2 tasks
    const updated = await publishLiveClassBoard({
      existingCode: board.code,
      className: 'TI-5B',
      ownerName: 'Ahmad',
      tasks: [t1, t2],
      isDemoMode: true,
    });
    expect(updated.code).toBe(board.code);
    expect(updated.tasks).toHaveLength(2);

    const fetched = await fetchLiveClassBoardByCode({
      code: board.code,
      isDemoMode: true,
    });
    expect(fetched?.tasks).toHaveLength(2);

    const nextCount = await incrementLiveClassMember({
      code: board.code,
      isDemoMode: true,
    });
    expect(nextCount).toBe(2);

    const mine = await fetchMyLiveClassBoards({ isDemoMode: true });
    expect(mine).toHaveLength(1);
    expect(mine[0].memberCount).toBe(2);

    const url = buildLiveClassUrl(board.code);
    expect(url).toBe(`https://waktutugas.vercel.app/kelas/${board.code}`);
    const waMsg = formatLiveClassWaMessage(updated, url);
    expect(waMsg).toContain(board.code);
    expect(waMsg).toContain(url);
  });
});
