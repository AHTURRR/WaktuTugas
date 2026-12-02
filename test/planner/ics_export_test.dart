import 'dart:convert';
import 'package:flutter_test/flutter_test.dart';
import 'package:timezone/data/latest.dart' as tz_data;
import 'package:waktu_tugas/planner/ics_export.dart';
import 'package:waktu_tugas/planner/models.dart';

void main() {
  setUpAll(tz_data.initializeTimeZones);

  test('exportSessionsToIcs hanya mengekspor sesi planned mendatang dalam format RFC 5545', () {
    final now = DateTime.utc(2026, 11, 10, 5, 0); // 12:00 WIB
    final snapshot = PlannerSnapshot(
      revision: 3,
      tasks: [
        Task(
          id: 't1',
          title: 'Makalah Jaringan Komputer, Bagian 1; Revisi',
          course: 'Jaringan Komputer',
          deadlineAt: DateTime.utc(2026, 11, 15, 16, 0),
          remainingMinutes: 120,
          createdAt: DateTime.utc(2026, 11, 1, 0, 0),
          focusMode: FocusMode.deep,
          notes: 'Gunakan format IEEE\nKumpulkan ke LMS',
          referenceUrl: 'https://lms.kampus.ac.id/tugas/jarkom-1',
          subtasks: [
            Subtask(id: 'st1', taskId: 't1', title: 'Cari 5 jurnal', isCompleted: true),
            Subtask(id: 'st2', taskId: 't1', title: 'Tulis analisis topologi', isCompleted: false),
          ],
        ),
      ],
      timeWindows: const [],
      activities: const [],
      sessions: [
        // Sesi sudah lewat -> tidak diekspor
        PlannerSession(
          id: 's-past',
          taskId: 't1',
          startsAt: DateTime.utc(2026, 11, 10, 2, 0),
          endsAt: DateTime.utc(2026, 11, 10, 3, 0),
          status: SessionStatus.planned,
        ),
        // Sesi selesai -> tidak diekspor
        PlannerSession(
          id: 's-done',
          taskId: 't1',
          startsAt: DateTime.utc(2026, 11, 10, 10, 0),
          endsAt: DateTime.utc(2026, 11, 10, 11, 0),
          status: SessionStatus.completed,
          remainingAfter: 60,
          closedAt: DateTime.utc(2026, 11, 10, 11, 0),
        ),
        // Sesi planned mendatang -> diekspor
        PlannerSession(
          id: 's-future',
          taskId: 't1',
          startsAt: DateTime.utc(2026, 11, 11, 12, 0), // 19:00 WIB
          endsAt: DateTime.utc(2026, 11, 11, 13, 30), // 20:30 WIB
          status: SessionStatus.planned,
        ),
      ],
    );

    final result = exportSessionsToIcs(snapshot, nowUtc: now);
    expect(result.exportedCount, 1);
    expect(result.content, contains('BEGIN:VCALENDAR'));
    expect(result.content, contains('END:VCALENDAR'));
    expect(result.content, contains('UID:waktutugas-session-s-future@waktutugas.app'));
    expect(result.content, isNot(contains('s-past')));
    expect(result.content, isNot(contains('s-done')));
    expect(result.content, contains('DTSTART:20261111T120000Z'));
    expect(result.content, contains('DTEND:20261111T133000Z'));

    // Unfold RFC 5545 lines untuk memeriksa isi teks yang di-escape
    final unfolded = result.content.replaceAll('\r\n ', '');
    expect(
      unfolded,
      contains(r'SUMMARY:[Jaringan Komputer] Makalah Jaringan Komputer\, Bagian 1\; Revisi'),
    );
    expect(unfolded, contains('Tulis analisis topologi'));
    expect(unfolded, contains('https://lms.kampus.ac.id/tugas/jarkom-1'));

    // Pastikan setiap baris fisik <= 75 oktet UTF-8
    for (final line in result.content.split('\r\n')) {
      expect(utf8.encode(line).length, lessThanOrEqualTo(75));
    }
  });
}
