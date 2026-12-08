import { describe, expect, it } from 'vitest';
import { DEMO_NOW, demoSnapshot } from '../../src/planner/fixtures';
import {
  createActivity,
  createPlannerSession,
  createPlannerSnapshot,
  createSubtask,
  createTask,
  createTimeWindow,
} from '../../src/planner/models';
import { buildPreview } from '../../src/planner/schedule';
import { analyzeDeadlineCrunch } from '../../src/planner/crunchIndex';
import {
  calibrateEstimation,
  suggestCapacityMinutes,
} from '../../src/planner/estimationCalibration';
import { simulateCapacityAddition } from '../../src/planner/capacitySimulation';
import { simulateTaskPriority } from '../../src/planner/prioritySimulation';
import { suggestTimeSlots } from '../../src/planner/timeSuggestions';
import { buildWeeklySummary, wibWeekBounds } from '../../src/planner/weeklySummary';
import { buildScheduleTimeline } from '../../src/planner/scheduleVisualizer';
import { computeStudyInsights } from '../../src/planner/studyInsights';
import { exportSessionsToIcs, foldIcsLine } from '../../src/planner/icsExport';
import { parseIcsCalendar } from '../../src/planner/icsImport';

describe('Phase 2 Domain: CrunchIndex & Anti-Fragmentation FocusMode', () => {
  it('detects deficit crunch on demoSnapshot before T03 deadline', () => {
    const report = analyzeDeadlineCrunch(demoSnapshot(), DEMO_NOW);
    expect(report.level).toBe('deficit');
    expect(report.hasWarning).toBe(true);
    expect(report.peak).not.toBeNull();
    expect(report.peak!.deficitMinutes).toBe(120);
  });

  it('deep focus mode skips slots shorter than 45 minutes when remaining >= 45', () => {
    const snap = createPlannerSnapshot({
      revision: 0,
      tasks: [
        createTask({
          id: 'deep-1',
          title: 'Riset Mendalam',
          deadlineAt: new Date(Date.UTC(2026, 10, 10, 0, 0, 0)),
          remainingMinutes: 60,
          createdAt: DEMO_NOW,
          focusMode: 'deep',
        }),
      ],
      timeWindows: [
        createTimeWindow({
          id: 'short',
          date: '2026-11-09',
          startMinute: 1140,
          endMinute: 1170, // 30 mnt -> skipped for deep
        }),
        createTimeWindow({
          id: 'long',
          date: '2026-11-09',
          startMinute: 1200,
          endMinute: 1290, // 90 mnt -> used
        }),
      ],
      activities: [],
      sessions: [],
    });
    const preview = buildPreview(snap, DEMO_NOW);
    expect(preview.sessions).toHaveLength(1);
    expect(preview.sessions[0].startsAt.toISOString()).toBe(
      '2026-11-09T13:00:00.000Z',
    );
    expect(preview.unallocated).toHaveLength(0);
  });
});

describe('Phase 2 Domain: Capacity Simulation, Priority Simulation, Time Suggestions', () => {
  it('simulates adding 120m slot on 2026-11-12 resolving T03 shortfall completely', () => {
    const snap = demoSnapshot();
    const target = snap.tasks.find((t) => t.id === 'T03')!;
    const res = simulateCapacityAddition({
      snapshot: snap,
      now: DEMO_NOW,
      targetTask: target,
      candidateWindow: createTimeWindow({
        id: 'cand',
        date: '2026-11-12',
        startMinute: 1200,
        endMinute: 1320,
      }),
    });
    expect(res.beforeUnallocatedMinutes).toBe(120);
    expect(res.afterUnallocatedMinutes).toBe(0);
    expect(res.isFullyResolved).toBe(true);
    expect(res.isCollidingWithBusy).toBe(false);
  });

  it('simulates prioritizing T03 and quantifies gained vs lost minutes on other tasks', () => {
    const snap = demoSnapshot();
    const target = snap.tasks.find((t) => t.id === 'T03')!;
    const res = simulateTaskPriority({
      snapshot: snap,
      now: DEMO_NOW,
      targetTask: target,
    });
    expect(res.hasImprovement).toBe(true);
    expect(res.gainedMinutes).toBe(120);
    expect(res.afterUnallocatedMinutes).toBe(0);
    // T03 mengambil slot awal sebelum tenggat T01 (11 Nov 18:00), sehingga T01 kehilangan 180 mnt.
    expect(res.totalOtherLostMinutes).toBe(180);
  });

  it('suggests up to 3 best non-overlapping time slots before deadline', () => {
    const snap = demoSnapshot();
    const target = snap.tasks.find((t) => t.id === 'T03')!;
    const search = suggestTimeSlots({
      snapshot: snap,
      now: DEMO_NOW,
      targetTask: target,
      preferredStartMinute: 18 * 60,
      preferredEndMinute: 23 * 60,
    });
    expect(search.isEmpty).toBe(false);
    expect(search.suggestions.length).toBeGreaterThan(0);
    expect(search.suggestions.length).toBeLessThanOrEqual(3);
    expect(search.suggestions[0].simulation.shortfallReduction).toBeGreaterThan(0);
  });
});

