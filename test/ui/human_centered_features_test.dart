import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:timezone/data/latest.dart' as tz_data;
import 'package:waktu_tugas/app/theme.dart';
import 'package:waktu_tugas/data/local_reminder_service.dart';
import 'package:waktu_tugas/data/offline_progress_draft_storage.dart';
import 'package:waktu_tugas/features/auth/account_screen.dart';
import 'package:waktu_tugas/features/schedule/schedule_screen.dart';
import 'package:waktu_tugas/features/schedule/session_screen.dart';
import 'package:waktu_tugas/features/schedule/study_insights_screen.dart';
import 'package:waktu_tugas/features/tasks/task_form_screen.dart';
import 'package:waktu_tugas/features/tasks/tasks_screen.dart';
import 'package:waktu_tugas/features/time/time_screen.dart';
import 'package:waktu_tugas/planner/models.dart';
import 'package:waktu_tugas/planner/schedule.dart';
import 'package:waktu_tugas/state/auth_controller.dart';
import 'package:waktu_tugas/state/planner_controller.dart';

class _OfflinePlanner extends PlannerController {
  _OfflinePlanner({super.clock, super.initial, super.offlineDraftStorage});
  @override
  bool get isOfflineSnapshot => true;
}

class _SilentGateway implements LocalNotificationGateway {
  @override
  Future<void> initialize({
    required void Function(String? payload) onTap,
  }) async {}
  @override
  Future<String?> getLaunchPayload() async => null;
  @override
  Future<bool> requestPermission() async => true;
  @override
  Future<void> scheduleSessionReminder({
    required int id,
    required DateTime fireAtUtc,
    required String title,
    required String body,
    required String payload,
  }) async {}
  @override
  Future<void> cancel(int id) async {}
  @override
  Future<void> cancelAll() async {}
}

Widget _wrap(Widget child) => MaterialApp(
  theme: buildTheme(brightness: Brightness.light),
  home: child,
);

