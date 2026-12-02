import 'models.dart';
import 'schedule.dart';

enum CrunchLevel { safe, elevated, critical, deficit }

/// Titik kepadatan kapasitas sebelum tenggat tertentu dalam jendela 14 hari.
class DeadlineCrunchPoint {
  final DateTime deadlineAt;
  final int cumulativeDemandMinutes;
  final int cumulativeAvailableMinutes;
  final double densityRatio;
  final CrunchLevel level;
  final List<Task> tasksUpToDeadline;

  const DeadlineCrunchPoint({
    required this.deadlineAt,
    required this.cumulativeDemandMinutes,
    required this.cumulativeAvailableMinutes,
    required this.densityRatio,
    required this.level,
    required this.tasksUpToDeadline,
  });

  int get densityPercent => (densityRatio * 100).round();
  int get deficitMinutes =>
      cumulativeDemandMinutes > cumulativeAvailableMinutes
      ? cumulativeDemandMinutes - cumulativeAvailableMinutes
      : 0;
}

/// Ringkasan indeks risiko beban tenggat (Deadline Crunch / Burnout Early-Warning).
class DeadlineCrunchReport {
  final DeadlineCrunchPoint? peak;
  final List<DeadlineCrunchPoint> milestones;

  const DeadlineCrunchReport({required this.peak, required this.milestones});

  CrunchLevel get level => peak?.level ?? CrunchLevel.safe;
  bool get hasWarning =>
      level == CrunchLevel.critical || level == CrunchLevel.deficit;
}

DeadlineCrunchReport analyzeDeadlineCrunch(
  PlannerSnapshot snapshot,
  DateTime now,
) {
  final end = horizonEnd(now);
  final activeTasks =
      snapshot.tasks
          .where(
            (t) =>
                t.remainingMinutes > 0 &&
                t.deadlineAt.isAfter(now) &&
                !t.deadlineAt.isAfter(end),
          )
          .toList()
        ..sort((a, b) => a.deadlineAt.compareTo(b.deadlineAt));

  if (activeTasks.isEmpty) {
    return const DeadlineCrunchReport(peak: null, milestones: []);
  }

  final availableSlots = expandWindows(snapshot, now);
  final uniqueDeadlines = <DateTime>[];
  for (final t in activeTasks) {
    if (uniqueDeadlines.isEmpty || uniqueDeadlines.last != t.deadlineAt) {
      uniqueDeadlines.add(t.deadlineAt);
    }
  }

  final milestones = <DeadlineCrunchPoint>[];
  for (final deadline in uniqueDeadlines) {
    final tasksUpTo = activeTasks
        .where((t) => !t.deadlineAt.isAfter(deadline))
        .toList();
    final demand = tasksUpTo.fold<int>(0, (sum, t) => sum + t.remainingMinutes);

    var availMinutes = 0;
    for (final slot in availableSlots) {
      if (!slot.start.isBefore(deadline)) continue;
      final limit = slot.end.isBefore(deadline) ? slot.end : deadline;
      final mins = limit.difference(slot.start).inMinutes;
      if (mins > 0) availMinutes += mins;
    }

    final ratio = availMinutes == 0
        ? (demand > 0 ? 2.0 : 0.0)
        : demand / availMinutes;

    final level = (availMinutes == 0 && demand > 0) || ratio > 1.0
        ? CrunchLevel.deficit
        : ratio >= 0.80
        ? CrunchLevel.critical
        : ratio >= 0.65
        ? CrunchLevel.elevated
        : CrunchLevel.safe;

    milestones.add(
      DeadlineCrunchPoint(
        deadlineAt: deadline,
        cumulativeDemandMinutes: demand,
        cumulativeAvailableMinutes: availMinutes,
        densityRatio: ratio,
        level: level,
        tasksUpToDeadline: tasksUpTo,
      ),
    );
  }

  DeadlineCrunchPoint? peak;
  for (final m in milestones) {
    if (peak == null || m.densityRatio > peak.densityRatio) {
      peak = m;
    }
  }

  return DeadlineCrunchReport(peak: peak, milestones: milestones);
}
