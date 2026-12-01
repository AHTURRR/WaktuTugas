import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:timezone/data/latest.dart' as tz_data;
import 'package:waktu_tugas/app/theme.dart';
import 'package:waktu_tugas/features/schedule/schedule_visualizer_card.dart';
import 'package:waktu_tugas/planner/models.dart';
import 'package:waktu_tugas/planner/schedule_visualizer.dart';
import 'package:waktu_tugas/state/planner_controller.dart';

void main() {
  setUpAll(() async {
    tz_data.initializeTimeZones();
    await initializeDateFormatting('id_ID');
  });

  final now = DateTime.utc(2026, 6, 1, 2, 0); // 09:00 WIB

  PlannerSnapshot sampleSnapshot() {
    return PlannerSnapshot(
      revision: 1,
      tasks: [
        Task(
          id: 't1',
          title: 'Tugas Struktur Data',
          remainingMinutes: 120,
          deadlineAt: DateTime.utc(2026, 6, 2, 16, 59), // 2 Juni 23:59 WIB
          createdAt: DateTime.utc(2026, 5, 30),
        ),
      ],
      timeWindows: [
        TimeWindow(
          id: 'w1',
          date: '2026-06-01',
          startMinute: 1140, // 19:00-21:00 WIB (120 mnt)
          endMinute: 1260,
        ),
        TimeWindow(
          id: 'w2',
          date: '2026-06-02',
          startMinute: 1140, // 19:00-20:00 WIB (60 mnt)
          endMinute: 1200,
        ),
      ],
      activities: [],
      sessions: [
        PlannerSession(
          id: 's1',
          taskId: 't1',
          startsAt: DateTime.utc(2026, 6, 1, 12, 0), // 19:00 WIB
          endsAt: DateTime.utc(2026, 6, 1, 14, 0), // 21:00 WIB (120 mnt)
          status: SessionStatus.planned,
        ),
      ],
    );
  }

  test(
    'buildScheduleTimeline menghasilkan 14 hari WIB dengan kapasitas, alokasi, dan penanda tenggat akurat',
    () {
      final snap = sampleSnapshot();
      final model = buildScheduleTimeline(snapshot: snap, now: now);

      expect(model.days.length, 14);
      expect(model.totalAvailableMinutes, 180);
      expect(model.totalAllocatedMinutes, 120);
      expect(model.totalFreeRemainingMinutes, 60);

      // Hari ke-1 (2026-06-01): 120/120 terisi, 1 sesi
      expect(model.days[0].dateKey, '2026-06-01');
      expect(model.days[0].allocatedMinutes, 120);
      expect(model.days[0].availableMinutes, 120);
      expect(model.days[0].sessionCount, 1);

      // Hari ke-2 (2026-06-02): 0/60 terisi, ada 1 tenggat
      expect(model.days[1].dateKey, '2026-06-02');
      expect(model.days[1].availableMinutes, 60);
      expect(model.days[1].deadlines.length, 1);
      expect(model.days[1].deadlines.single.title, 'Tugas Struktur Data');
    },
  );

  testWidgets(
    'ScheduleVisualizerCard interaktif pada 375 dp + teks 1.8x dan tema gelap',
    (tester) async {
      tester.view.physicalSize = const Size(375, 812);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(() {
        tester.view.resetPhysicalSize();
        tester.view.resetDevicePixelRatio();
      });

      final snap = sampleSnapshot();
      final planner = PlannerController(clock: () => now, initial: snap);

      await tester.pumpWidget(
        MaterialApp(
          theme: buildTheme(brightness: Brightness.dark),
          home: MediaQuery(
            data: const MediaQueryData(textScaler: TextScaler.linear(1.8)),
            child: Scaffold(
              body: SingleChildScrollView(
                child: ScheduleVisualizerCard(planner: planner),
              ),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      // Hari pertama terpilih secara default -> menampilkan sesi terjadwal
      expect(find.byKey(const Key('schedule-visualizer')), findsOneWidget);
      expect(find.text('Tugas Struktur Data'), findsOneWidget);
      expect(find.text('19:00–21:00 WIB · 120 mnt · Terjadwal'), findsOneWidget);

      // Ketuk hari ke-2 (2026-06-02) -> menampilkan penanda tenggat dan slot luang bersih
      final day2 = find.byKey(const Key('visualizer-day-2026-06-02'));
      await tester.ensureVisible(day2);
      await tester.tap(day2);
      await tester.pumpAndSettle();

      expect(
        find.textContaining('Tenggat · Tugas Struktur Data'),
        findsOneWidget,
      );
      expect(find.textContaining('19:00–20:00'), findsOneWidget);
    },
  );

  testWidgets(
    'ScheduleVisualizerCard mode pratinjau menampilkan kekurangan kapasitas jika ada shortfall',
    (tester) async {
      final snap = PlannerSnapshot(
        revision: 1,
        tasks: [
          Task(
            id: 't1',
            title: 'Tugas Besar',
            remainingMinutes: 180,
            deadlineAt: DateTime.utc(2026, 6, 2, 16, 59),
            createdAt: DateTime.utc(2026, 5, 30),
          ),
        ],
        timeWindows: [
          TimeWindow(
            id: 'w1',
            date: '2026-06-01',
            startMinute: 1140, // 120 mnt tersedia -> kurang 60 mnt
            endMinute: 1260,
          ),
        ],
        activities: [],
        sessions: [],
      );
      final planner = PlannerController(clock: () => now, initial: snap);
      await tester.runAsync(() async {
        await planner.generatePreview();
      });

      final previewModel = buildScheduleTimeline(
        snapshot: planner.snapshot,
        now: planner.now,
        preview: planner.preview,
      );
      expect(previewModel.totalShortfallMinutes, 60);

      await tester.pumpWidget(
        MaterialApp(
          theme: buildTheme(brightness: Brightness.light),
          home: Scaffold(
            body: SingleChildScrollView(
              child: ScheduleVisualizerCard(planner: planner, usePreview: true),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(
        find.byKey(const Key('preview-schedule-visualizer')),
        findsOneWidget,
      );
      expect(find.text('Kurang 60 mnt'), findsOneWidget);
    },
  );
}