void main() {
  setUpAll(() async {
    tz_data.initializeTimeZones();
    await initializeDateFormatting('id_ID');
  });

  final now = DateTime.utc(2026, 11, 9, 12, 30); // 19:30 WIB

  testWidgets('F1: TaskFormScreen menyimpan catatan & tautan, menolak URL tidak valid', (t) async {
    final planner = PlannerController(
      clock: () => now,
      initial: PlannerSnapshot(
        revision: 0,
        tasks: const [],
        timeWindows: const [],
        activities: const [],
        sessions: const [],
      ),
    );
    await t.pumpWidget(_wrap(TaskFormScreen(planner: planner)));
    await t.pumpAndSettle();

    await t.enterText(find.byKey(const Key('title')), 'Resume Artikel AI');
    await t.enterText(find.byKey(const Key('task-notes')), 'Ringkas 3 halaman');
    await t.enterText(find.byKey(const Key('task-reference-url')), 'bukan-url');
    await t.tap(find.text('Simpan tugas'));
    await t.pumpAndSettle();
    expect(find.textContaining('http:// atau https://'), findsOneWidget);
    expect(planner.snapshot.tasks, isEmpty);

    await t.enterText(
      find.byKey(const Key('task-reference-url')),
      'https://scholar.google.com/paper',
    );
    await t.tap(find.text('Simpan tugas'));
    await t.pumpAndSettle();

    expect(planner.snapshot.tasks.length, 1);
    expect(planner.snapshot.tasks.single.notes, 'Ringkas 3 halaman');
    expect(
      planner.snapshot.tasks.single.referenceUrl,
      'https://scholar.google.com/paper',
    );
  });

  testWidgets('F5: TasksScreen mendukung pencarian, filter mata kuliah/fokus, dan duplikasi +7 hari', (t) async {
    final planner = PlannerController(
      clock: () => now,
      initial: PlannerSnapshot(
        revision: 1,
        tasks: [
          Task(
            id: 't1',
            title: 'Praktikum SQL',
            course: 'Basis Data',
            deadlineAt: now.add(const Duration(days: 2)),
            remainingMinutes: 90,
            createdAt: now.subtract(const Duration(days: 1)),
            focusMode: FocusMode.deep,
          ),
          Task(
            id: 't2',
            title: 'Ringkasan Jaringan',
            course: 'Jaringan',
            deadlineAt: now.add(const Duration(days: 3)),
            remainingMinutes: 45,
            createdAt: now.subtract(const Duration(days: 1)),
            focusMode: FocusMode.light,
          ),
        ],
        timeWindows: const [],
        activities: const [],
        sessions: const [],
      ),
    );

    await t.pumpWidget(_wrap(Scaffold(body: TasksScreen(planner: planner))));
    await t.pumpAndSettle();

    expect(find.text('Praktikum SQL'), findsOneWidget);
    expect(find.text('Ringkasan Jaringan'), findsOneWidget);

    // Buka filter & pilih mata kuliah Basis Data
    await t.tap(find.byKey(const Key('toggle-task-filters-btn')));
    await t.pumpAndSettle();
    await t.tap(find.byKey(const Key('filter-course-Basis Data')));
    await t.pumpAndSettle();
    expect(find.text('Praktikum SQL'), findsOneWidget);
    expect(find.text('Ringkasan Jaringan'), findsNothing);

    // Reset filter lalu cari dengan teks
    await t.tap(find.byKey(const Key('clear-task-filters-btn')));
    await t.pumpAndSettle();
    await t.enterText(find.byKey(const Key('tasks-search-field')), 'Jaringan');
    await t.pumpAndSettle();
    expect(find.text('Ringkasan Jaringan'), findsOneWidget);
    expect(find.text('Praktikum SQL'), findsNothing);

    // Duplikasi tugas (+7 hari)
    await t.ensureVisible(find.byKey(const Key('duplicate-task-t2')));
    await t.tap(find.byKey(const Key('duplicate-task-t2')));
    await t.pumpAndSettle();
    expect(planner.snapshot.tasks.length, 3);
  });

  testWidgets('F2: TimeScreen mendukung Mode Hari Istirahat 1 ketukan dan Salin pola hari', (t) async {
    final planner = PlannerController(
      clock: () => now,
      initial: PlannerSnapshot(
        revision: 1,
        tasks: const [],
        timeWindows: [
          TimeWindow(id: 'w-senin', weekday: 1, startMinute: 1140, endMinute: 1260),
        ],
        activities: const [],
        sessions: const [],
      ),
    );

    await t.pumpWidget(_wrap(Scaffold(body: TimeScreen(planner: planner))));
    await t.pumpAndSettle();

    // 1. Mode Hari Istirahat -> besok penuh
    await t.ensureVisible(find.byKey(const Key('rest-day-mode-btn')));
    await t.tap(find.byKey(const Key('rest-day-mode-btn')));
    await t.pumpAndSettle();
    await t.tap(find.byKey(const Key('rest-day-tomorrow-btn')));
    await t.pumpAndSettle();

    expect(
      planner.snapshot.activities.any(
        (a) => a.kind == ActivityKind.blocked && a.date == '2026-11-10',
      ),
      isTrue,
    );

    // 2. Salin pola hari Senin ke Selasa
    await t.ensureVisible(find.byKey(const Key('copy-weekly-pattern-btn')));
    await t.tap(find.byKey(const Key('copy-weekly-pattern-btn')));
    await t.pumpAndSettle();
    await t.tap(find.byKey(const Key('copy-to-day-2')));
    await t.pumpAndSettle();
    await t.tap(find.text('Salin pola'));
    await t.pumpAndSettle();

    expect(
      planner.snapshot.timeWindows.any(
        (w) => w.weekday == 2 && w.startMinute == 1140 && w.endMinute == 1260,
      ),
      isTrue,
    );
  });

  testWidgets('F1+F3+F8: SessionScreen menampilkan konteks/handoff, irama Pomodoro, dan simpan draf luring', (t) async {
    final draftStorage = MemoryOfflineProgressDraftStorage();
    final snapshot = PlannerSnapshot(
      revision: 2,
      tasks: [
        Task(
          id: 't1',
          title: 'Skripsi Bab 3',
          course: 'Tugas Akhir',
          deadlineAt: now.add(const Duration(days: 5)),
          remainingMinutes: 120,
          createdAt: now.subtract(const Duration(days: 2)),
          notes: 'Cek tabel evaluasi',
          referenceUrl: 'https://docs.google.com/document/d/skripsi',
        ),
      ],
      timeWindows: const [],
      activities: const [],
      sessions: [
        PlannerSession(
          id: 's-prev',
          taskId: 't1',
          startsAt: now.subtract(const Duration(days: 1, hours: 2)),
          endsAt: now.subtract(const Duration(days: 1, hours: 1)),
          status: SessionStatus.completed,
          remainingAfter: 120,
          closedAt: now.subtract(const Duration(days: 1, hours: 1)),
          handoffNote: 'Selesai merapikan diagram arsitektur',
        ),
        PlannerSession(
          id: 's-now',
          taskId: 't1',
          startsAt: now.subtract(const Duration(minutes: 15)),
          endsAt: now.add(const Duration(minutes: 45)),
          status: SessionStatus.planned,
        ),
      ],
    );

    final offlinePlanner = _OfflinePlanner(
      clock: () => now,
      initial: snapshot,
      offlineDraftStorage: draftStorage,
    );

    await t.pumpWidget(
      _wrap(SessionScreen(planner: offlinePlanner, sessionId: 's-now')),
    );
    await t.pumpAndSettle();

    // Konteks & titik lanjut tampil
    expect(find.byKey(const Key('session-context-card')), findsOneWidget);
    expect(
      find.textContaining('Selesai merapikan diagram arsitektur'),
      findsOneWidget,
    );
    expect(find.text('Cek tabel evaluasi'), findsOneWidget);

    // Pilih irama Pomodoro 25/5 & mulai timer meski luring
    await t.ensureVisible(find.byKey(const Key('timer-rhythm-pomodoro25_5')));
    await t.tap(find.byKey(const Key('timer-rhythm-pomodoro25_5')));
    await t.pumpAndSettle();
    expect(find.byKey(const Key('timer-rhythm-phase')), findsOneWidget);

    await t.ensureVisible(find.text('Mulai'));
    await t.tap(find.text('Mulai'));
    await t.pumpAndSettle();
    expect(offlinePlanner.isTimerActiveForSession('s-now'), isTrue);

    // Catat draf luring + handoff note
    await t.tap(find.text('Catat draf luring'));
    await t.pumpAndSettle();
    await t.enterText(find.byKey(const Key('remaining-after')), '75');
    await t.enterText(
      find.byKey(const Key('handoff-note-field')),
      'Lanjut bagian metodologi uji',
    );
    await t.tap(find.text('Simpan draf luring'));
    await t.pumpAndSettle();

    expect(offlinePlanner.pendingOfflineDrafts.length, 1);
    expect(
      offlinePlanner.offlineDraftForSession('s-now')!.handoffNote,
      'Lanjut bagian metodologi uji',
    );
    expect(find.byKey(const Key('offline-draft-banner')), findsOneWidget);
  });

  testWidgets('F3+F4+F6+F7: Pacing di ScheduleScreen, Quiet Hours di AccountScreen, dan StudyInsightsScreen', (t) async {
    final reminderService = LocalSessionReminderService(
      storage: MemoryLocalReminderStorage(),
      gateway: _SilentGateway(),
      clock: () => now,
    );
    final planner = PlannerController(
      clock: () => now,
      reminderService: reminderService,
      initial: PlannerSnapshot(
        revision: 1,
        tasks: [
          Task(
            id: 't1',
            title: 'Tugas PBP',
            course: 'PBP',
            deadlineAt: now.add(const Duration(days: 3)),
            remainingMinutes: 60,
            createdAt: now.subtract(const Duration(days: 1)),
          ),
        ],
        timeWindows: const [],
        activities: const [],
        sessions: [
          PlannerSession(
            id: 's-done',
            taskId: 't1',
            startsAt: now.subtract(const Duration(hours: 2)),
            endsAt: now.subtract(const Duration(hours: 1)),
            status: SessionStatus.completed,
            remainingAfter: 60,
            closedAt: now.subtract(const Duration(hours: 1)),
            measuredFocusMinutes: 55,
          ),
        ],
      ),
    );

    // ScheduleScreen: pilih Smart Pacing 60/10
    await t.pumpWidget(_wrap(Scaffold(body: ScheduleScreen(planner: planner))));
    await t.pumpAndSettle();
    await t.ensureVisible(find.byKey(const Key('pacing-60-10')));
    await t.tap(find.byKey(const Key('pacing-60-10')));
    await t.pumpAndSettle();
    expect(planner.pacingConfig, PacingConfig.balanced60_10);

    // AccountScreen: aktifkan pengingat, pilih 30 mnt, dan aktifkan Quiet Hours
    final auth = AuthController()..enterDemo();
    final themeMode = ValueNotifier(ThemeMode.light);
    addTearDown(themeMode.dispose);
    await t.pumpWidget(
      _wrap(AccountScreen(auth: auth, themeMode: themeMode, planner: planner)),
    );
    await t.pumpAndSettle();
    await t.ensureVisible(find.byType(Switch));
    await t.tap(find.byType(Switch));
    await t.pumpAndSettle();
    await t.ensureVisible(find.byKey(const Key('reminder-lead-30')));
    await t.tap(find.byKey(const Key('reminder-lead-30')));
    await t.pumpAndSettle();
    await t.ensureVisible(find.byKey(const Key('quiet-hours-toggle')));
    await t.tap(find.byKey(const Key('quiet-hours-toggle')));
    await t.pumpAndSettle();
    expect(planner.localReminderPrefs.leadMinutes, 30);
    expect(planner.localReminderPrefs.quietHoursEnabled, isTrue);

    // StudyInsightsScreen
    await t.pumpWidget(_wrap(StudyInsightsScreen(planner: planner)));
    await t.pumpAndSettle();
    expect(find.byKey(const Key('insights-consistency-card')), findsOneWidget);
    expect(find.byKey(const Key('insights-courses-card')), findsOneWidget);
    expect(find.text('PBP'), findsOneWidget);
    expect(find.textContaining('Tingkat penyelesaian 100%'), findsOneWidget);
  });
}
