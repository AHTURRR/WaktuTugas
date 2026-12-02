typedef Json = Map<String, dynamic>;

void require(bool condition, String message) {
  if (!condition) throw FormatException(message);
}

String textField(Json json, String key) {
  final value = json[key];
  require(value is String, '$key harus teks.');
  return value as String;
}

int intField(Json json, String key) {
  final value = json[key];
  require(value is int, '$key harus bilangan bulat.');
  return value as int;
}

DateTime instant(Json json, String key) {
  final value = textField(json, key);
  final match = RegExp(
    r'^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,6})?(Z|[+-](\d{2}):(\d{2}))$',
  ).firstMatch(value);
  require(match != null, '$key harus timestamp ISO dengan zona waktu.');
  validDate(match![1]!);
  require(
    int.parse(match[2]!) < 24 &&
        int.parse(match[3]!) < 60 &&
        int.parse(match[4]!) < 60 &&
        (match[6] == null ||
            (int.parse(match[6]!) < 24 && int.parse(match[7]!) < 60)),
    '$key memuat jam tidak valid.',
  );
  require(
    RegExp(r'(Z|[+-]\d{2}:\d{2})$').hasMatch(value),
    '$key wajib memiliki zona waktu.',
  );
  final parsed = DateTime.tryParse(value);
  require(parsed != null, '$key tidak valid.');
  return parsed!.toUtc();
}

String validDate(String value) {
  final parsed = DateTime.tryParse(value);
  require(
    RegExp(r'^\d{4}-\d{2}-\d{2}$').hasMatch(value) &&
        parsed != null &&
        parsed.toIso8601String().substring(0, 10) == value,
    'Tanggal tidak valid.',
  );
  return value;
}

T parseEnum<T extends Enum>(
  Iterable<T> values,
  String name,
  String Function(T) key,
) {
  for (final value in values) {
    if (key(value) == name) return value;
  }
  throw FormatException('Status tidak dikenal: $name');
}

List<T> jsonList<T>(Json json, String key, T Function(Json) parse) {
  final value = json[key];
  require(value is List, '$key harus daftar.');
  return (value as List).map((item) {
    require(item is Map<String, dynamic>, '$key memuat data tidak valid.');
    return parse(item as Json);
  }).toList();
}

class Subtask {
  final String id;
  final String taskId;
  final String title;
  final bool isCompleted;
  Subtask({
    required this.id,
    required this.taskId,
    required String title,
    this.isCompleted = false,
  }) : title = title.trim() {
    require(
      id.isNotEmpty &&
          taskId.isNotEmpty &&
          this.title.isNotEmpty &&
          this.title.length <= 120,
      'Nama subtugas wajib diisi, maksimal 120 karakter.',
    );
  }
  factory Subtask.fromJson(Json j) {
    require(j['is_completed'] is bool, 'is_completed harus boolean.');
    return Subtask(
      id: textField(j, 'id'),
      taskId: textField(j, 'task_id'),
      title: textField(j, 'title'),
      isCompleted: j['is_completed'] as bool,
    );
  }
  Json toJson() => {
    'id': id,
    'task_id': taskId,
    'title': title,
    'is_completed': isCompleted,
  };
  Subtask copyWith({String? title, bool? isCompleted}) => Subtask(
    id: id,
    taskId: taskId,
    title: title ?? this.title,
    isCompleted: isCompleted ?? this.isCompleted,
  );
}

enum FocusMode {
  standard('Standar', 1),
  deep('Fokus mendalam (≥ 45 mnt)', 45),
  light('Cicilan ringan (15–30 mnt)', 1);

  final String label;
  final int minSlotMinutes;
  const FocusMode(this.label, this.minSlotMinutes);
}

