import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'models.dart';

/// Catatan kalibrasi satu sesi selesai: perbandingan durasi aktual vs pengurangan estimasi.
class FocusHistoryRecord {
  final String sessionId;
  final String taskId;
  final String? course;
  final int actualMinutes;
  final int remainingBefore;
  final int remainingAfter;
  final DateTime recordedAtUtc;

  const FocusHistoryRecord({
    required this.sessionId,
    required this.taskId,
    this.course,
    required this.actualMinutes,
    required this.remainingBefore,
    required this.remainingAfter,
    required this.recordedAtUtc,
  });

  int get reducedMinutes =>
      remainingBefore > remainingAfter ? remainingBefore - remainingAfter : 0;

  Map<String, dynamic> toJson() => {
    'session_id': sessionId,
    'task_id': taskId,
    'course': course,
    'actual_minutes': actualMinutes,
    'remaining_before': remainingBefore,
    'remaining_after': remainingAfter,
    'recorded_at_utc': recordedAtUtc.toUtc().toIso8601String(),
  };

  factory FocusHistoryRecord.fromJson(Map<String, dynamic> json) {
    return FocusHistoryRecord(
      sessionId: json['session_id'] as String,
      taskId: json['task_id'] as String,
      course: json['course'] as String?,
      actualMinutes: json['actual_minutes'] as int,
      remainingBefore: json['remaining_before'] as int,
      remainingAfter: json['remaining_after'] as int,
      recordedAtUtc: DateTime.parse(json['recorded_at_utc'] as String).toUtc(),
    );
  }
}

/// Penyimpanan riwayat kalibrasi estimasi per akun.
abstract class FocusHistoryStorage {
  Future<List<FocusHistoryRecord>> read(String userKey);
  Future<void> write(String userKey, List<FocusHistoryRecord> records);
}

class SecureFocusHistoryStorage implements FocusHistoryStorage {
  final FlutterSecureStorage storage;
  const SecureFocusHistoryStorage(this.storage);

  String _key(String userKey) => 'waktutugas.focus_history.$userKey';

  @override
  Future<List<FocusHistoryRecord>> read(String userKey) async {
    try {
      final raw = await storage.read(key: _key(userKey));
      if (raw == null || raw.isEmpty) return const [];
      final decoded = jsonDecode(raw) as List<dynamic>;
      return decoded
          .whereType<Map<String, dynamic>>()
          .map(FocusHistoryRecord.fromJson)
          .toList();
    } on Exception {
      return const [];
    }
  }

  @override
  Future<void> write(String userKey, List<FocusHistoryRecord> records) async {
    try {
      await storage.write(
        key: _key(userKey),
        value: jsonEncode(records.map((r) => r.toJson()).toList()),
      );
    } on Exception {
      debugPrint('Riwayat kalibrasi estimasi tidak dapat disimpan.');
    }
  }
}

class MemoryFocusHistoryStorage implements FocusHistoryStorage {
  final Map<String, List<FocusHistoryRecord>> _store = {};

  @override
  Future<List<FocusHistoryRecord>> read(String userKey) async =>
      List.unmodifiable(_store[userKey] ?? const []);

  @override
  Future<void> write(String userKey, List<FocusHistoryRecord> records) async {
    _store[userKey] = List.of(records);
  }
}

/// Hasil kalibrasi rasio estimasi pribadi (Reality Factor).
class EstimationCalibration {
  final String? courseLabel;
  final int sampleCount;
  final double realityFactor;
  final int totalActualMinutes;
  final int totalReducedMinutes;

  const EstimationCalibration({
    required this.courseLabel,
    required this.sampleCount,
    required this.realityFactor,
    required this.totalActualMinutes,
    required this.totalReducedMinutes,
  });

  /// Mengembalikan saran kapasitas menit (dibulatkan ke kelipatan 5 menit terdekat).
  int suggestCapacityMinutes(int userEstimate) {
    if (userEstimate <= 0) return 0;
    final raw = (userEstimate * realityFactor).round();
    final rounded = ((raw + 2) ~/ 5) * 5;
    return rounded < 5 ? 5 : rounded;
  }

  bool get isUnderestimating => realityFactor > 1.10;
  bool get isOverestimating => realityFactor < 0.90;
}

/// Menghitung Personal Estimation Bias / Reality Factor dari riwayat sesi.
class EstimationCalibrator {
  const EstimationCalibrator();

  EstimationCalibration? calibrate({
    required List<FocusHistoryRecord> records,
    PlannerSnapshot? snapshot,
    String? course,
  }) {
    final normalizedCourse = course?.trim().toLowerCase();
    final allSamples = <({String? course, int actual, int reduced})>[];

    for (final r in records) {
      if (r.actualMinutes > 0 && r.reducedMinutes > 0) {
        allSamples.add((
          course: r.course?.trim(),
          actual: r.actualMinutes,
          reduced: r.reducedMinutes,
        ));
      }
    }

    // Fallback: bila belum ada FocusHistoryRecord, hitung dari pasangan sesi selesai berurutan pada snapshot.
    if (allSamples.isEmpty && snapshot != null) {
      final taskById = {for (final t in snapshot.tasks) t.id: t};
      final byTask = <String, List<PlannerSession>>{};
      for (final s in snapshot.sessions) {
        if (s.status == SessionStatus.completed && s.remainingAfter != null) {
          byTask.putIfAbsent(s.taskId, () => []).add(s);
        }
      }
      for (final entry in byTask.entries) {
        final list = entry.value..sort((a, b) => a.startsAt.compareTo(b.startsAt));
        final task = taskById[entry.key];
        for (var i = 1; i < list.length; i++) {
          final prev = list[i - 1];
          final curr = list[i];
          final reduced = prev.remainingAfter! - curr.remainingAfter!;
          final actual = (curr.measuredFocusMinutes != null &&
                  curr.measuredFocusMinutes! > 0)
              ? curr.measuredFocusMinutes!
              : curr.endsAt.difference(curr.startsAt).inMinutes;
          if (actual > 0 && reduced > 0) {
            allSamples.add((
              course: task?.course?.trim(),
              actual: actual,
              reduced: reduced,
            ));
          }
        }
      }
    }

    if (allSamples.isEmpty) return null;

    // Utamakan sampel pada mata kuliah yang sama; jika belum ada, gunakan rata-rata seluruh mata kuliah.
    var filtered = allSamples;
    String? label;
    if (normalizedCourse != null && normalizedCourse.isNotEmpty) {
      final courseMatches = allSamples
          .where((s) => s.course?.toLowerCase() == normalizedCourse)
          .toList();
      if (courseMatches.isNotEmpty) {
        filtered = courseMatches;
        label = course!.trim();
      }
    }

    final totalActual = filtered.fold<int>(0, (sum, s) => sum + s.actual);
    final totalReduced = filtered.fold<int>(0, (sum, s) => sum + s.reduced);
    if (totalReduced <= 0) return null;

    final rawRatio = totalActual / totalReduced;
    final clamped = rawRatio.clamp(0.5, 3.0);

    return EstimationCalibration(
      courseLabel: label,
      sampleCount: filtered.length,
      realityFactor: clamped,
      totalActualMinutes: totalActual,
      totalReducedMinutes: totalReduced,
    );
  }
}
