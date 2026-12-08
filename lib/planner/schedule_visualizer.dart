import 'package:timezone/timezone.dart' as tz;
import 'models.dart';
import 'schedule.dart';

enum TimelineBlockKind { freeWindow, plannedSession, completedSession, missedSession, proposedSession }

/// Satu blok waktu pada hari tertentu dalam WIB.
class TimelineBlock {
  final TimelineBlockKind kind;
  final DateTime startsAt;
  final DateTime endsAt;
  final String label;
  final String? sessionId;
  final String? taskId;

  const TimelineBlock({
    required this.kind,
    required this.startsAt,
    required this.endsAt,
    required this.label,
    this.sessionId,
    this.taskId,
  });

  int get minutes => endsAt.difference(startsAt).inMinutes;
}

/// Ringkasan kapasitas dan blok waktu untuk satu tanggal kalender WIB.
class DayTimelineSummary {
  final DateTime dateWib;
  final String dateKey;
  final int availableMinutes;
  final int allocatedMinutes;
  final List<TimelineBlock> blocks;
  final List<Task> deadlines;

  const DayTimelineSummary({
    required this.dateWib,
    required this.dateKey,
    required this.availableMinutes,
    required this.allocatedMinutes,
    required this.blocks,
    required this.deadlines,
  });

  int get freeRemainingMinutes =>
      availableMinutes > allocatedMinutes ? availableMinutes - allocatedMinutes : 0;

  double get utilizationRatio {
    if (availableMinutes <= 0) return allocatedMinutes > 0 ? 1.0 : 0.0;
    return (allocatedMinutes / availableMinutes).clamp(0.0, 1.0);
  }

  int get sessionCount => blocks
      .where((b) => b.kind != TimelineBlockKind.freeWindow)
      .length;
}

/// Model visualisasi penjadwalan 14 hari kalender WIB.
class ScheduleTimelineModel {
  final bool isPreviewMode;
  final int totalAvailableMinutes;
  final int totalAllocatedMinutes;
  final int totalShortfallMinutes;
  final List<DayTimelineSummary> days;

  const ScheduleTimelineModel({
    required this.isPreviewMode,
    required this.totalAvailableMinutes,
    required this.totalAllocatedMinutes,
    required this.totalShortfallMinutes,
    required this.days,
  });

  int get totalFreeRemainingMinutes =>
      totalAvailableMinutes > totalAllocatedMinutes
      ? totalAvailableMinutes - totalAllocatedMinutes
      : 0;

  double get utilizationRatio {
    if (totalAvailableMinutes <= 0) return totalAllocatedMinutes > 0 ? 1.0 : 0.0;
    return (totalAllocatedMinutes / totalAvailableMinutes).clamp(0.0, 1.0);
  }
}

String _wibDateKey(DateTime instant) {
  final d = tz.TZDateTime.from(instant, jakarta);
  return '${d.year.toString().padLeft(4, '0')}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';
}