class Task {
  final String id, title;
  final String? course;
  final DateTime deadlineAt, createdAt;
  final int remainingMinutes;
  final List<Subtask> subtasks;
  final FocusMode focusMode;
  final String? notes;
  final String? referenceUrl;
  Task({
    required this.id,
    required String title,
    String? course,
    required DateTime deadlineAt,
    required this.remainingMinutes,
    required DateTime createdAt,
    List<Subtask> subtasks = const <Subtask>[],
    this.focusMode = FocusMode.standard,
    String? notes,
    String? referenceUrl,
  }) : title = title.trim(),
       course = course == null || course.trim().isEmpty ? null : course.trim(),
       deadlineAt = deadlineAt.toUtc(),
       createdAt = createdAt.toUtc(),
       subtasks = List.unmodifiable(subtasks),
       notes = notes == null || notes.trim().isEmpty ? null : notes.trim(),
       referenceUrl = referenceUrl == null || referenceUrl.trim().isEmpty
           ? null
           : referenceUrl.trim() {
    require(
      id.isNotEmpty && this.title.isNotEmpty && this.title.length <= 120,
      'Nama tugas wajib diisi, maksimal 120 karakter.',
    );
    require(
      this.course == null || this.course!.length <= 100,
      'Mata kuliah maksimal 100 karakter.',
    );
    require(
      this.notes == null || this.notes!.length <= 1000,
      'Catatan tugas maksimal 1000 karakter.',
    );
    require(
      this.referenceUrl == null ||
          (this.referenceUrl!.length <= 500 &&
              RegExp(
                r'^https?://',
                caseSensitive: false,
              ).hasMatch(this.referenceUrl!)),
      'Tautan referensi harus diawali http:// atau https:// (maks 500 karakter).',
    );
    require(remainingMinutes >= 0, 'Sisa menit tidak boleh negatif.');
    require(
      this.subtasks.every((s) => s.taskId == id),
      'Subtugas harus merujuk ke tugas induk yang sama.',
    );
    final subtaskIds = this.subtasks.map((s) => s.id).toList();
    require(
      subtaskIds.toSet().length == subtaskIds.length,
      'ID subtugas duplikat.',
    );
  }
  int get completedSubtasksCount =>
      subtasks.where((s) => s.isCompleted).length;
  String get subtaskProgressLabel =>
      '$completedSubtasksCount dari ${subtasks.length} selesai';
  factory Task.fromJson(Json j) {
    require(
      j['course'] == null || j['course'] is String,
      'Mata kuliah harus teks.',
    );
    require(
      j['notes'] == null || j['notes'] is String,
      'Catatan tugas harus teks.',
    );
    require(
      j['reference_url'] == null || j['reference_url'] is String,
      'Tautan referensi harus teks.',
    );
    return Task(
      id: textField(j, 'id'),
      title: textField(j, 'title'),
      course: j['course'] as String?,
      deadlineAt: instant(j, 'deadline_at'),
      remainingMinutes: intField(j, 'remaining_minutes'),
      createdAt: instant(j, 'created_at'),
      subtasks: j['subtasks'] == null
          ? const <Subtask>[]
          : jsonList(j, 'subtasks', Subtask.fromJson),
      focusMode: j['focus_mode'] == null
          ? FocusMode.standard
          : parseEnum(FocusMode.values, textField(j, 'focus_mode'), (v) => v.name),
      notes: j['notes'] as String?,
      referenceUrl: j['reference_url'] as String?,
    );
  }
  Json toJson() => {
    'id': id,
    'title': title,
    'course': course,
    'deadline_at': deadlineAt.toIso8601String(),
    'remaining_minutes': remainingMinutes,
    'created_at': createdAt.toIso8601String(),
    'subtasks': subtasks.map((s) => s.toJson()).toList(),
    if (focusMode != FocusMode.standard) 'focus_mode': focusMode.name,
    if (notes != null) 'notes': notes,
    if (referenceUrl != null) 'reference_url': referenceUrl,
  };
  Task withRemaining(int minutes) => Task(
    id: id,
    title: title,
    course: course,
    deadlineAt: deadlineAt,
    remainingMinutes: minutes,
    createdAt: createdAt,
    subtasks: subtasks,
    focusMode: focusMode,
    notes: notes,
    referenceUrl: referenceUrl,
  );
  Task withSubtasks(List<Subtask> nextSubtasks) => Task(
    id: id,
    title: title,
    course: course,
    deadlineAt: deadlineAt,
    remainingMinutes: remainingMinutes,
    createdAt: createdAt,
    subtasks: nextSubtasks,
    focusMode: focusMode,
    notes: notes,
    referenceUrl: referenceUrl,
  );
  Task withFocusMode(FocusMode nextMode) => Task(
    id: id,
    title: title,
    course: course,
    deadlineAt: deadlineAt,
    remainingMinutes: remainingMinutes,
    createdAt: createdAt,
    subtasks: subtasks,
    focusMode: nextMode,
    notes: notes,
    referenceUrl: referenceUrl,
  );
}

