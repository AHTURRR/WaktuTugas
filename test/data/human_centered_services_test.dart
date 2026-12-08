// ignore_for_file: depend_on_referenced_packages

import 'dart:convert';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:timezone/data/latest.dart' as tz_data;
import 'package:waktu_tugas/data/local_reminder_service.dart';
import 'package:waktu_tugas/data/offline_progress_draft_storage.dart';
import 'package:waktu_tugas/data/planner_api.dart';
import 'package:waktu_tugas/data/session_timer_service.dart';
import 'package:waktu_tugas/planner/models.dart';
import 'package:waktu_tugas/state/planner_controller.dart';

class _CaptureGateway implements LocalNotificationGateway {
  final Map<int, ({DateTime fireAtUtc, String title})> scheduled = {};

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
    scheduled[id] = (fireAtUtc: fireAtUtc, title: title);
  }

  @override
  Future<void> cancel(int id) async => scheduled.remove(id);

  @override
  Future<void> cancelAll() async => scheduled.clear();
}

class _CapturingHttpClient extends http.BaseClient {
  final List<MapEntry<String, Map<String, dynamic>>> calls = [];

  @override
  Future<http.StreamedResponse> send(http.BaseRequest request) async {
    final segments = request.url.pathSegments;
    final rpcIndex = segments.indexOf('rpc');
    final rpcName = rpcIndex >= 0 && rpcIndex + 1 < segments.length
        ? segments[rpcIndex + 1]
        : '';
    final body = request is http.Request && request.body.isNotEmpty
        ? jsonDecode(request.body) as Map<String, dynamic>
        : <String, dynamic>{};
    calls.add(MapEntry(rpcName, body));
    final resp = http.Response(
      jsonEncode(1),
      200,
      headers: {'content-type': 'application/json'},
    );
    return http.StreamedResponse(
      Stream.value(resp.bodyBytes),
      resp.statusCode,
      headers: resp.headers,
      request: request,
    );
  }
}

