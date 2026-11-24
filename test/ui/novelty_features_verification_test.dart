import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:timezone/data/latest.dart' as tz_data;
import 'package:waktu_tugas/app/theme.dart';
import 'package:waktu_tugas/features/home/home_screen.dart';
import 'package:waktu_tugas/features/schedule/schedule_screen.dart';
import 'package:waktu_tugas/features/schedule/session_screen.dart';
import 'package:waktu_tugas/features/tasks/task_form_screen.dart';
import 'package:waktu_tugas/planner/estimation_calibration.dart';
import 'package:waktu_tugas/planner/models.dart';
import 'package:waktu_tugas/state/planner_controller.dart';

void main() {
  setUpAll(() async {
    tz_data.initializeTimeZones();
    await initializeDateFormatting('id_ID');
  });

  final now = DateTime.utc(2026, 6, 1, 2, 0); // 09:00 WIB

  testWidgets(
    'TaskFormScreen menampilkan saran kalibrasi estimasi pribadi dan pilihan jenis fokus',
    (tester) async {
      final storage = MemoryFocusHistoryStorage();
      await storage.write('demo', [
        FocusHistoryRecord(
          sessionId: 'old-1',
          taskId: 'old-t',
          course: 'Algoritma',
          actualMinutes: 60,
          remainingBefore: 120,
          remainingAfter: 80, // 1.5x
          recordedAtUtc: now.subtract(const Duration(days: 1)),
        ),
      ]);

      final planner = PlannerController(
        clock: () => now,
        initial: PlannerSnapshot(
          revision: 1,
          tasks: [],
          timeWindows: [],
          activities: [],
          sessions: [],
        ),
        focusHistoryStorage: storage,
      );
      await tester.runAsync(() async {
        await Future<void>.delayed(const Duration(milliseconds: 20));
      });

      await tester.pumpWidget(
        MaterialApp(
          theme: buildTheme(brightness: Brightness.light),
          home: TaskFormScreen(planner: planner),
        ),
      );
      await tester.pumpAndSettle();

      await tester.enterText(find.byKey(const Key('title')), 'Tugas Graf');
      await tester.enterText(find.byKey(const Key('remaining')), '120');
      await tester.pumpAndSettle();

      // Saran kalibrasi 1.50x -> 180 mnt tampil dan bisa diterapkan 1 ketukan
      expect(find.byKey(const Key('estimation-calibration-hint')), findsOneWidget);
      expect(find.text('Gunakan saran (180 mnt)'), findsOneWidget);

      await tester.ensureVisible(find.byKey(const Key('apply-calibration-btn')));
      await tester.tap(find.byKey(const Key('apply-calibration-btn')));
      await tester.pumpAndSettle();
      expect(find.text('180'), findsOneWidget);

      // Pilih Fokus mendalam
      await tester.ensureVisible(find.byKey(const Key('focus-mode-deep')));
      await tester.tap(find.byKey(const Key('focus-mode-deep')));
      await tester.pumpAndSettle();

      await tester.tap(find.text('Simpan tugas'));
      await tester.pumpAndSettle();

      expect(planner.snapshot.tasks.single.remainingMinutes, 180);
      expect(planner.snapshot.tasks.single.focusMode, FocusMode.deep);
    },
  );

  testWidgets(
    'HomeScreen menampilkan peringatan dini Indeks Risiko Beban Tenggat saat kapasitas defisit',
    (tester) async {
      final planner = PlannerController(
        clock: () => now,
        initial: PlannerSnapshot(
          revision: 1,
          tasks: [
            Task(
              id: 't1',
              title: 'Tugas Padat',
              remainingMinutes: 180,
              deadlineAt: DateTime.utc(2026, 6, 2, 16, 59),
              createdAt: now,
            ),
          ],
          timeWindows: [
            TimeWindow(
              id: 'w1',
              date: '2026-06-01',
              startMinute: 1140, // 19:00-21:00 (120 mnt)
              endMinute: 1260,
            ),
          ],
          activities: [],
          sessions: [],
        ),
      );

      await tester.pumpWidget(
        MaterialApp(
          theme: buildTheme(brightness: Brightness.light),
          home: Scaffold(body: HomeScreen(planner: planner)),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.byKey(const Key('crunch-warning-card')), findsOneWidget);
      expect(
        find.textContaining('Peringatan dini: defisit kapasitas (150%)'),
        findsOneWidget,
      );
    },
  );

  testWidgets(
    'ScheduleScreen menampilkan kartu Pulihkan rencana setelah sesi ditandai terlewat',
    (tester) async {
      final planner = PlannerController(
        clock: () => DateTime.utc(2026, 6, 1, 13, 5),
        initial: PlannerSnapshot(
          revision: 1,
          tasks: [
            Task(
              id: 't1',
              title: 'Tugas Statistik',
              remainingMinutes: 120,
              deadlineAt: DateTime.utc(2026, 6, 3, 16, 59),
              createdAt: now,
            ),
          ],
          timeWindows: [
            TimeWindow(
              id: 'w1',
              date: '2026-06-02',
              startMinute: 1140,
              endMinute: 1260,
            ),
          ],
          activities: [],
          sessions: [
            PlannerSession(
              id: 's1',
              taskId: 't1',
              startsAt: DateTime.utc(2026, 6, 1, 12, 0),
              endsAt: DateTime.utc(2026, 6, 1, 13, 0),
              status: SessionStatus.planned,
            ),
          ],
        ),
      );

      await tester.runAsync(() async {
        await planner.recordProgress('s1', SessionStatus.missed, null);
      });

      await tester.pumpWidget(
        MaterialApp(
          theme: buildTheme(brightness: Brightness.light),
          home: Scaffold(body: ScheduleScreen(planner: planner)),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.byKey(const Key('missed-recovery-card')), findsOneWidget);
      expect(find.text('Sebar ke slot tersisa'), findsOneWidget);
      expect(find.text('Cari slot pengganti'), findsOneWidget);
    },
  );

  testWidgets(
    'Kontrak fokus subtugas di SessionScreen menyarankan sisa proporsional dan menyimpan bukti progres + riwayat kalibrasi',
    (tester) async {
      final sessionNow = DateTime.utc(2026, 6, 1, 12, 10);
      final planner = PlannerController(
        clock: () => sessionNow,
        initial: PlannerSnapshot(
          revision: 1,
          tasks: [
            Task(
              id: 't1',
              title: 'Makalah Etika',
              course: 'Etika Profesi',
              remainingMinutes: 100,
              deadlineAt: DateTime.utc(2026, 6, 3, 16, 59),
              createdAt: now,
              subtasks: [
                Subtask(id: 'st1', taskId: 't1', title: 'Pendahuluan'),
                Subtask(id: 'st2', taskId: 't1', title: 'Pembahasan'),
              ],
            ),
          ],
          timeWindows: [],
          activities: [],
          sessions: [
            PlannerSession(
              id: 's1',
              taskId: 't1',
              startsAt: DateTime.utc(2026, 6, 1, 12, 0),
              endsAt: DateTime.utc(2026, 6, 1, 13, 0),
              status: SessionStatus.planned,
            ),
          ],
        ),
      );

      await tester.pumpWidget(
        MaterialApp(
          theme: buildTheme(brightness: Brightness.light),
          home: SessionScreen(planner: planner, sessionId: 's1'),
        ),
      );
      await tester.pumpAndSettle();

      // 1. Pilih kontrak fokus subtugas st1
      await tester.ensureVisible(find.byKey(const Key('commit-subtask-st1')));
      await tester.tap(find.byKey(const Key('commit-subtask-st1')));
      await tester.pumpAndSettle();

      // 2. Mulai lalu Selesai timer -> masuk Catat progres
      await tester.ensureVisible(find.text('Mulai'));
      await tester.tap(find.text('Mulai'));
      await tester.pumpAndSettle();

      await tester.ensureVisible(find.text('Selesai'));
      await tester.tap(find.text('Selesai'));
      await tester.pumpAndSettle();

      // 3. Konfirmasi st1 tuntas -> saran sisa proporsional 50 mnt muncul (1 dari 2 sisa)
      expect(find.byKey(const Key('subtask-commitment-review')), findsOneWidget);
      await tester.ensureVisible(find.byKey(const Key('confirm-subtask-st1')));
      await tester.tap(find.byKey(const Key('confirm-subtask-st1')));
      await tester.pumpAndSettle();

      expect(find.text('Pakai saran sisa (50 mnt)'), findsOneWidget);
      await tester.tap(find.byKey(const Key('apply-proportional-remaining')));
      await tester.pumpAndSettle();

      // 4. Simpan progres -> st1 menjadi selesai, sisa tugas 50 mnt, dan FocusHistoryRecord tercatat
      await tester.tap(find.text('Simpan progres'));
      await tester.pumpAndSettle();

      final savedTask = planner.taskById('t1')!;
      expect(savedTask.remainingMinutes, 50);
      expect(savedTask.subtasks.first.isCompleted, isTrue);
      expect(planner.focusHistory.length, 1);
      expect(planner.focusHistory.single.reducedMinutes, 50);
    },
  );
}
