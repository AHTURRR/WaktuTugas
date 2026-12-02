import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import '../planner/models.dart';
import '../planner/schedule.dart';

/// Draf progres sesi yang disimpan secara lokal saat perangkat luring.
class OfflineProgressDraft {
  final String sessionId;
  final SessionStatus status;
  final int? remainingAfter;
  final String? handoffNote;
  final int? measuredFocusMinutes;
  final List<String> completedSubtaskIds;
  final DateTime savedAtUtc;

  OfflineProgressDraft({
    required this.sessionId,
    required this.status,
    this.remainingAfter,
    this.handoffNote,
    this.measuredFocusMinutes,
    List<String> completedSubtaskIds = const [],
    required DateTime savedAtUtc,
  }) : completedSubtaskIds = List.unmodifiable(completedSubtaskIds),
       savedAtUtc = savedAtUtc.toUtc();

  Map<String, dynamic> toJson() => {
    'session_id': sessionId,
    'status': status.name,
    'remaining_after': remainingAfter,
    'handoff_note': handoffNote,
    'measured_focus_minutes': measuredFocusMinutes,
    'completed_subtask_ids': completedSubtaskIds,
    'saved_at_utc': savedAtUtc.toIso8601String(),
  };

  factory OfflineProgressDraft.fromJson(Map<String, dynamic> json) {
    return OfflineProgressDraft(
      sessionId: json['session_id'] as String,
      status: SessionStatus.values.byName(json['status'] as String),
      remainingAfter: json['remaining_after'] as int?,
      handoffNote: json['handoff_note'] as String?,
      measuredFocusMinutes: json['measured_focus_minutes'] as int?,
      completedSubtaskIds: (json['completed_subtask_ids'] as List<dynamic>? ?? [])
          .whereType<String>()
          .toList(),
      savedAtUtc: DateTime.parse(json['saved_at_utc'] as String).toUtc(),
    );
  }
}

/// Penyimpanan draf progres luring terisolasi per akun.
abstract class OfflineProgressDraftStorage {
  Future<List<OfflineProgressDraft>> readAll(String userKey);
  Future<void> writeAll(String userKey, List<OfflineProgressDraft> drafts);
  Future<void> clearForUser(String userKey);
}

class SecureOfflineProgressDraftStorage implements OfflineProgressDraftStorage {
  final FlutterSecureStorage storage;
  const SecureOfflineProgressDraftStorage(this.storage);

  String _key(String userKey) => 'waktutugas.offline_drafts.$userKey';

  @override
  Future<List<OfflineProgressDraft>> readAll(String userKey) async {
    try {
      final raw = await storage.read(key: _key(userKey));
      if (raw == null || raw.isEmpty) return const [];
      final decoded = jsonDecode(raw) as List<dynamic>;
      return decoded
          .whereType<Map<String, dynamic>>()
          .map(OfflineProgressDraft.fromJson)
          .toList();
    } on Exception {
      return const [];
    }
  }

  @override
  Future<void> writeAll(
    String userKey,
    List<OfflineProgressDraft> drafts,
  ) async {
    try {
      if (drafts.isEmpty) {
        await storage.delete(key: _key(userKey));
      } else {
        await storage.write(
          key: _key(userKey),
          value: jsonEncode(drafts.map((d) => d.toJson()).toList()),
        );
      }
    } on Exception {
      debugPrint('Draf progres luring tidak dapat disimpan.');
    }
  }

  @override
  Future<void> clearForUser(String userKey) async {
    try {
      await storage.delete(key: _key(userKey));
    } on Exception {
      debugPrint('Draf progres luring tidak dapat dihapus.');
    }
  }
}

class MemoryOfflineProgressDraftStorage implements OfflineProgressDraftStorage {
  final Map<String, List<OfflineProgressDraft>> _store = {};

  @override
  Future<List<OfflineProgressDraft>> readAll(String userKey) async =>
      List.unmodifiable(_store[userKey] ?? const []);

  @override
  Future<void> writeAll(
    String userKey,
    List<OfflineProgressDraft> drafts,
  ) async {
    if (drafts.isEmpty) {
      _store.remove(userKey);
    } else {
      _store[userKey] = List.of(drafts);
    }
  }

  @override
  Future<void> clearForUser(String userKey) async {
    _store.remove(userKey);
  }
}

/// Penyimpanan preferensi jeda istirahat sehat (Smart Pacing) per akun.
abstract class PacingPreferenceStorage {
  Future<PacingConfig?> read(String userKey);
  Future<void> write(String userKey, PacingConfig? config);
}

class SecurePacingPreferenceStorage implements PacingPreferenceStorage {
  final FlutterSecureStorage storage;
  const SecurePacingPreferenceStorage(this.storage);

  String _key(String userKey) => 'waktutugas.pacing.$userKey';

  @override
  Future<PacingConfig?> read(String userKey) async {
    try {
      return PacingConfig.fromId(await storage.read(key: _key(userKey)));
    } on Exception {
      return null;
    }
  }

  @override
  Future<void> write(String userKey, PacingConfig? config) async {
    try {
      if (config == null) {
        await storage.delete(key: _key(userKey));
      } else {
        await storage.write(key: _key(userKey), value: config.id);
      }
    } on Exception {
      debugPrint('Preferensi jeda istirahat tidak dapat disimpan.');
    }
  }
}

class MemoryPacingPreferenceStorage implements PacingPreferenceStorage {
  final Map<String, PacingConfig?> _store = {};

  @override
  Future<PacingConfig?> read(String userKey) async => _store[userKey];

  @override
  Future<void> write(String userKey, PacingConfig? config) async {
    if (config == null) {
      _store.remove(userKey);
    } else {
      _store[userKey] = config;
    }
  }
}
