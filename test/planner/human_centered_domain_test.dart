import 'dart:convert';
import 'package:flutter_test/flutter_test.dart';
import 'package:timezone/data/latest.dart' as tz_data;
import 'package:timezone/timezone.dart' as tz;
import 'package:waktu_tugas/data/local_reminder_service.dart';
import 'package:waktu_tugas/data/offline_progress_draft_storage.dart';
import 'package:waktu_tugas/data/session_timer_service.dart';
import 'package:waktu_tugas/planner/estimation_calibration.dart';
import 'package:waktu_tugas/planner/ics_export.dart';
import 'package:waktu_tugas/planner/models.dart';
import 'package:waktu_tugas/planner/schedule.dart';
import 'package:waktu_tugas/planner/study_insights.dart';
import 'package:waktu_tugas/state/planner_controller.dart';

class _ScheduledItem {
  final int id;
  final DateTime fireAtUtc;
  final String title;
  final String body;
  const _ScheduledItem(this.id, this.fireAtUtc, this.title, this.body);
}

class _FakeGateway implements LocalNotificationGateway {
  final Map<int, _ScheduledItem> items = {};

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
  }) async {
    items[id] = _ScheduledItem(id, fireAtUtc, title, body);
  }

  @override
  Future<void> cancel(int id) async => items.remove(id);

  @override
  Future<void> cancelAll() async => items.clear();
}

DateTime wib(int y, int mo, int d, int h, [int mi = 0]) =>
    tz.TZDateTime(jakarta, y, mo, d, h, mi).toUtc();