describe('Phase 2 Domain: Estimation Calibration, Study Insights, Weekly Summary, Visualizer', () => {
  it('computes Reality Factor per course and suggests rounded capacity minutes', () => {
    const cal = calibrateEstimation({
      records: [
        {
          sessionId: 's1',
          taskId: 't1',
          course: 'PBP',
          actualMinutes: 75,
          remainingBefore: 120,
          remainingAfter: 70, // reduced 50 -> 75/50 = 1.5x
          recordedAtUtc: DEMO_NOW,
        },
      ],
      course: 'PBP',
    });
    expect(cal).not.toBeNull();
    expect(cal!.realityFactor).toBeCloseTo(1.5, 2);
    expect(cal!.isUnderestimating).toBe(true);
    expect(suggestCapacityMinutes(cal!, 60)).toBe(90);
  });

  it('builds weekly summary Monday-Sunday WIB and excludes cancelled from scheduled minutes', () => {
    const bounds = wibWeekBounds(DEMO_NOW); // Monday 9 Nov 2026 WIB
    expect(bounds.start.toISOString()).toBe('2026-11-08T17:00:00.000Z');
    expect(bounds.end.toISOString()).toBe('2026-11-15T17:00:00.000Z');

    const base = demoSnapshot();
    const snap = createPlannerSnapshot({
      ...base,
      sessions: [
        createPlannerSession({
          id: 'c1',
          taskId: 'T01',
          startsAt: new Date(Date.UTC(2026, 10, 9, 12, 0)),
          endsAt: new Date(Date.UTC(2026, 10, 9, 13, 0)),
          status: 'completed',
          remainingAfter: 180,
          closedAt: new Date(Date.UTC(2026, 10, 9, 13, 0)),
          measuredFocusMinutes: 55,
        }),
        createPlannerSession({
          id: 'x1',
          taskId: 'T01',
          startsAt: new Date(Date.UTC(2026, 10, 10, 12, 0)),
          endsAt: new Date(Date.UTC(2026, 10, 10, 14, 0)),
          status: 'cancelled',
        }),
      ],
    });
    const summary = buildWeeklySummary(snap, DEMO_NOW);
    expect(summary.completedCount).toBe(1);
    expect(summary.cancelledCount).toBe(1);
    expect(summary.scheduledMinutes).toBe(60);

    const insights = computeStudyInsights(snap, [], DEMO_NOW);
    expect(insights.totalCompletedSessions).toBe(1);
    expect(insights.totalCompletedMinutes).toBe(55);
    expect(insights.activeDaysLast14).toBe(1);
    expect(insights.completionRatePercent).toBe(100);

    const timeline = buildScheduleTimeline({ snapshot: snap, now: DEMO_NOW });
    expect(timeline.days).toHaveLength(14);
    expect(timeline.totalAllocatedMinutes).toBe(60);
  });
});

