import 'dart:convert';
import 'models.dart';

/// Hasil ekspor kalender `.ics` untuk sesi terkonfirmasi mendatang.
class IcsExportResult {
  final String content;
  final int exportedCount;

  const IcsExportResult({
    required this.content,
    required this.exportedCount,
  });
}

String _icsUtcTimestamp(DateTime dt) {
  final u = dt.toUtc();
  String p(int v, [int width = 2]) => v.toString().padLeft(width, '0');
  return '${p(u.year, 4)}${p(u.month)}${p(u.day)}T${p(u.hour)}${p(u.minute)}${p(u.second)}Z';
}

String _escapeIcsText(String value) => value
    .replaceAll(r'\', r'\\')
    .replaceAll('\r\n', r'\n')
    .replaceAll('\n', r'\n')
    .replaceAll(',', r'\,')
    .replaceAll(';', r'\;');

/// Melipat baris iCalendar agar tidak melebihi 75 oktet UTF-8 sesuai RFC 5545 §3.1.
String _foldIcsLine(String line) {
  final bytes = utf8.encode(line);
  if (bytes.length <= 75) return line;
  final out = StringBuffer();
  var chunkBytes = 0;
  var limit = 75;
  for (final rune in line.runes) {
    final ch = String.fromCharCode(rune);
    final chLen = utf8.encode(ch).length;
    if (chunkBytes + chLen > limit && chunkBytes > 0) {
      out.write('\r\n ');
      chunkBytes = 1; // spasi lanjutan = 1 oktet
      limit = 75;
    }
    out.write(ch);
    chunkBytes += chLen;
  }
  return out.toString();
}

/// Mengekspor seluruh sesi `planned` mendatang pada snapshot ke format iCalendar RFC 5545.
IcsExportResult exportSessionsToIcs(
  PlannerSnapshot snapshot, {
  required DateTime nowUtc,
}) {
  final taskById = {for (final t in snapshot.tasks) t.id: t};
  final upcoming = snapshot.sessions
      .where(
        (s) =>
            s.status == SessionStatus.planned && s.endsAt.isAfter(nowUtc.toUtc()),
      )
      .toList()
    ..sort((a, b) => a.startsAt.compareTo(b.startsAt));

  final lines = <String>[
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//WaktuTugas//Jadwal Belajar//ID',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:WaktuTugas — Jadwal Belajar',
    'X-WR-TIMEZONE:Asia/Jakarta',
  ];

  final stamp = _icsUtcTimestamp(nowUtc);
  for (final session in upcoming) {
    final task = taskById[session.taskId];
    final summary = task == null
        ? 'Sesi Belajar'
        : task.course == null
        ? '[WaktuTugas] ${task.title}'
        : '[${task.course}] ${task.title}';
    final descParts = <String>[
      'Durasi rencana: ${session.endsAt.difference(session.startsAt).inMinutes} menit',
      if (task != null) 'Mode fokus: ${task.focusMode.label}',
      if (task?.notes != null) 'Catatan: ${task!.notes}',
      if (task?.referenceUrl != null) 'Tautan: ${task!.referenceUrl}',
      if (task != null && task.subtasks.any((s) => !s.isCompleted))
        'Subtugas tersisa: ${task.subtasks.where((s) => !s.isCompleted).map((s) => s.title).join('; ')}',
    ];

    lines.add('BEGIN:VEVENT');
    lines.add('UID:waktutugas-session-${session.id}@waktutugas.app');
    lines.add('DTSTAMP:$stamp');
    lines.add('DTSTART:${_icsUtcTimestamp(session.startsAt)}');
    lines.add('DTEND:${_icsUtcTimestamp(session.endsAt)}');
    lines.add('SUMMARY:${_escapeIcsText(summary)}');
    lines.add('DESCRIPTION:${_escapeIcsText(descParts.join('\n'))}');
    lines.add('STATUS:CONFIRMED');
    lines.add('END:VEVENT');
  }

  lines.add('END:VCALENDAR');
  final content = '${lines.map(_foldIcsLine).join('\r\n')}\r\n';
  return IcsExportResult(content: content, exportedCount: upcoming.length);
}
