import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:timezone/timezone.dart' as tz;
import '../planner/models.dart';
import '../planner/schedule.dart';

/// Preferensi pengingat sesi lokal per akun (termasuk lead-time dan jam tenang).
class LocalReminderPrefs {
  static const List<int> allowedLeadMinutes = [5, 15, 30, 60];

  final bool enabled;
  final int leadMinutes;
  final bool quietHoursEnabled;
  final int quietStartMinute;
  final int quietEndMinute;

  const LocalReminderPrefs({
    this.enabled = false,
    this.leadMinutes = 15,
    this.quietHoursEnabled = false,
    this.quietStartMinute = 22 * 60, // 22:00 WIB
    this.quietEndMinute = 6 * 60, // 06:00 WIB
  });

  /// Mengembalikan true bila [instantUtc] jatuh di dalam rentang jam tenang WIB.
  bool isInQuietHours(DateTime instantUtc) {
    if (!quietHoursEnabled || quietStartMinute == quietEndMinute) return false;
    final wib = tz.TZDateTime.from(instantUtc.toUtc(), jakarta);
    final minuteOfDay = wib.hour * 60 + wib.minute;
    if (quietStartMinute < quietEndMinute) {
      return minuteOfDay >= quietStartMinute && minuteOfDay < quietEndMinute;
    }
    // Rentang lintas tengah malam (mis. 22:00–06:00).
    return minuteOfDay >= quietStartMinute || minuteOfDay < quietEndMinute;
  }

  LocalReminderPrefs copyWith({
    bool? enabled,
    int? leadMinutes,
    bool? quietHoursEnabled,
    int? quietStartMinute,
    int? quietEndMinute,
  }) => LocalReminderPrefs(
    enabled: enabled ?? this.enabled,
    leadMinutes: leadMinutes ?? this.leadMinutes,
    quietHoursEnabled: quietHoursEnabled ?? this.quietHoursEnabled,
    quietStartMinute: quietStartMinute ?? this.quietStartMinute,
    quietEndMinute: quietEndMinute ?? this.quietEndMinute,
  );

  Map<String, dynamic> toJson() => {
    'enabled': enabled,
    'lead_minutes': leadMinutes,
    'quiet_hours_enabled': quietHoursEnabled,
    'quiet_start_minute': quietStartMinute,
    'quiet_end_minute': quietEndMinute,
  };

  factory LocalReminderPrefs.fromJson(Map<String, dynamic> json) {
    final lead = json['lead_minutes'] as int? ?? 15;
    final start = json['quiet_start_minute'] as int? ?? 22 * 60;
    final end = json['quiet_end_minute'] as int? ?? 6 * 60;
    return LocalReminderPrefs(
      enabled: json['enabled'] as bool? ?? false,
      leadMinutes: allowedLeadMinutes.contains(lead) ? lead : 15,
      quietHoursEnabled: json['quiet_hours_enabled'] as bool? ?? false,
      quietStartMinute: start.clamp(0, 1439),
      quietEndMinute: end.clamp(0, 1439),
    );
  }
}

/// Penyimpanan status aktif/nonaktif dan preferensi pengingat lokal per akun.
abstract class LocalReminderStorage {
  Future<bool> isEnabled(String userKey);
  Future<void> setEnabled(String userKey, bool enabled);
  Future<LocalReminderPrefs> readPrefs(String userKey) async =>
      LocalReminderPrefs(enabled: await isEnabled(userKey));
  Future<void> writePrefs(String userKey, LocalReminderPrefs prefs) =>
      setEnabled(userKey, prefs.enabled);
}

class SecureLocalReminderStorage implements LocalReminderStorage {
  final FlutterSecureStorage storage;
  const SecureLocalReminderStorage(this.storage);

  String _key(String userKey) => 'waktutugas.local_reminder.$userKey';
  String _prefsKey(String userKey) => 'waktutugas.local_reminder_prefs.$userKey';

  @override
  Future<bool> isEnabled(String userKey) async {
    try {
      return await storage.read(key: _key(userKey)) == 'true';
    } on Exception {
      return false;
    }
  }

  @override
  Future<void> setEnabled(String userKey, bool enabled) async {
    try {
      await storage.write(
        key: _key(userKey),
        value: enabled ? 'true' : 'false',
      );
    } on Exception {
      debugPrint('Preferensi pengingat lokal tidak dapat disimpan.');
    }
  }

  @override
  Future<LocalReminderPrefs> readPrefs(String userKey) async {
    try {
      final raw = await storage.read(key: _prefsKey(userKey));
      if (raw != null && raw.isNotEmpty) {
        return LocalReminderPrefs.fromJson(
          jsonDecode(raw) as Map<String, dynamic>,
        );
      }
      return LocalReminderPrefs(enabled: await isEnabled(userKey));
    } on Exception {
      return LocalReminderPrefs(enabled: await isEnabled(userKey));
    }
  }

