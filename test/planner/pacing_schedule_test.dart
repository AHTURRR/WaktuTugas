import 'package:flutter_test/flutter_test.dart';
import 'package:timezone/data/latest.dart' as tz_data;
import 'package:waktu_tugas/planner/models.dart';
import 'package:waktu_tugas/planner/schedule.dart';

void main() {
  setUpAll(tz_data.initializeTimeZones);

  test('buildPreview dengan PacingConfig memecah slot panjang dengan jeda istirahat sehat', () {
    final now = DateTime.utc(2026, 11, 9, 10, 0); // 17:00 WIB
    final snapshot = PlannerSnapshot(
      revision: 1,
      tasks: [
        Task(
          id: 't1',
          title: 'Proyek Basis Data',
          deadlineAt: DateTime.utc(2026, 11, 10, 16, 0),
          remainingMinutes: 150,
          createdAt: DateTime.utc(2026, 11, 8, 0, 0),
        ),
      ],
      timeWindows: [
        // 19:00–22:00 WIB (180 menit)
        TimeWindow(
          id: 'w1',
          date: '2026-11-09',
          startMinute: 19 * 60,
          endMinute: 22 * 60,
        ),
      ],
      activities: const [],
      sessions: const [],
    );

    // Tanpa pacing: 1 blok penuh 150 menit (19:00–21:30 WIB)
    final noPacing = buildPreview(snapshot, now);
    expect(noPacing.sessions.length, 1);
    expect(
      noPacing.sessions.single.endsAt
          .difference(noPacing.sessions.single.startsAt)
          .inMinutes,
      150,
    );
    expect(noPacing.unallocated, isEmpty);

    // Dengan pacing 60 mnt fokus + 10 mnt rehat:
    // Blok 1: 19:00–20:00 (60 mnt), rehat 20:00–20:10
    // Blok 2: 20:10–21:10 (60 mnt), rehat 21:10–21:20
    // Blok 3: 21:20–21:50 (30 mnt)
    final paced = buildPreview(
      snapshot,
      now,
      pacing: PacingConfig.balanced60_10,
    );
    expect(paced.unallocated, isEmpty);
    expect(paced.sessions.length, 3);
    expect(paced.sessions[0].startsAt, DateTime.utc(2026, 11, 9, 12, 0));
    expect(paced.sessions[0].endsAt, DateTime.utc(2026, 11, 9, 13, 0));
    expect(paced.sessions[1].startsAt, DateTime.utc(2026, 11, 9, 13, 10));
    expect(paced.sessions[1].endsAt, DateTime.utc(2026, 11, 9, 14, 10));
    expect(paced.sessions[2].startsAt, DateTime.utc(2026, 11, 9, 14, 20));
    expect(paced.sessions[2].endsAt, DateTime.utc(2026, 11, 9, 14, 50));
  });

  test('PacingConfig menghormati anti-fragmentasi FocusMode.deep', () {
    final now = DateTime.utc(2026, 11, 9, 10, 0);
    final snapshot = PlannerSnapshot(
      revision: 1,
      tasks: [
        Task(
          id: 't-deep',
          title: 'Riset Algoritma',
          deadlineAt: DateTime.utc(2026, 11, 10, 16, 0),
          remainingMinutes: 120,
          createdAt: DateTime.utc(2026, 11, 8, 0, 0),
          focusMode: FocusMode.deep,
        ),
      ],
      timeWindows: [
        // 19:00–20:40 WIB (100 menit): blok 1 = 60 mnt + 10 mnt rehat -> sisa 30 mnt (< 45 mnt untuk deep!)
        TimeWindow(
          id: 'w1',
          date: '2026-11-09',
          startMinute: 19 * 60,
          endMinute: 20 * 60 + 40,
        ),
      ],
      activities: const [],
      sessions: const [],
    );

    final paced = buildPreview(
      snapshot,
      now,
      pacing: PacingConfig.balanced60_10,
    );
    expect(paced.sessions.length, 1);
    expect(
      paced.sessions.single.endsAt
          .difference(paced.sessions.single.startsAt)
          .inMinutes,
      60,
    );
    expect(paced.unallocated.single.minutes, 60);
  });
}
