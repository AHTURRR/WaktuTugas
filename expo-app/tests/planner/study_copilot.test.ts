import { describe, expect, it } from 'vitest';
import {
  detectTaskArchetype,
  generateCopilotOutlineBlocks,
  generateCopilotStrategyBlock,
  serializeWithinLimit,
  suggestCopilotEstimate,
} from '../../src/planner/studyCopilot';
import { MAX_NOTE_LENGTH } from '../../src/planner/noteBlocks';
import { wibDateToUtc } from '../../src/planner/time';

describe('studyCopilot (AI Study Copilot di Workspace Tugas)', () => {
  it('detects task archetype accurately from title and course', () => {
    expect(detectTaskArchetype('Membuat REST API & ERD', 'Basis Data')).toBe(
      'coding',
    );
    expect(detectTaskArchetype('Makalah Etika Profesi')).toBe('paper');
    expect(detectTaskArchetype('Slide Presentasi Kelompok')).toBe(
      'presentation',
    );
    expect(detectTaskArchetype('Persiapan UTS Kalkulus')).toBe('exam');
    expect(detectTaskArchetype('Review Jurnal AI')).toBe('review');
  });

  it('generates structured outline blocks within MAX_NOTE_LENGTH', () => {
    const blocks = generateCopilotOutlineBlocks({
      title: 'Laporan Praktikum 4 Jaringan Komputer',
      course: 'Jaringan Komputer',
    });
    expect(blocks.some((b) => b.type === 'heading')).toBe(true);
    expect(blocks.filter((b) => b.type === 'todo').length).toBeGreaterThanOrEqual(
      3,
    );
    const serialized = serializeWithinLimit(blocks);
    expect(serialized.length).toBeGreaterThan(0);
    expect(serialized.length).toBeLessThanOrEqual(MAX_NOTE_LENGTH);
  });

  it('suggests realistic effort estimates and focus modes', () => {
    const codingEst = suggestCopilotEstimate({
      title: 'Implementasi API Login',
    });
    expect(codingEst.minutes).toBeGreaterThanOrEqual(150);
    expect(codingEst.focusMode).toBe('deep');

    const reviewEst = suggestCopilotEstimate({
      title: 'Resume Bab 2',
    });
    expect(reviewEst.minutes).toBe(60);
    expect(reviewEst.focusMode).toBe('light');
  });

  it('adapts strategy callout to deadline urgency', () => {
    const now = wibDateToUtc(2026, 12, 23, 12, 0);
    const urgent = generateCopilotStrategyBlock({
      deadlineAt: wibDateToUtc(2026, 12, 23, 23, 59),
      now,
    });
    expect(urgent.text).toContain('Sprint');

    const relaxed = generateCopilotStrategyBlock({
      deadlineAt: wibDateToUtc(2026, 12, 30, 23, 59),
      now,
    });
    expect(relaxed.text).toContain('Anti-SKS');
  });
});