void main() {
  setUpAll(tz_data.initializeTimeZones);

  group('F1: Model konteks tugas & handoff sesi', () {
    test('Task round-trip JSON menyimpan notes, referenceUrl, dan focusMode', () {
      final t = Task(
        id: 't1',
        title: 'Makalah Sistem Operasi',
        course: 'Sistem Operasi',
        deadlineAt: wib(2026, 11, 20, 23, 59),
        remainingMinutes: 120,
        createdAt: wib(2026, 11, 10, 8, 0),
        focusMode: FocusMode.deep,
        notes: 'Format IEEE 2 kolom, minimal 6 halaman.',
        referenceUrl: 'https://docs.google.com/document/d/abc123',
      );
      final parsed = Task.fromJson(t.toJson());
      expect(parsed.notes, t.notes);
      expect(parsed.referenceUrl, t.referenceUrl);
      expect(parsed.focusMode, FocusMode.deep);
    });

    test('Task menolak URL yang tidak diawali http/https', () {
      expect(
        () => Task(
          id: 't2',
          title: 'Tugas',
          deadlineAt: wib(2026, 11, 20, 12),
          remainingMinutes: 30,
          createdAt: wib(2026, 11, 10, 8),
          referenceUrl: 'javascript:alert(1)',
        ),
        throwsFormatException,
      );
    });

    test('PlannerSession round-trip JSON menyimpan handoffNote & measuredFocusMinutes', () {
      final s = PlannerSession(
        id: 's1',
        taskId: 't1',
        startsAt: wib(2026, 11, 10, 19),
        endsAt: wib(2026, 11, 10, 20),
        status: SessionStatus.completed,
        remainingAfter: 60,
        closedAt: wib(2026, 11, 10, 20, 5),
        handoffNote: 'Selesai Bab 2, besok lanjut uji benchmark.',
        measuredFocusMinutes: 55,
      );
      final parsed = PlannerSession.fromJson(s.toJson());
      expect(parsed.handoffNote, s.handoffNote);
      expect(parsed.measuredFocusMinutes, 55);
    });
  });

  group('F3: Smart Pacing & Timer Irama', () {
    test('buildPreview dengan PacingConfig.balanced60_10 memecah blok & menyisipkan jeda 10 mnt', () {
      final now = wib(2026, 11, 9, 18, 0);
      final snapshot = PlannerSnapshot(
        revision: 1,
        tasks: [
          Task(
            id: 't1',
            title: 'Skripsi Bab 3',
            deadlineAt: wib(2026, 11, 12, 23, 0),
            remainingMinutes: 150,
            createdAt: now,
          ),
        ],
        timeWindows: [
          TimeWindow(
            id: 'w1',
            date: '2026-11-09',
            startMinute: 19 * 60, // 19:00
            endMinute: 22 * 60, // 22:00 (180 mnt)
          ),
        ],
        activities: const [],
        sessions: const [],
      );

      final withoutPacing = buildPreview(snapshot, now);
      expect(withoutPacing.sessions.length, 1);
      expect(
        withoutPacing.sessions.single.endsAt
            .difference(withoutPacing.sessions.single.startsAt)
            .inMinutes,
        150,
      );

      final withPacing = buildPreview(
        snapshot,
        now,
        pacing: PacingConfig.balanced60_10,
      );
      // 19:00-20:00 (60m), rehat 10m, 20:10-21:10 (60m), rehat 10m, 21:20-21:50 (30m)
      expect(withPacing.sessions.length, 3);
      expect(withPacing.sessions[0].startsAt, wib(2026, 11, 9, 19, 0));
      expect(withPacing.sessions[0].endsAt, wib(2026, 11, 9, 20, 0));
      expect(withPacing.sessions[1].startsAt, wib(2026, 11, 9, 20, 10));
      expect(withPacing.sessions[1].endsAt, wib(2026, 11, 9, 21, 10));
      expect(withPacing.sessions[2].startsAt, wib(2026, 11, 9, 21, 20));
      expect(withPacing.sessions[2].endsAt, wib(2026, 11, 9, 21, 50));
      expect(withPacing.unallocated, isEmpty);
    });

    test('computeRhythmPhase menghitung fase fokus & istirahat Pomodoro 25/5 dengan tepat', () {
      final p1 = computeRhythmPhase(
        const Duration(minutes: 10),
        TimerRhythm.pomodoro25_5,
      );
      expect(p1.isBreak, isFalse);
      expect(p1.cycleNumber, 1);
      expect(p1.remainingInPhase, const Duration(minutes: 15));

      final p2 = computeRhythmPhase(
        const Duration(minutes: 27),
        TimerRhythm.pomodoro25_5,
      );
      expect(p2.isBreak, isTrue);
      expect(p2.cycleNumber, 1);
      expect(p2.remainingInPhase, const Duration(minutes: 3));

      final p3 = computeRhythmPhase(
        const Duration(minutes: 31),
        TimerRhythm.pomodoro25_5,
      );
      expect(p3.isBreak, isFalse);
      expect(p3.cycleNumber, 2);
      expect(p3.remainingInPhase, const Duration(minutes: 24));
    });
  });

  group('F4: Ekspor jadwal .ics RFC 5545', () {
    test('hanya mengekspor sesi planned mendatang dengan format iCalendar valid & folding <= 75 oktet', () {
      final now = wib(2026, 11, 10, 12, 0);
      final snap = PlannerSnapshot(
        revision: 2,
        tasks: [
          Task(
            id: 't1',
            title: 'Implementasi Mesin Jadwal, Uji Integrasi, dan Dokumentasi Panjang Sekali',
            course: 'Pemrograman Berbasis Platform',
            deadlineAt: wib(2026, 11, 15, 23, 0),
            remainingMinutes: 90,
            createdAt: wib(2026, 11, 9, 8, 0),
            notes: 'Cek kembali semua acceptance criteria, termasuk AC01 sampai AC18.',
            referenceUrl: 'https://example.edu/pbp/tugas-akhir',
          ),
        ],
        timeWindows: const [],
        activities: const [],
        sessions: [
          PlannerSession(
            id: 's-past',
            taskId: 't1',
            startsAt: wib(2026, 11, 9, 19, 0),
            endsAt: wib(2026, 11, 9, 20, 0),
            status: SessionStatus.completed,
            remainingAfter: 90,
            closedAt: wib(2026, 11, 9, 20, 0),
          ),
          PlannerSession(
            id: 's-future',
            taskId: 't1',
            startsAt: wib(2026, 11, 10, 19, 0),
            endsAt: wib(2026, 11, 10, 20, 30),
            status: SessionStatus.planned,
          ),
        ],
      );

      final result = exportSessionsToIcs(snap, nowUtc: now);
      expect(result.exportedCount, 1);
      expect(result.content, contains('BEGIN:VCALENDAR'));
      expect(result.content, contains('END:VCALENDAR'));
      expect(result.content, contains('UID:waktutugas-session-s-future@waktutugas.app'));
      expect(result.content, isNot(contains('s-past')));
      // 19:00 WIB = 12:00 UTC
      expect(result.content, contains('DTSTART:20261110T120000Z'));
      expect(result.content, contains('DTEND:20261110T133000Z'));

      for (final line in result.content.split('\r\n')) {
        expect(utf8.encode(line).length, lessThanOrEqualTo(75));
      }
    });
  });

  group('F6: Pengaturan lead-time & Quiet Hours pengingat lokal', () {
    test('menghormati lead-time kustom 30 mnt dan melewati notifikasi di dalam jam tenang lintas tengah malam', () async {
      final now = wib(2026, 11, 10, 10, 0);
      final gateway = _FakeGateway();
      final service = LocalSessionReminderService(
        storage: MemoryLocalReminderStorage(),
        gateway: gateway,
        clock: () => now,
      );
      final snap = PlannerSnapshot(
        revision: 1,
        tasks: [
          Task(
            id: 't1',
            title: 'Tugas Jaringan',
            deadlineAt: wib(2026, 11, 12, 23, 0),
            remainingMinutes: 120,
            createdAt: now,
          ),
        ],
        timeWindows: const [],
        activities: const [],
        sessions: [
          // Mulai 19:00 WIB -> pengingat 30 mnt = 18:30 WIB (DI LUAR jam tenang 22:00-06:00)
          PlannerSession(
            id: 's-day',
            taskId: 't1',
            startsAt: wib(2026, 11, 10, 19, 0),
            endsAt: wib(2026, 11, 10, 20, 0),
            status: SessionStatus.planned,
          ),
          // Mulai 22:45 WIB -> pengingat 30 mnt = 22:15 WIB (DI DALAM jam tenang 22:00-06:00)
          PlannerSession(
            id: 's-night',
            taskId: 't1',
            startsAt: wib(2026, 11, 10, 22, 45),
            endsAt: wib(2026, 11, 10, 23, 45),
            status: SessionStatus.planned,
          ),
        ],
      );

      await service.setEnabled(true, userKey: 'u1', snapshot: snap);
      await service.updatePrefs(
        const LocalReminderPrefs(
          enabled: true,
          leadMinutes: 30,
          quietHoursEnabled: true,
          quietStartMinute: 22 * 60,
          quietEndMinute: 6 * 60,
        ),
        userKey: 'u1',
        snapshot: snap,
      );

      expect(gateway.items.length, 1);
      final scheduled = gateway.items.values.single;
      expect(scheduled.fireAtUtc, wib(2026, 11, 10, 18, 30));
      expect(scheduled.title, 'Sesi belajar 30 menit lagi');
    });
  });

  group('F7: Study Insights', () {
    test('menghitung completion rate, hari aktif 14 hari, dan distribusi mata kuliah', () {
      final now = wib(2026, 11, 12, 12, 0);
      final snap = PlannerSnapshot(
        revision: 3,
        tasks: [
          Task(
            id: 't1',
            title: 'T1',
            course: 'Basis Data',
            deadlineAt: wib(2026, 11, 15, 23),
            remainingMinutes: 0,
            createdAt: wib(2026, 11, 1, 8),
          ),
          Task(
            id: 't2',
            title: 'T2',
            course: 'Algoritma',
            deadlineAt: wib(2026, 11, 16, 23),
            remainingMinutes: 60,
            createdAt: wib(2026, 11, 1, 8),
          ),
        ],
        timeWindows: const [],
        activities: const [],
        sessions: [
          PlannerSession(
            id: 's1',
            taskId: 't1',
            startsAt: wib(2026, 11, 10, 19),
            endsAt: wib(2026, 11, 10, 21),
            status: SessionStatus.completed,
            remainingAfter: 0,
            closedAt: wib(2026, 11, 10, 21),
            measuredFocusMinutes: 110,
          ),
          PlannerSession(
            id: 's2',
            taskId: 't2',
            startsAt: wib(2026, 11, 11, 19),
            endsAt: wib(2026, 11, 11, 20),
            status: SessionStatus.completed,
            remainingAfter: 60,
            closedAt: wib(2026, 11, 11, 20),
          ),
          PlannerSession(
            id: 's3',
            taskId: 't2',
            startsAt: wib(2026, 11, 11, 20),
            endsAt: wib(2026, 11, 11, 21),
            status: SessionStatus.missed,
            closedAt: wib(2026, 11, 11, 21),
          ),
        ],
      );

      final report = computeStudyInsights(
        snap,
        [
          FocusHistoryRecord(
            sessionId: 's1',
            taskId: 't1',
            course: 'Basis Data',
            actualMinutes: 110,
            remainingBefore: 100,
            remainingAfter: 0,
            recordedAtUtc: wib(2026, 11, 10, 21),
          ),
        ],
        now,
      );

      expect(report.totalCompletedSessions, 2);
      expect(report.totalMissedSessions, 1);
      expect(report.completionRatePercent, 67);
      expect(report.activeDaysLast14, 2);
      expect(report.totalCompletedMinutes, 170);
      expect(report.courseStats.first.courseLabel, 'Basis Data');
      expect(report.courseStats.first.focusMinutes, 110);
      expect(report.courseStats.last.courseLabel, 'Algoritma');
      expect(report.courseStats.last.focusMinutes, 60);
    });
  });

  group('F2, F5, F8: Controller duplicateTask, restDay, copyWeeklyWindows, dan draf luring', () {
    test('duplicateTask menyalin tugas +7 hari beserta subtugasnya', () async {
      final now = wib(2026, 11, 10, 9);
      final p = PlannerController(
        clock: () => now,
        initial: PlannerSnapshot(
          revision: 0,
          tasks: [
            Task(
              id: 't1',
              title: 'Laporan Praktikum',
              course: 'PBP',
              deadlineAt: wib(2026, 11, 12, 23),
              remainingMinutes: 90,
              createdAt: now,
              focusMode: FocusMode.deep,
              notes: 'Upload ke LMS',
              referenceUrl: 'https://lms.kampus.ac.id/pbp',
              subtasks: [
                Subtask(id: 'st1', taskId: 't1', title: 'Ambil screenshot', isCompleted: true),
              ],
            ),
          ],
          timeWindows: const [],
          activities: const [],
          sessions: const [],
        ),
      );
      addTearDown(p.dispose);

      expect(await p.duplicateTask(p.snapshot.tasks.single), isTrue);
      expect(p.snapshot.tasks.length, 2);
      final dup = p.snapshot.tasks.last;
      expect(dup.title, 'Laporan Praktikum');
      expect(dup.deadlineAt, wib(2026, 11, 19, 23));
      expect(dup.focusMode, FocusMode.deep);
      expect(dup.notes, 'Upload ke LMS');
      expect(dup.subtasks.length, 1);
      expect(dup.subtasks.single.isCompleted, isFalse);
    });

    test('activateRestDay & copyWeeklyWindows memperbarui snapshot dengan aman', () async {
      final now = wib(2026, 11, 9, 10); // Senin
      final p = PlannerController(
        clock: () => now,
        initial: PlannerSnapshot(
          revision: 0,
          tasks: const [],
          timeWindows: [
            TimeWindow(id: 'w1', weekday: 1, startMinute: 19 * 60, endMinute: 21 * 60),
          ],
          activities: const [],
          sessions: const [],
        ),
      );
      addTearDown(p.dispose);

      final copied = await p.copyWeeklyWindows(
        fromWeekday: 1,
        toWeekdays: [2, 3],
      );
      expect(copied, 2);
      expect(p.snapshot.timeWindows.length, 3);

      // Salin ulang tidak membuat duplikat
      final copiedAgain = await p.copyWeeklyWindows(
        fromWeekday: 1,
        toWeekdays: [2, 3],
      );
      expect(copiedAgain, 0);

      expect(
        await p.activateRestDay(dateIso: '2026-11-10', startMinute: 0),
        isTrue,
      );
      expect(p.snapshot.activities.single.kind, ActivityKind.blocked);
      expect(p.snapshot.activities.single.date, '2026-11-10');
    });

    test('draf progres luring tersimpan, terkirim saat daring, dan dibersihkan saat logout', () async {
      final now = wib(2026, 11, 10, 19, 30);
      final draftStorage = MemoryOfflineProgressDraftStorage();
      final p = PlannerController(
        clock: () => now,
        offlineDraftStorage: draftStorage,
        initial: PlannerSnapshot(
          revision: 0,
          tasks: [
            Task(
              id: 't1',
              title: 'Tugas AI',
              deadlineAt: wib(2026, 11, 15, 23),
              remainingMinutes: 120,
              createdAt: wib(2026, 11, 9, 8),
            ),
          ],
          timeWindows: const [],
          activities: const [],
          sessions: [
            PlannerSession(
              id: 's1',
              taskId: 't1',
              startsAt: wib(2026, 11, 10, 19, 0),
              endsAt: wib(2026, 11, 10, 20, 0),
              status: SessionStatus.planned,
            ),
          ],
        ),
      );
      addTearDown(p.dispose);

      final saved = await p.saveOfflineProgressDraft(
        OfflineProgressDraft(
          sessionId: 's1',
          status: SessionStatus.completed,
          remainingAfter: 45,
          handoffNote: 'Lanjut evaluasi model',
          measuredFocusMinutes: 50,
          savedAtUtc: now,
        ),
      );
      expect(saved, isTrue);
      expect(p.pendingOfflineDrafts.length, 1);

      expect(await p.submitOfflineProgressDraft('s1'), isTrue);
      expect(p.pendingOfflineDrafts, isEmpty);
      expect(p.taskById('t1')!.remainingMinutes, 45);
      expect(p.latestHandoffNoteForTask('t1'), 'Lanjut evaluasi model');

      // Pastikan clear() menghapus draf milik akun sebelumnya (AC17)
      await draftStorage.writeAll('demo', [
        OfflineProgressDraft(
          sessionId: 's-temp',
          status: SessionStatus.missed,
          savedAtUtc: now,
        ),
      ]);
      p.clear();
      await Future<void>.delayed(Duration.zero);
      expect(await draftStorage.readAll('demo'), isEmpty);
    });
  });
}