describe('Phase 2 Domain: ICS Export & ICS Import (RFC 5545 + Timezones)', () => {
  it('exports upcoming planned sessions to RFC 5545 .ics with 75-octet line folding', () => {
    const base = demoSnapshot();
    const t01WithDetails = createTask({
      ...base.tasks[0],
      course: 'Pemrograman Berbasis Platform',
      notes: 'Selesaikan bab integrasi dan dokumentasi panjang sekali untuk uji lipat baris',
      referenceUrl: 'https://example.com/modul-pbp',
      subtasks: [
        createSubtask({
          id: 'sub1',
          taskId: 'T01',
          title: 'Tulis uji unit',
          isCompleted: false,
        }),
      ],
    });
    const snap = createPlannerSnapshot({
      ...base,
      tasks: [t01WithDetails, base.tasks[1], base.tasks[2]],
      sessions: [
        createPlannerSession({
          id: 'ses-1',
          taskId: 'T01',
          startsAt: new Date(Date.UTC(2026, 10, 9, 12, 0)),
          endsAt: new Date(Date.UTC(2026, 10, 9, 13, 0)),
          status: 'planned',
        }),
      ],
    });
    const exported = exportSessionsToIcs(snap, DEMO_NOW);
    expect(exported.exportedCount).toBe(1);
    expect(exported.content).toContain('BEGIN:VCALENDAR');
    expect(exported.content).toContain('BEGIN:VEVENT');
    expect(exported.content).toContain('DTSTART:20261109T120000Z');
    expect(exported.content).toContain('END:VCALENDAR');

    const folded = foldIcsLine('DESCRIPTION:' + 'A'.repeat(100));
    const encoder = new TextEncoder();
    for (const part of folded.split('\r\n')) {
      expect(encoder.encode(part).length).toBeLessThanOrEqual(75);
    }
  });

  it('imports .ics UTC, TZID (America/New_York & Asia/Jakarta), skips RRULE/all-day, detects duplicates & splits midnight', () => {
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'BEGIN:VEVENT',
      'UID:ev-utc',
      'SUMMARY:Kuliah PBP',
      'DTSTART:20261110T010000Z', // 08:00 WIB
      'DTEND:20261110T030000Z', // 10:00 WIB
      'END:VEVENT',
      'BEGIN:VEVENT',
      'UID:ev-ny',
      'SUMMARY:Webinar Global',
      'DTSTART;TZID=America/New_York:20261110T100000', // EST UTC-5 -> 15:00Z -> 22:00 WIB
      'DTEND;TZID=America/New_York:20261110T130000', // 18:00Z -> 01:00 WIB next day!
      'END:VEVENT',
      'BEGIN:VEVENT',
      'UID:ev-rrule',
      'SUMMARY:Berulang',
      'RRULE:FREQ=WEEKLY',
      'DTSTART:20261110T050000Z',
      'DTEND:20261110T060000Z',
      'END:VEVENT',
      'BEGIN:VEVENT',
      'UID:ev-allday',
      'SUMMARY:Libur Nasional',
      'DTSTART;VALUE=DATE:20261111',
      'DTEND;VALUE=DATE:20261112',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');

    const existing = [
      createActivity({
        id: 'existing-1',
        kind: 'blocked',
        label: 'Kuliah PBP',
        date: '2026-11-10',
        startMinute: 480,
        endMinute: 600,
      }),
    ];

    const res = parseIcsCalendar(ics, existing);
    expect(res.candidates).toHaveLength(2);
    expect(res.skipped).toHaveLength(2);

    // First candidate matches existing -> duplicate!
    expect(res.candidates[0].isDuplicate).toBe(true);
    expect(res.candidates[0].segments).toEqual([
      { date: '2026-11-10', startMinute: 480, endMinute: 600, label: 'Kuliah PBP' },
    ]);

    // Second candidate crosses WIB midnight (22:00..24:00 & 00:00..01:00)
    expect(res.candidates[1].isDuplicate).toBe(false);
    expect(res.candidates[1].segments).toEqual([
      { date: '2026-11-10', startMinute: 1320, endMinute: 1440, label: 'Webinar Global' },
      { date: '2026-11-11', startMinute: 0, endMinute: 60, label: 'Webinar Global' },
    ]);
  });
});
