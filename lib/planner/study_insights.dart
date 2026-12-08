import 'package:timezone/timezone.dart' as tz;
import 'estimation_calibration.dart';
import 'models.dart';
import 'schedule.dart';

/// Agregasi durasi fokus per mata kuliah.
class CourseFocusStat {
  final String courseLabel;
  final int focusMinutes;
  final int completedSessions;
  final double? realityFactor;

  const CourseFocusStat({
    required this.courseLabel,
    required this.focusMinutes,
    required this.completedSessions,
    this.realityFactor,
  });
}

/// Laporan Wawasan & Refleksi Belajar (Study Insights).
class StudyInsightsReport {
  final int totalCompletedSessions;
  final int totalMissedSessions;
  final int totalCompletedMinutes;
  final int activeDaysLast14;
  final int? completionRatePercent;
  final List<CourseFocusStat> courseStats;
  final EstimationCalibration? overallCalibration;

  const StudyInsightsReport({
    required this.totalCompletedSessions,
    required this.totalMissedSessions,
    required this.totalCompletedMinutes,
    required this.activeDaysLast14,
    required this.completionRatePercent,
    required this.courseStats,
    required this.overallCalibration,
  });

  bool get isEmpty =>
      totalCompletedSessions == 0 && totalMissedSessions == 0;
}

/// Menghitung laporan wawasan belajar secara deterministik dari snapshot & riwayat fokus.
StudyInsightsReport computeStudyInsights(
  PlannerSnapshot snapshot,
  List<FocusHistoryRecord> focusHistory,
  DateTime now,
) {
  final taskById = {for (final t in snapshot.tasks) t.id: t};
  final recordBySession = {for (final r in focusHistory) r.sessionId: r};

  final todayWib = tz.TZDateTime.from(now.toUtc(), jakarta);
  final cutoff14 = tz.TZDateTime(
    jakarta,
    todayWib.year,
    todayWib.month,
    todayWib.day - 13,
  ).toUtc();

  var completedCount = 0;
  var missedCount = 0;
  var totalMinutes = 0;
  final activeDayKeys = <String>{};
  final minutesByCourse = <String, int>{};
  final sessionsByCourse = <String, int>{};
  final rawCourseByLabel = <String, String?>{};

  for (final session in snapshot.sessions) {
    if (session.status == SessionStatus.missed) {
      missedCount++;
      continue;
    }
    if (session.status != SessionStatus.completed) continue;

    completedCount++;
    final plannedMinutes = session.endsAt
        .difference(session.startsAt)
        .inMinutes;
    final rec = recordBySession[session.id];
    final effectiveMinutes =
        (session.measuredFocusMinutes != null &&
            session.measuredFocusMinutes! > 0)
        ? session.measuredFocusMinutes!
        : (rec != null && rec.actualMinutes > 0)
        ? rec.actualMinutes
        : plannedMinutes;
    totalMinutes += effectiveMinutes;

    final stamp = (session.closedAt ?? session.startsAt).toUtc();
    if (!stamp.isBefore(cutoff14) && !stamp.isAfter(now.toUtc().add(const Duration(days: 1)))) {
      final wib = tz.TZDateTime.from(stamp, jakarta);
      activeDayKeys.add('${wib.year}-${wib.month}-${wib.day}');
    }

    final rawCourse = taskById[session.taskId]?.course?.trim();
    final label = (rawCourse == null || rawCourse.isEmpty)
        ? 'Tanpa mata kuliah'
        : rawCourse;
    minutesByCourse[label] = (minutesByCourse[label] ?? 0) + effectiveMinutes;
    sessionsByCourse[label] = (sessionsByCourse[label] ?? 0) + 1;
    rawCourseByLabel[label] = (rawCourse == null || rawCourse.isEmpty)
        ? null
        : rawCourse;
  }

  const calibrator = EstimationCalibrator();
  final overallCal = calibrator.calibrate(
    records: focusHistory,
    snapshot: snapshot,
  );

  final courseStats = <CourseFocusStat>[];
  for (final entry in minutesByCourse.entries) {
    final rawCourse = rawCourseByLabel[entry.key];
    EstimationCalibration? courseCal;
    if (rawCourse != null) {
      final cal = calibrator.calibrate(
        records: focusHistory,
        snapshot: snapshot,
        course: rawCourse,
      );
      if (cal != null && cal.courseLabel != null) {
        courseCal = cal;
      }
    }
    courseStats.add(
      CourseFocusStat(
        courseLabel: entry.key,
        focusMinutes: entry.value,
        completedSessions: sessionsByCourse[entry.key] ?? 0,
        realityFactor: courseCal?.realityFactor,
      ),
    );
  }
  courseStats.sort((a, b) {
    final cmp = b.focusMinutes.compareTo(a.focusMinutes);
    return cmp != 0 ? cmp : a.courseLabel.compareTo(b.courseLabel);
  });

  final closedTotal = completedCount + missedCount;
  final rate = closedTotal == 0
      ? null
      : ((completedCount * 100) / closedTotal).round();

  return StudyInsightsReport(
    totalCompletedSessions: completedCount,
    totalMissedSessions: missedCount,
    totalCompletedMinutes: totalMinutes,
    activeDaysLast14: activeDayKeys.length,
    completionRatePercent: rate,
    courseStats: List.unmodifiable(courseStats),
    overallCalibration: overallCal,
  );
}