class TimeWindow {
  final String id;
  final int? weekday;
  final String? date;
  final int startMinute, endMinute;
  TimeWindow({
    required this.id,
    this.weekday,
    this.date,
    required this.startMinute,
    required this.endMinute,
  }) {
    require(id.isNotEmpty, 'ID tidak boleh kosong.');
    require(
      (weekday == null) != (date == null),
      'Pilih tepat satu hari mingguan atau tanggal.',
    );
    require(
      weekday == null || (weekday! >= 1 && weekday! <= 7),
      'Hari harus 1–7.',
    );
    if (date != null) validDate(date!);
    require(
      startMinute >= 0 &&
          startMinute < 1440 &&
          endMinute <= 1440 &&
          endMinute > startMinute,
      'Jam selesai harus setelah mulai, dalam satu hari.',
    );
  }
  factory TimeWindow.fromJson(Json j) {
    require(
      j['weekday'] == null || j['weekday'] is int,
      'Hari harus bilangan bulat.',
    );
    require(j['date'] == null || j['date'] is String, 'Tanggal harus teks.');
    return TimeWindow(
      id: textField(j, 'id'),
      weekday: j['weekday'] as int?,
      date: j['date'] as String?,
      startMinute: intField(j, 'start_minute'),
      endMinute: intField(j, 'end_minute'),
    );
  }
  Json toJson() => {
    'id': id,
    'weekday': weekday,
    'date': date,
    'start_minute': startMinute,
    'end_minute': endMinute,
  };
}

enum ActivityKind { routine, event, blocked }

class Activity extends TimeWindow {
  final ActivityKind kind;
  final String label;
  Activity({
    required super.id,
    super.weekday,
    super.date,
    required super.startMinute,
    required super.endMinute,
    required this.kind,
    required this.label,
  }) {
    require(label.length <= 120, 'Label maksimal 120 karakter.');
    require(
      kind == ActivityKind.routine ? weekday != null : date != null,
      'Kegiatan rutin memakai hari; kegiatan sekali/penutupan memakai tanggal.',
    );
  }
  factory Activity.fromJson(Json j) {
    final window = TimeWindow.fromJson(j);
    return Activity(
      id: window.id,
      weekday: window.weekday,
      date: window.date,
      startMinute: window.startMinute,
      endMinute: window.endMinute,
      kind: parseEnum(ActivityKind.values, textField(j, 'kind'), (v) => v.name),
      label: textField(j, 'label'),
    );
  }
  @override
  Json toJson() => {...super.toJson(), 'kind': kind.name, 'label': label};
}

class Interval {
  final DateTime start, end;
  Interval(DateTime start, DateTime end)
    : start = start.toUtc(),
      end = end.toUtc() {
    require(end.isAfter(start), 'Rentang harus berdurasi positif.');
  }
  int get minutes => end.difference(start).inMinutes;
  factory Interval.fromJson(Json j) =>
      Interval(instant(j, 'start'), instant(j, 'end'));
  Json toJson() => {
    'start': start.toIso8601String(),
    'end': end.toIso8601String(),
  };
}

enum SessionStatus { planned, completed, missed, cancelled }

