import 'package:flutter_test/flutter_test.dart';
import 'package:timezone/data/latest.dart' as tz_data;
import 'package:waktu_tugas/planner/crunch_index.dart';
import 'package:waktu_tugas/planner/estimation_calibration.dart';
import 'package:waktu_tugas/planner/models.dart';
import 'package:waktu_tugas/planner/schedule.dart';

void main() {
  setUpAll(() {
    tz_data.initializeTimeZones();
  });

  final now = DateTime.utc(2026, 6, 1, 2, 0); // 09:00 WIB

  test(
    'Kalibrasi Bias Estimasi menghitung Reality Factor per mata kuliah dan menyarankan kapasitas',
    () {
      const calibrator = EstimationCalibrator();
      final records = [
        FocusHistoryRecord(
          sessionId: 's1',
          taskId: 't1',
          course: 'Algoritma',
          actualMinutes: 60,
          remainingBefore: 120,
          remainingAfter: 80, // berkurang 40 mnt -> rasio 60/40 = 1.5x
          recordedAtUtc: now,
        ),
        FocusHistoryRecord(
          sessionId: 's2',
          taskId: 't2',
          course: 'Bahasa Inggris',
          actualMinutes: 30,
          remainingBefore: 60,
          remainingAfter: 30, // berkurang 30 mnt -> rasio 1.0x
          recordedAtUtc: now,
        ),
      ];

      final algoCal = calibrator.calibrate(
        records: records,
        course: 'Algoritma',
      );
      expect(algoCal, isNotNull);
      expect(algoCal!.courseLabel, 'Algoritma');
      expect(algoCal.realityFactor, closeTo(1.5, 0.01));
      expect(algoCal.suggestCapacityMinutes(120), 180);
      expect(algoCal.isUnderestimating, isTrue);

      // Mata kuliah baru tanpa riwayat memakai rata-rata keseluruhan: (60+30)/(40+30) = 1.285x
      final otherCal = calibrator.calibrate(
        records: records,
        course: 'Basis Data',
      );
      expect(otherCal, isNotNull);
      expect(otherCal!.courseLabel, isNull);
      expect(otherCal.sampleCount, 2);
      expect(otherCal.realityFactor, closeTo(90 / 70, 0.01));
    },
  );

  test(
    'Indeks Risiko Beban Tenggat mendeteksi kondisi aman, kritis (>=80%), dan defisit (>100%)',
    () {
      // Kapasitas tersedia 120 menit pada 1 Juni 19:00-21:00 WIB
      final baseWindow = TimeWindow(
        id: 'w1',
        date: '2026-06-01',
        startMinute: 1140,
        endMinute: 1260,
      );

      // 1. Kritis: 105 / 120 = 87.5% -> CrunchLevel.critical
      final criticalSnap = PlannerSnapshot(
        revision: 1,
        tasks: [
          Task(
            id: 't1',
            title: 'Tugas Kritis',
            remainingMinutes: 105,
            deadlineAt: DateTime.utc(2026, 6, 2, 16, 59),
            createdAt: now,
          ),
        ],
        timeWindows: [baseWindow],
        activities: [],
        sessions: [],
      );
      final criticalReport = analyzeDeadlineCrunch(criticalSnap, now);
      expect(criticalReport.level, CrunchLevel.critical);
      expect(criticalReport.hasWarning, isTrue);
      expect(criticalReport.peak!.densityPercent, 88);

      // 2. Defisit: 150 / 120 = 125% -> CrunchLevel.deficit (kurang 30 mnt)
      final deficitSnap = PlannerSnapshot(
        revision: 1,
        tasks: [
          Task(
            id: 't1',
            title: 'Tugas A',
            remainingMinutes: 90,
            deadlineAt: DateTime.utc(2026, 6, 2, 16, 59),
            createdAt: now,
          ),
          Task(
            id: 't2',
            title: 'Tugas B',
            remainingMinutes: 60,
            deadlineAt: DateTime.utc(2026, 6, 2, 16, 59),
            createdAt: now,
          ),
        ],
        timeWindows: [baseWindow],
        activities: [],
        sessions: [],
      );
      final deficitReport = analyzeDeadlineCrunch(deficitSnap, now);
      expect(deficitReport.level, CrunchLevel.deficit);
      expect(deficitReport.peak!.deficitMinutes, 30);
    },
  );

  test(
    'Penjadwalan anti-fragmentasi: FocusMode.deep melewati slot 30 menit dan mengambil blok 60 menit, sementara FocusMode.light mengisi slot 30 menit',
    () {
      final deepTask = Task(
        id: 't-deep',
        title: 'Koding Proyek',
        remainingMinutes: 60,
        deadlineAt: DateTime.utc(2026, 6, 2, 16, 59),
        createdAt: DateTime.utc(2026, 5, 30),
        focusMode: FocusMode.deep,
      );
      final lightTask = Task(
        id: 't-light',
        title: 'Rapikan Daftar Pustaka',
        remainingMinutes: 30,
        deadlineAt: DateTime.utc(2026, 6, 3, 16, 59),
        createdAt: DateTime.utc(2026, 5, 30),
        focusMode: FocusMode.light,
      );

      final snapshot = PlannerSnapshot(
        revision: 1,
        tasks: [deepTask, lightTask],
        timeWindows: [
          // Slot sela sempit 30 menit: 10:00-10:30 WIB (03:00-03:30 UTC)
          TimeWindow(
            id: 'w-micro',
            date: '2026-06-01',
            startMinute: 600,
            endMinute: 630,
          ),
          // Slot panjang 60 menit: 19:00-20:00 WIB (12:00-13:00 UTC)
          TimeWindow(
            id: 'w-long',
            date: '2026-06-01',
            startMinute: 1140,
            endMinute: 1200,
          ),
        ],
        activities: [],
        sessions: [],
      );

      final preview = buildPreview(snapshot, now);
      expect(preview.unallocated, isEmpty);

      final deepSession = preview.sessions.singleWhere(
        (s) => s.taskId == 't-deep',
      );
      final lightSession = preview.sessions.singleWhere(
        (s) => s.taskId == 't-light',
      );

      // Tugas deep ditempatkan pada slot panjang 19:00-20:00 WIB (12:00-13:00 UTC)
      expect(deepSession.startsAt, DateTime.utc(2026, 6, 1, 12, 0));
      expect(deepSession.endsAt, DateTime.utc(2026, 6, 1, 13, 0));

      // Tugas light mengisi slot sela 10:00-10:30 WIB (03:00-03:30 UTC)
      expect(lightSession.startsAt, DateTime.utc(2026, 6, 1, 3, 0));
      expect(lightSession.endsAt, DateTime.utc(2026, 6, 1, 3, 30));
    },
  );
}