ScheduleTimelineModel buildScheduleTimeline({
  required PlannerSnapshot snapshot,
  required DateTime now,
  SchedulePreview? preview,
}) {
  final usePreview = preview != null;
  final today = tz.TZDateTime.from(now, jakarta);
  final available = expandWindows(snapshot, now);
  final taskById = {for (final t in snapshot.tasks) t.id: t};

  final days = <DayTimelineSummary>[];
  var totalAvail = 0;
  var totalAlloc = 0;

  for (var offset = 0; offset < 14; offset++) {
    final dayStart = tz.TZDateTime(jakarta, today.year, today.month, today.day + offset);
    final dayEnd = tz.TZDateTime(jakarta, today.year, today.month, today.day + offset + 1);
    final dayStartUtc = dayStart.toUtc();
    final dayEndUtc = dayEnd.toUtc();
    final key = _wibDateKey(dayStartUtc);

    final blocks = <TimelineBlock>[];
    var dayAvail = 0;
    var dayAlloc = 0;

    // 1. Rentang waktu luang bersih pada hari ini
    for (final slot in available) {
      if (!slot.start.isBefore(dayEndUtc) || !slot.end.isAfter(dayStartUtc)) {
        continue;
      }
      final cs = slot.start.isBefore(dayStartUtc) ? dayStartUtc : slot.start;
      final ce = slot.end.isAfter(dayEndUtc) ? dayEndUtc : slot.end;
      final mins = ce.difference(cs).inMinutes;
      if (mins > 0) {
        dayAvail += mins;
        blocks.add(
          TimelineBlock(
            kind: TimelineBlockKind.freeWindow,
            startsAt: cs,
            endsAt: ce,
            label: 'Waktu luang tersedia',
          ),
        );
      }
    }

    // 2. Sesi belajar (pratinjau atau terkonfirmasi)
    if (usePreview) {
      for (final s in preview.sessions) {
        if (!s.startsAt.isBefore(dayEndUtc) || !s.endsAt.isAfter(dayStartUtc)) {
          continue;
        }
        final cs = s.startsAt.isBefore(dayStartUtc) ? dayStartUtc : s.startsAt;
        final ce = s.endsAt.isAfter(dayEndUtc) ? dayEndUtc : s.endsAt;
        final mins = ce.difference(cs).inMinutes;
        if (mins > 0) {
          dayAlloc += mins;
          blocks.add(
            TimelineBlock(
              kind: TimelineBlockKind.proposedSession,
              startsAt: cs,
              endsAt: ce,
              label: taskById[s.taskId]?.title ?? s.taskId,
              taskId: s.taskId,
            ),
          );
        }
      }
    } else {
      for (final s in snapshot.sessions) {
        if (s.status == SessionStatus.cancelled) continue;
        if (!s.startsAt.isBefore(dayEndUtc) || !s.endsAt.isAfter(dayStartUtc)) {
          continue;
        }
        final cs = s.startsAt.isBefore(dayStartUtc) ? dayStartUtc : s.startsAt;
        final ce = s.endsAt.isAfter(dayEndUtc) ? dayEndUtc : s.endsAt;
        final mins = ce.difference(cs).inMinutes;
        if (mins > 0) {
          dayAlloc += mins;
          blocks.add(
            TimelineBlock(
              kind: switch (s.status) {
                SessionStatus.completed => TimelineBlockKind.completedSession,
                SessionStatus.missed => TimelineBlockKind.missedSession,
                _ => TimelineBlockKind.plannedSession,
              },
              startsAt: cs,
              endsAt: ce,
              label: taskById[s.taskId]?.title ?? s.taskId,
              sessionId: s.id,
              taskId: s.taskId,
            ),
          );
        }
      }
    }

    blocks.sort((a, b) {
      final cmp = a.startsAt.compareTo(b.startsAt);
      if (cmp != 0) return cmp;
      // Tampilkan sesi sebelum rentang luang latar jika mulai bersamaan
      if (a.kind == TimelineBlockKind.freeWindow &&
          b.kind != TimelineBlockKind.freeWindow) {
        return 1;
      }
      if (a.kind != TimelineBlockKind.freeWindow &&
          b.kind == TimelineBlockKind.freeWindow) {
        return -1;
      }
      return 0;
    });

    // 3. Tenggat tugas aktif yang jatuh pada hari ini
    final deadlines = snapshot.tasks
        .where(
          (t) =>
              t.remainingMinutes > 0 &&
              !t.deadlineAt.isBefore(dayStartUtc) &&
              t.deadlineAt.isBefore(dayEndUtc),
        )
        .toList()
      ..sort((a, b) => a.deadlineAt.compareTo(b.deadlineAt));

    totalAvail += dayAvail;
    totalAlloc += dayAlloc;
    days.add(
      DayTimelineSummary(
        dateWib: dayStart,
        dateKey: key,
        availableMinutes: dayAvail,
        allocatedMinutes: dayAlloc,
        blocks: blocks,
        deadlines: deadlines,
      ),
    );
  }

  final shortfall = usePreview
      ? preview.unallocated.fold<int>(0, (sum, u) => sum + u.minutes)
      : 0;

  return ScheduleTimelineModel(
    isPreviewMode: usePreview,
    totalAvailableMinutes: totalAvail,
    totalAllocatedMinutes: totalAlloc,
    totalShortfallMinutes: shortfall,
    days: days,
  );
}
