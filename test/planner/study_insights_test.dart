import 'package:flutter_test/flutter_test.dart';
import 'package:timezone/data/latest.dart' as tz_data;
import 'package:waktu_tugas/planner/estimation_calibration.dart';
import 'package:waktu_tugas/planner/models.dart';
import 'package:waktu_tugas/planner/study_insights.dart';

void main() {
  setUpAll(tz_data.initializeTimeZones);

  test('computeStudyInsights menghitung tingkat penyelesaian, hari aktif, dan distribusi mata kuliah', () {
    final now = DateTime.utc(2026, 11, 20, 10, 0);
    final snapshot = PlannerSnapshot(
      revision: 5,
      tasks: [
        Task(
          id: 't1',
          title: 'Laporan Basis Data',
          course: 'Basis Data',
          deadlineAt: DateTime.utc(2026, 11, 25, 16, 0),
          remainingMinutes: 30,
          createdAt: DateTime.utc(2026, 11, 10, 0, 0),
        ),
        Task(
          id: 't2',
          title: 'Implementasi Graf',
          course: 'Algoritma',
          deadlineAt: DateTime.utc(2026, 11, 26, 16, 0),
          remainingMinutes: 60,
          createdAt: DateTime.utc(2026, 11, 10, 0, 0),
        ),
      ],
      timeWindows: const [],
      activities: const [],
      sessions: [
        PlannerSession(
          id: 's1',
          taskId: 't1',
          startsAt: DateTime.utc(2026, 11, 18, 12, 0),
          endsAt: DateTime.utc(2026, 11, 18, 13, 0),
          status: SessionStatus.completed,
          remainingAfter: 90,
          closedAt: DateTime.utc(2026, 11, 18, 13, 5),
          measuredFocusMinutes: 75,
        ),
        PlannerSession(
          id: 's2',
          taskId: 't1',
          startsAt: DateTime.utc(2026, 11, 19, 12, 0),
          endsAt: DateTime.utc(2026, 11, 19, 13, 0),
          status: SessionStatus.completed,
          remainingAfter: 30,
          closedAt: DateTime.utc(2026, 11, 19, 13, 0),
          measuredFocusMinutes: 60,
        ),
        PlannerSession(
          id: 's3',
          taskId: 't2',
          startsAt: DateTime.utc(2026, 11, 19, 14, 0),
          endsAt: DateTime.utc(2026, 11, 19, 14, 45),
          status: SessionStatus.completed,
          remainingAfter: 60,
          closedAt: DateTime.utc(2026, 11, 19, 14, 45),
        ),
        PlannerSession(
          id: 's4',
          taskId: 't2',
          startsAt: DateTime.utc(2026, 11, 17, 12, 0),
          endsAt: DateTime.utc(2026, 11, 17, 13, 0),
          status: SessionStatus.missed,
          closedAt: DateTime.utc(2026, 11, 17, 13, 0),
        ),
      ],
    );

    final history = [
      FocusHistoryRecord(
        sessionId: 's1',
        taskId: 't1',
        course: 'Basis Data',
        actualMinutes: 75,
        remainingBefore: 150,
        remainingAfter: 90,
        recordedAtUtc: DateTime.utc(2026, 11, 18, 13, 5),
      ),
    ];

    final report = computeStudyInsights(snapshot, history, now);
    expect(report.isEmpty, isFalse);
    expect(report.totalCompletedSessions, 3);
    expect(report.totalMissedSessions, 1);
    expect(report.completionRatePercent, 75);
    expect(report.totalCompletedMinutes, 75 + 60 + 45);
    expect(report.activeDaysLast14, 2); // 18 Nov & 19 Nov WIB
    expect(report.courseStats.length, 2);
    expect(report.courseStats.first.courseLabel, 'Basis Data');
    expect(report.courseStats.first.focusMinutes, 135);
    expect(report.courseStats.first.realityFactor, closeTo(1.25, 0.01));
    expect(report.courseStats.last.courseLabel, 'Algoritma');
    expect(report.courseStats.last.focusMinutes, 45);
    expect(report.overallCalibration, isNotNull);
  });
}