  @override
  Future<void> writePrefs(String userKey, LocalReminderPrefs prefs) async {
    await setEnabled(userKey, prefs.enabled);
    try {
      await storage.write(
        key: _prefsKey(userKey),
        value: jsonEncode(prefs.toJson()),
      );
    } on Exception {
      debugPrint('Detail preferensi pengingat lokal tidak dapat disimpan.');
    }
  }
}

class MemoryLocalReminderStorage implements LocalReminderStorage {
  final Map<String, LocalReminderPrefs> _store = {};

  @override
  Future<bool> isEnabled(String userKey) async =>
      _store[userKey]?.enabled ?? false;

  @override
  Future<void> setEnabled(String userKey, bool enabled) async {
    final current = _store[userKey] ?? const LocalReminderPrefs();
    _store[userKey] = current.copyWith(enabled: enabled);
  }

  @override
  Future<LocalReminderPrefs> readPrefs(String userKey) async =>
      _store[userKey] ?? const LocalReminderPrefs();

  @override
  Future<void> writePrefs(String userKey, LocalReminderPrefs prefs) async {
    _store[userKey] = prefs;
  }
}

/// Abstraksi gateway notifikasi lokal agar logika penjadwalan dapat diuji terisolasi.
abstract class LocalNotificationGateway {
  Future<void> initialize({required void Function(String? payload) onTap});
  Future<String?> getLaunchPayload();
  Future<bool> requestPermission();
  Future<void> scheduleSessionReminder({
    required int id,
    required DateTime fireAtUtc,
    required String title,
    required String body,
    required String payload,
  });
  Future<void> cancel(int id);
  Future<void> cancelAll();
}

class FlutterLocalNotificationGateway implements LocalNotificationGateway {
  final FlutterLocalNotificationsPlugin _plugin;
  bool _initialized = false;

  FlutterLocalNotificationGateway([FlutterLocalNotificationsPlugin? plugin])
    : _plugin = plugin ?? FlutterLocalNotificationsPlugin();

  @override
  Future<void> initialize({
    required void Function(String? payload) onTap,
  }) async {
    if (_initialized) return;
    if (kIsWeb || defaultTargetPlatform != TargetPlatform.android) {
      _initialized = true;
      return;
    }
    const androidSettings = AndroidInitializationSettings(
      '@mipmap/ic_launcher',
    );
    const settings = InitializationSettings(android: androidSettings);
    await _plugin.initialize(
      settings: settings,
      onDidReceiveNotificationResponse: (response) => onTap(response.payload),
    );
    _initialized = true;
  }

  @override
  Future<String?> getLaunchPayload() async {
    if (kIsWeb || defaultTargetPlatform != TargetPlatform.android) return null;
    final details = await _plugin.getNotificationAppLaunchDetails();
    if (details?.didNotificationLaunchApp == true) {
      return details?.notificationResponse?.payload;
    }
    return null;
  }

  @override
  Future<bool> requestPermission() async {
    if (kIsWeb || defaultTargetPlatform != TargetPlatform.android) return true;
    final android = _plugin
        .resolvePlatformSpecificImplementation<
          AndroidFlutterLocalNotificationsPlugin
        >();
    if (android == null) return true;
    final granted = await android.requestNotificationsPermission();
    return granted ?? true;
  }

  @override
  Future<void> scheduleSessionReminder({
    required int id,
    required DateTime fireAtUtc,
    required String title,
    required String body,
    required String payload,
  }) async {
    if (kIsWeb || defaultTargetPlatform != TargetPlatform.android) return;
    final android = _plugin
        .resolvePlatformSpecificImplementation<
          AndroidFlutterLocalNotificationsPlugin
        >();
    final canExact = await android?.canScheduleExactNotifications() ?? false;
    final mode = canExact
        ? AndroidScheduleMode.exactAllowWhileIdle
        : AndroidScheduleMode.inexactAllowWhileIdle;

    final scheduled = tz.TZDateTime.from(fireAtUtc, jakarta);
    const details = NotificationDetails(
      android: AndroidNotificationDetails(
        'session_reminders',
        'Pengingat Sesi Belajar',
        channelDescription:
            'Pengingat lokal 15 menit sebelum sesi belajar yang dikonfirmasi dimulai.',
        importance: Importance.high,
        priority: Priority.high,
      ),
    );

    await _plugin.zonedSchedule(
      id: id,
      title: title,
      body: body,
      scheduledDate: scheduled,
      notificationDetails: details,
      androidScheduleMode: mode,
      payload: payload,
    );
  }

  @override
  Future<void> cancel(int id) async {
    if (kIsWeb || defaultTargetPlatform != TargetPlatform.android) return;
    await _plugin.cancel(id: id);
  }

  @override
  Future<void> cancelAll() async {
    if (kIsWeb || defaultTargetPlatform != TargetPlatform.android) return;
    await _plugin.cancelAll();
  }
}