void main() {
  setUpAll(tz_data.initializeTimeZones);

  test('LocalSessionReminderService mendukung kustom lead-time & Quiet Hours lintas tengah malam', () async {
    final now = DateTime.utc(2026, 6, 1, 2, 0); // 09:00 WIB
    final gateway = _CaptureGateway();
    final service = LocalSessionReminderService(
      storage: MemoryLocalReminderStorage(),
      gateway: gateway,
      clock: () => now,
    );
    final snapshot = PlannerSnapshot(
      revision: 1,
      tasks: [
        Task(
          id: 't1',
          title: 'Tugas Malam & Sore',
          deadlineAt: DateTime.utc(2026, 6, 5, 16, 0),
          remainingMinutes: 120,
          createdAt: DateTime.utc(2026, 5, 30, 0, 0),
        ),
      ],
      timeWindows: const [],
      activities: const [],
      sessions: [
        // 19:00 WIB -> fire 18:30 WIB (di luar quiet hours 22:00–06:00)
        PlannerSession(
          id: 's-evening',
          taskId: 't1',
          startsAt: DateTime.utc(2026, 6, 1, 12, 0),
          endsAt: DateTime.utc(2026, 6, 1, 13, 0),
          status: SessionStatus.planned,
        ),
        // 22:45 WIB -> fire 22:15 WIB (di dalam quiet hours 22:00–06:00 -> dilewati!)
        PlannerSession(
          id: 's-late',
          taskId: 't1',
          startsAt: DateTime.utc(2026, 6, 1, 15, 45),
          endsAt: DateTime.utc(2026, 6, 1, 16, 45),
          status: SessionStatus.planned,
        ),
      ],
    );

    await service.setEnabled(true, userKey: 'u1', snapshot: snapshot);
    await service.updatePrefs(
      const LocalReminderPrefs(
        enabled: true,
        leadMinutes: 30,
        quietHoursEnabled: true,
        quietStartMinute: 22 * 60,
        quietEndMinute: 6 * 60,
      ),
      userKey: 'u1',
      snapshot: snapshot,
    );

    final eveningId = LocalSessionReminderService.notificationIdForSession('s-evening');
    final lateId = LocalSessionReminderService.notificationIdForSession('s-late');
    expect(gateway.scheduled.containsKey(eveningId), isTrue);
    expect(gateway.scheduled[eveningId]!.fireAtUtc, DateTime.utc(2026, 6, 1, 11, 30));
    expect(gateway.scheduled[eveningId]!.title, 'Sesi belajar 30 menit lagi');
    expect(gateway.scheduled.containsKey(lateId), isFalse);
  });

  test('computeRhythmPhase menghitung fase fokus & istirahat Pomodoro 25/5 dan 50/10', () {
    final p1 = computeRhythmPhase(const Duration(minutes: 10), TimerRhythm.pomodoro25_5);
    expect(p1.isBreak, isFalse);
    expect(p1.cycleNumber, 1);
    expect(p1.remainingInPhase, const Duration(minutes: 15));

    final p2 = computeRhythmPhase(const Duration(minutes: 27), TimerRhythm.pomodoro25_5);
    expect(p2.isBreak, isTrue);
    expect(p2.cycleNumber, 1);
    expect(p2.remainingInPhase, const Duration(minutes: 3));

    final p3 = computeRhythmPhase(const Duration(minutes: 31), TimerRhythm.pomodoro25_5);
    expect(p3.isBreak, isFalse);
    expect(p3.cycleNumber, 2);

    final d1 = computeRhythmPhase(const Duration(minutes: 55), TimerRhythm.deep50_10);
    expect(d1.isBreak, isTrue);
    expect(d1.remainingInPhase, const Duration(minutes: 5));
  });

  test('OfflineProgressDraftStorage terisolasi per akun dan dibersihkan saat clear()', () async {
    final draftStorage = MemoryOfflineProgressDraftStorage();
    final now = DateTime.utc(2026, 11, 9, 12, 30);
    final planner = PlannerController(
      clock: () => now,
      userId: 'user-a',
      offlineDraftStorage: draftStorage,
      initial: PlannerSnapshot(
        revision: 1,
        tasks: [
          Task(
            id: 't1',
            title: 'Tugas Jaringan',
            deadlineAt: DateTime.utc(2026, 11, 12, 16, 0),
            remainingMinutes: 90,
            createdAt: DateTime.utc(2026, 11, 8, 0, 0),
          ),
        ],
        timeWindows: const [],
        activities: const [],
        sessions: [
          PlannerSession(
            id: 's1',
            taskId: 't1',
            startsAt: DateTime.utc(2026, 11, 9, 12, 0),
            endsAt: DateTime.utc(2026, 11, 9, 13, 0),
            status: SessionStatus.planned,
          ),
        ],
      ),
    );
    addTearDown(planner.dispose);

    final saved = await planner.saveOfflineProgressDraft(
      OfflineProgressDraft(
        sessionId: 's1',
        status: SessionStatus.completed,
        remainingAfter: 30,
        handoffNote: 'Lanjut konfigurasi VLAN',
        measuredFocusMinutes: 45,
        savedAtUtc: now,
      ),
    );
    expect(saved, isTrue);
    expect(planner.pendingOfflineDrafts.length, 1);
    expect((await draftStorage.readAll('user-a')).length, 1);
    expect(await draftStorage.readAll('user-b'), isEmpty);

    // Submit saat daring memperbarui tugas + handoff note + hapus draf
    final submitted = await planner.submitOfflineProgressDraft('s1');
    expect(submitted, isTrue);
    expect(planner.taskById('t1')!.remainingMinutes, 30);
    expect(planner.latestHandoffNoteForTask('t1'), 'Lanjut konfigurasi VLAN');
    expect(planner.pendingOfflineDrafts, isEmpty);

    // Keluar akun membersihkan draf dari storage
    await draftStorage.writeAll('user-a', [
      OfflineProgressDraft(
        sessionId: 's-other',
        status: SessionStatus.missed,
        savedAtUtc: now,
      ),
    ]);
    planner.clear();
    await Future<void>.delayed(Duration.zero);
    expect(await draftStorage.readAll('user-a'), isEmpty);
  });

  test('PlannerApi mengirim parameter cloud v2.0 untuk saveTask dan recordProgress', () async {
    final httpClient = _CapturingHttpClient();
    final client = SupabaseClient(
      'https://example.supabase.co',
      'test-key',
      authOptions: const AuthClientOptions(autoRefreshToken: false),
      httpClient: httpClient,
    );
    addTearDown(client.dispose);
    final api = PlannerApi(client);

    await api.saveTask(
      taskId: null,
      title: 'Tugas Cloud v2',
      course: 'PBP',
      deadlineAt: DateTime.utc(2026, 11, 15, 16, 0),
      remainingMinutes: 90,
      expectedRevision: 0,
      focusMode: FocusMode.deep,
      notes: 'Cek rubrik penilaian',
      referenceUrl: 'https://example.com/rubrik',
    );
    expect(httpClient.calls.last.key, 'save_task');
    expect(httpClient.calls.last.value['p_focus_mode'], 'deep');
    expect(httpClient.calls.last.value['p_notes'], 'Cek rubrik penilaian');
    expect(
      httpClient.calls.last.value['p_reference_url'],
      'https://example.com/rubrik',
    );

    await api.recordProgress(
      sessionId: 's1',
      status: SessionStatus.completed,
      remainingAfter: 30,
      expectedRevision: 1,
      handoffNote: 'Tinggal kesimpulan',
      measuredFocusMinutes: 55,
    );
    expect(httpClient.calls.last.key, 'record_progress');
    expect(httpClient.calls.last.value['p_handoff_note'], 'Tinggal kesimpulan');
    expect(httpClient.calls.last.value['p_measured_focus_minutes'], 55);
  });
}