class ProposedSession {
  final String taskId;
  final DateTime startsAt, endsAt;
  ProposedSession({
    required this.taskId,
    required DateTime startsAt,
    required DateTime endsAt,
  }) : startsAt = startsAt.toUtc(),
       endsAt = endsAt.toUtc() {
    require(
      taskId.isNotEmpty &&
          endsAt.isAfter(startsAt) &&
          endsAt.difference(startsAt).inMicroseconds %
                  Duration.microsecondsPerMinute ==
              0,
      'Sesi harus berdurasi menit positif.',
    );
  }
  factory ProposedSession.fromJson(Json j) => ProposedSession(
    taskId: textField(j, 'task_id'),
    startsAt: instant(j, 'starts_at'),
    endsAt: instant(j, 'ends_at'),
  );
  Json toJson() => {
    'task_id': taskId,
    'starts_at': startsAt.toIso8601String(),
    'ends_at': endsAt.toIso8601String(),
  };
}

class PlannerSession extends ProposedSession {
  final String id;
  final SessionStatus status;
  final int? remainingAfter;
  final DateTime? closedAt;
  final String? handoffNote;
  final int? measuredFocusMinutes;
  PlannerSession({
    required this.id,
    required super.taskId,
    required super.startsAt,
    required super.endsAt,
    required this.status,
    this.remainingAfter,
    DateTime? closedAt,
    String? handoffNote,
    this.measuredFocusMinutes,
  }) : closedAt = closedAt?.toUtc(),
       handoffNote = handoffNote == null || handoffNote.trim().isEmpty
           ? null
           : handoffNote.trim() {
    require(id.isNotEmpty, 'ID sesi wajib diisi.');
    require(
      status == SessionStatus.completed
          ? remainingAfter != null && remainingAfter! >= 0
          : remainingAfter == null,
      'Sisa aktual hanya wajib untuk sesi selesai.',
    );
    require(
      status == SessionStatus.completed || status == SessionStatus.missed
          ? closedAt != null
          : closedAt == null,
      'Waktu penutupan tidak sesuai status.',
    );
    require(
      this.handoffNote == null || this.handoffNote!.length <= 500,
      'Catatan lanjut sesi maksimal 500 karakter.',
    );
    require(
      measuredFocusMinutes == null || measuredFocusMinutes! >= 0,
      'Durasi fokus terukur tidak boleh negatif.',
    );
  }
  factory PlannerSession.fromJson(Json j) {
    require(
      j['remaining_after'] == null || j['remaining_after'] is int,
      'Sisa aktual harus bilangan bulat.',
    );
    require(
      j['handoff_note'] == null || j['handoff_note'] is String,
      'Catatan lanjut sesi harus teks.',
    );
    require(
      j['measured_focus_minutes'] == null || j['measured_focus_minutes'] is int,
      'Durasi fokus terukur harus bilangan bulat.',
    );
    return PlannerSession(
      id: textField(j, 'id'),
      taskId: textField(j, 'task_id'),
      startsAt: instant(j, 'starts_at'),
      endsAt: instant(j, 'ends_at'),
      status: parseEnum(
        SessionStatus.values,
        textField(j, 'status'),
        (v) => v.name,
      ),
      remainingAfter: j['remaining_after'] as int?,
      closedAt: j['closed_at'] == null ? null : instant(j, 'closed_at'),
      handoffNote: j['handoff_note'] as String?,
      measuredFocusMinutes: j['measured_focus_minutes'] as int?,
    );
  }
  @override
  Json toJson() => {
    ...super.toJson(),
    'id': id,
    'status': status.name,
    'remaining_after': remainingAfter,
    'closed_at': closedAt?.toIso8601String(),
    if (handoffNote != null) 'handoff_note': handoffNote,
    if (measuredFocusMinutes != null)
      'measured_focus_minutes': measuredFocusMinutes,
  };
}

enum UnallocatedReason {
  pastDeadline('past_deadline', 'Tenggat sudah lewat'),
  insufficientCapacity(
    'insufficient_capacity',
    'Waktu sebelum tenggat tidak cukup',
  ),
  outsideHorizon('outside_horizon', 'Belum direncanakan di luar jendela ini');

  final String json, label;
  const UnallocatedReason(this.json, this.label);
}