/// Layanan pengingat lokal sebelum sesi belajar yang dikonfirmasi (mendukung lead-time & jam tenang).
class LocalSessionReminderService {
  static const Duration leadTime = Duration(minutes: 15);
  static const String payloadPrefix = 'session:';

  final LocalReminderStorage storage;
  final LocalNotificationGateway gateway;
  final DateTime Function() clock;

  LocalReminderPrefs _prefs = const LocalReminderPrefs();
  String? _userKey;
  String? lastError;

  LocalSessionReminderService({
    required this.storage,
    required this.gateway,
    DateTime Function()? clock,
  }) : clock = clock ?? DateTime.now;

  bool get isEnabled => _prefs.enabled;
  LocalReminderPrefs get prefs => _prefs;

  static int notificationIdForSession(String sessionId) {
    // FNV-1a 32-bit stabil lintas sesi & platform, dipetakan ke int positif 31-bit.
    var hash = 0x811c9dc5;
    for (final unit in sessionId.codeUnits) {
      hash ^= unit;
      hash = (hash * 0x01000193) & 0x7fffffff;
    }
    return hash == 0 ? 1 : hash;
  }

  static String? sessionIdFromPayload(String? payload) {
    if (payload == null || !payload.startsWith(payloadPrefix)) return null;
    final id = payload.substring(payloadPrefix.length).trim();
    return id.isEmpty ? null : id;
  }

  Future<void> initialize({
    required void Function(String sessionId) onOpenSession,
  }) async {
    await gateway.initialize(
      onTap: (payload) {
        final sessionId = sessionIdFromPayload(payload);
        if (sessionId != null) onOpenSession(sessionId);
      },
    );
    final launchPayload = await gateway.getLaunchPayload();
    final launchSessionId = sessionIdFromPayload(launchPayload);
    if (launchSessionId != null) {
      onOpenSession(launchSessionId);
    }
  }

  Future<void> loadForUser(String userKey) async {
    _userKey = userKey;
    lastError = null;
    _prefs = await storage.readPrefs(userKey);
  }

  Future<bool> setEnabled(
    bool value, {
    required String? userKey,
    required PlannerSnapshot snapshot,
    String Function(String taskId)? taskTitleLookup,
  }) async {
    lastError = null;
    _userKey = userKey;
    if (!value) {
      _prefs = _prefs.copyWith(enabled: false);
      if (userKey != null) await storage.writePrefs(userKey, _prefs);
      await gateway.cancelAll();
      return true;
    }

    final granted = await gateway.requestPermission();
    if (!granted) {
      _prefs = _prefs.copyWith(enabled: false);
      if (userKey != null) await storage.writePrefs(userKey, _prefs);
      await gateway.cancelAll();
      lastError =
          'Izin notifikasi Android ditolak. Aktifkan izin notifikasi di pengaturan perangkat.';
      return false;
    }

    _prefs = _prefs.copyWith(enabled: true);
    if (userKey != null) await storage.writePrefs(userKey, _prefs);
    await syncSessions(snapshot, taskTitleLookup: taskTitleLookup);
    return true;
  }

  Future<void> updatePrefs(
    LocalReminderPrefs nextPrefs, {
    required String? userKey,
    required PlannerSnapshot snapshot,
    String Function(String taskId)? taskTitleLookup,
  }) async {
    _userKey = userKey;
    _prefs = nextPrefs;
    if (userKey != null) {
      await storage.writePrefs(userKey, _prefs);
    }
    await syncSessions(snapshot, taskTitleLookup: taskTitleLookup);
  }

  Future<void> syncSessions(
    PlannerSnapshot snapshot, {
    String Function(String taskId)? taskTitleLookup,
  }) async {
    await gateway.cancelAll();
    if (!_prefs.enabled || _userKey == null) return;

    final now = clock().toUtc();
    final effectiveLead = Duration(minutes: _prefs.leadMinutes);
    for (final session in snapshot.sessions) {
      if (session.status != SessionStatus.planned) continue;
      final fireAtUtc = session.startsAt.toUtc().subtract(effectiveLead);
      if (!fireAtUtc.isAfter(now)) continue;
      if (_prefs.isInQuietHours(fireAtUtc)) continue;

      final taskTitle = taskTitleLookup?.call(session.taskId) ?? 'Sesi belajar';
      final startWib = tz.TZDateTime.from(session.startsAt, jakarta);
      final hh = startWib.hour.toString().padLeft(2, '0');
      final mm = startWib.minute.toString().padLeft(2, '0');
      await gateway.scheduleSessionReminder(
        id: notificationIdForSession(session.id),
        fireAtUtc: fireAtUtc,
        title: 'Sesi belajar ${_prefs.leadMinutes} menit lagi',
        body: '$taskTitle dimulai pukul $hh:$mm WIB.',
        payload: '$payloadPrefix${session.id}',
      );
    }
  }

  Future<void> onSignedOutOrSwitched() async {
    _prefs = const LocalReminderPrefs();
    _userKey = null;
    lastError = null;
    await gateway.cancelAll();
  }
}