class Unallocated {
  final String taskId;
  final int minutes;
  final UnallocatedReason reason;
  Unallocated({
    required this.taskId,
    required this.minutes,
    required this.reason,
  }) {
    require(taskId.isNotEmpty && minutes > 0, 'Sisa alokasi harus positif.');
  }
  factory Unallocated.fromJson(Json j) => Unallocated(
    taskId: textField(j, 'task_id'),
    minutes: intField(j, 'minutes'),
    reason: parseEnum(
      UnallocatedReason.values,
      textField(j, 'reason'),
      (v) => v.json,
    ),
  );
  Json toJson() => {
    'task_id': taskId,
    'minutes': minutes,
    'reason': reason.json,
  };
}

class PlannerSnapshot {
  final int revision;
  final List<Task> tasks;
  final List<TimeWindow> timeWindows;
  final List<Activity> activities;
  final List<PlannerSession> sessions;
  PlannerSnapshot({
    required this.revision,
    required List<Task> tasks,
    required List<TimeWindow> timeWindows,
    required List<Activity> activities,
    required List<PlannerSession> sessions,
  }) : tasks = List.unmodifiable(tasks),
       timeWindows = List.unmodifiable(timeWindows),
       activities = List.unmodifiable(activities),
       sessions = List.unmodifiable(sessions) {
    require(revision >= 0, 'Revisi tidak boleh negatif.');
    for (final ids in [
      tasks.map((v) => v.id),
      timeWindows.map((v) => v.id),
      activities.map((v) => v.id),
      sessions.map((v) => v.id),
    ]) {
      require(ids.toSet().length == ids.length, 'ID duplikat dalam snapshot.');
    }
    require(
      sessions.every((s) => tasks.any((t) => t.id == s.taskId)),
      'Tugas sesi tidak ditemukan.',
    );
  }
  factory PlannerSnapshot.fromJson(Json j) => PlannerSnapshot(
    revision: intField(j, 'revision'),
    tasks: jsonList(j, 'tasks', Task.fromJson),
    timeWindows: jsonList(j, 'time_windows', TimeWindow.fromJson),
    activities: jsonList(j, 'activities', Activity.fromJson),
    sessions: jsonList(j, 'sessions', PlannerSession.fromJson),
  );
  Json toJson() => {
    'revision': revision,
    'tasks': tasks.map((v) => v.toJson()).toList(),
    'time_windows': timeWindows.map((v) => v.toJson()).toList(),
    'activities': activities.map((v) => v.toJson()).toList(),
    'sessions': sessions.map((v) => v.toJson()).toList(),
  };
}

class SchedulePreview {
  final int inputRevision;
  final DateTime generatedAt, windowStart, windowEnd;
  final List<ProposedSession> sessions;
  final List<Unallocated> unallocated;
  SchedulePreview({
    required this.inputRevision,
    required DateTime generatedAt,
    required DateTime windowStart,
    required DateTime windowEnd,
    required List<ProposedSession> sessions,
    required List<Unallocated> unallocated,
  }) : generatedAt = generatedAt.toUtc(),
       windowStart = windowStart.toUtc(),
       windowEnd = windowEnd.toUtc(),
       sessions = List.unmodifiable(sessions),
       unallocated = List.unmodifiable(unallocated) {
    require(
      inputRevision >= 0 && windowEnd.isAfter(windowStart),
      'Jendela/revisi tidak valid.',
    );
  }
  factory SchedulePreview.fromJson(Json j) => SchedulePreview(
    inputRevision: intField(j, 'input_revision'),
    generatedAt: instant(j, 'generated_at'),
    windowStart: instant(j, 'window_start'),
    windowEnd: instant(j, 'window_end'),
    sessions: jsonList(j, 'sessions', ProposedSession.fromJson),
    unallocated: jsonList(j, 'unallocated', Unallocated.fromJson),
  );
  Json toJson() => {
    'input_revision': inputRevision,
    'generated_at': generatedAt.toIso8601String(),
    'window_start': windowStart.toIso8601String(),
    'window_end': windowEnd.toIso8601String(),
    'sessions': sessions.map((v) => v.toJson()).toList(),
    'unallocated': unallocated.map((v) => v.toJson()).toList(),
  };
}
