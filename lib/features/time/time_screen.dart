import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:timezone/timezone.dart' as tz;
import '../../app/theme.dart';
import '../../planner/models.dart';
import '../../planner/schedule.dart';
import '../../state/planner_controller.dart';
import '../shared.dart';
import 'calendar_import_screen.dart';
import 'time_form_screen.dart';

class TimeScreen extends StatelessWidget {
  final PlannerController planner;
  const TimeScreen({super.key, required this.planner});

  void edit(BuildContext context, {TimeWindow? window, bool activity = false}) {
    Navigator.of(context, rootNavigator: true).push(
      MaterialPageRoute<void>(
        builder: (_) => TimeFormScreen(
          planner: planner,
          window: window,
          activity: activity,
        ),
      ),
    );
  }

  String _isoDate(tz.TZDateTime dt) =>
      '${dt.year.toString().padLeft(4, '0')}-${dt.month.toString().padLeft(2, '0')}-${dt.day.toString().padLeft(2, '0')}';

  Future<void> _showRestDayDialog(BuildContext context) async {
    final nowWib = tz.TZDateTime.from(planner.now, jakarta);
    final todayIso = _isoDate(nowWib);
    final tomorrowWib = tz.TZDateTime(
      jakarta,
      nowWib.year,
      nowWib.month,
      nowWib.day + 1,
    );
    final tomorrowIso = _isoDate(tomorrowWib);
    final startTodayMinute = (nowWib.hour * 60 + nowWib.minute).clamp(0, 1439);

    final choice = await showAppDialog<({String dateIso, int start, String label})>(
      context,
      (c) => AlertDialog(
        scrollable: true,
        title: const Text('Mode Hari Istirahat'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const Text(
              'Tidak apa-apa mengambil jeda saat lelah, sakit, atau ada urusan mendadak. Pilih hari yang ingin ditutup dari jadwal belajar:',
            ),
            const SizedBox(height: AppLayout.space12),
            OutlinedButton.icon(
              key: const Key('rest-day-today-btn'),
              onPressed: () => Navigator.pop(c, (
                dateIso: todayIso,
                start: startTodayMinute,
                label: 'Hari istirahat (sisa hari ini)',
              )),
              icon: const DesignIcon('imgClock', size: 16),
              label: Text(
                'Sisa hari ini (${timeLabel(startTodayMinute)}–24:00)',
              ),
            ),
            const SizedBox(height: AppLayout.space8),
            OutlinedButton.icon(
              key: const Key('rest-day-tomorrow-btn'),
              onPressed: () => Navigator.pop(c, (
                dateIso: tomorrowIso,
                start: 0,
                label: 'Hari istirahat',
              )),
              icon: const DesignIcon('imgCalendar', size: 16),
              label: Text(
                'Besok penuh (${DateFormat('d MMM', 'id_ID').format(tomorrowWib)})',
              ),
            ),
            const SizedBox(height: AppLayout.space8),
            TextButton.icon(
              key: const Key('rest-day-pick-date-btn'),
              onPressed: () async {
                final picked = await showDatePicker(
                  context: c,
                  initialDate: DateTime(
                    nowWib.year,
                    nowWib.month,
                    nowWib.day,
                  ),
                  firstDate: DateTime(nowWib.year, nowWib.month, nowWib.day),
                  lastDate: DateTime(
                    nowWib.year,
                    nowWib.month,
                    nowWib.day + 60,
                  ),
                );
                if (picked != null && c.mounted) {
                  final iso =
                      '${picked.year.toString().padLeft(4, '0')}-${picked.month.toString().padLeft(2, '0')}-${picked.day.toString().padLeft(2, '0')}';
                  Navigator.pop(c, (
                    dateIso: iso,
                    start: 0,
                    label: 'Hari istirahat',
                  ));
                }
              },
              icon: const Icon(Icons.date_range, size: 18),
              label: const Text('Pilih tanggal lain…'),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(c),
            child: const Text('Batal'),
          ),
        ],
      ),
    );

    if (choice == null || !context.mounted) return;
    final ok = await planner.activateRestDay(
      dateIso: choice.dateIso,
      startMinute: choice.start,
      label: choice.label,
    );
    if (ok && context.mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            'Hari istirahat (${choice.dateIso}) tercatat. Tinjau tab Jadwal untuk menyusun ulang sesi dengan tenang.',
          ),
        ),
      );
    }
  }

  Future<void> _showCopyWeeklyDialog(BuildContext context) async {
    final availableDays = planner.snapshot.timeWindows
        .where((w) => w.weekday != null)
        .map((w) => w.weekday!)
        .toSet()
        .toList()
      ..sort();
    if (availableDays.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Tambahkan minimal satu rentang mingguan terlebih dahulu.'),
        ),
      );
      return;
    }
    var fromDay = availableDays.first;
    final targetDays = <int>{};

    final confirmed = await showAppDialog<bool>(
      context,
      (c) => StatefulBuilder(
        builder: (c, setDialogState) => AlertDialog(
          scrollable: true,
          title: const Text('Salin pola hari'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Text('Pilih hari sumber yang sudah memiliki rentang belajar:'),
              const SizedBox(height: AppLayout.space8),
              Wrap(
                spacing: AppLayout.space8,
                runSpacing: AppLayout.space4,
                children: [
                  for (final d in availableDays)
                    ChoiceChip(
                      key: Key('copy-from-day-$d'),
                      label: Text(weekdays[d - 1]),
                      selected: fromDay == d,
                      onSelected: (_) => setDialogState(() {
                        fromDay = d;
                        targetDays.remove(d);
                      }),
                    ),
                ],
              ),
              const SizedBox(height: AppLayout.space12),
              const Text('Salin ke hari tujuan:'),
              const SizedBox(height: AppLayout.space8),
              Wrap(
                spacing: AppLayout.space8,
                runSpacing: AppLayout.space4,
                children: [
                  for (var d = 1; d <= 7; d++)
                    if (d != fromDay)
                      FilterChip(
                        key: Key('copy-to-day-$d'),
                        label: Text(weekdays[d - 1]),
                        selected: targetDays.contains(d),
                        onSelected: (selected) => setDialogState(() {
                          if (selected) {
                            targetDays.add(d);
                          } else {
                            targetDays.remove(d);
                          }
                        }),
                      ),
                ],
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(c, false),
              child: const Text('Batal'),
            ),
            AppButton(
              label: 'Salin pola',
              onPressed: targetDays.isEmpty
                  ? null
                  : () => Navigator.pop(c, true),
            ),
          ],
        ),
      ),
    );

    if (confirmed != true || !context.mounted) return;
    final copied = await planner.copyWeeklyWindows(
      fromWeekday: fromDay,
      toWeekdays: targetDays.toList()..sort(),
    );
    if (!context.mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(
          copied > 0
              ? '$copied rentang belajar berhasil disalin dari ${weekdays[fromDay - 1]}.'
              : 'Semua rentang pada hari tujuan sudah ada.',
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final colors = AppColors.of(context);
    return ListenableBuilder(
      listenable: planner,
      builder: (context, _) {
        final available = expandWindows(planner.snapshot, planner.now);
        final locked = planner.isPending || planner.isOfflineSnapshot;
        final totalMinutes = available.fold(0, (int n, w) => n + w.minutes);
        final hasWeeklyWindows = planner.snapshot.timeWindows.any(
          (w) => w.weekday != null,
        );

        Widget row(TimeWindow w, bool activity, {required bool isLast}) {
          final durationMinutes = w.endMinute - w.startMinute;
          final isBlocked = w is Activity && w.kind == ActivityKind.blocked;
          final isWeekly = w.weekday != null;
          final tone = activity
              ? (isBlocked ? StatusTone.danger : StatusTone.warning)
              : (isWeekly ? StatusTone.info : StatusTone.success);

          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 8),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Expanded(
                          child: KeyboardFocusOutline(
                            child: InkWell(
                              hoverDuration: AppMotion.durationOf(context),
                              onTap: locked
                                  ? null
                                  : () => edit(
                                      context,
                                      window: w,
                                      activity: activity,
                                    ),
                              borderRadius: BorderRadius.circular(
                                AppLayout.radius,
                              ),
                              child: ConstrainedBox(
                                constraints: const BoxConstraints(
                                  minHeight: AppLayout.control,
                                ),
                                child: Align(
                                  alignment: Alignment.centerLeft,
                                  child: Text(
                                    w is Activity
                                        ? '${w.kind == ActivityKind.blocked
                                              ? 'Penutupan'
                                              : w.kind == ActivityKind.routine
                                              ? 'Rutin'
                                              : 'Kegiatan sekali'}: ${w.label}'
                                        : w.weekday == null
                                        ? 'Rentang tambahan'
                                        : 'Rentang mingguan',
                                    style: Theme.of(context)
                                        .textTheme
                                        .bodyMedium
                                        ?.copyWith(
                                          fontWeight: FontWeight.w700,
                                          color: colors.ink,
                                        ),
                                  ),
                                ),
                              ),
                            ),
                          ),
                        ),
                        const SizedBox(width: AppLayout.space8),
                        const SizedBox(width: AppLayout.space8),
                        StatusBadge(
                          '$durationMinutes mnt',
                          tone: tone,
                          icon: 'imgClock',
                        ),
                      ],
                    ),
                    const SizedBox(height: AppLayout.space4),
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.center,
                      children: [
                        DesignIcon(
                          'imgClock',
                          size: 15,
                          color: colors.inkMuted,
                        ),
                        const SizedBox(width: 6),
                        Expanded(
                          child: Text(
                            windowLabel(w),
                            style: Theme.of(context).textTheme.bodyMedium
                                ?.copyWith(
                                  fontWeight: FontWeight.w500,
                                  color: colors.inkSecondary,
                                ),
                          ),
                        ),
                        IconButton(
                          tooltip: 'Ubah ${w.id}',
                          visualDensity: VisualDensity.standard,
                          icon: DesignIcon(
                            'imgEdit',
                            size: 18,
                            color: colors.inkSecondary,
                          ),
                          onPressed: locked
                              ? null
                              : () => edit(
                                  context,
                                  window: w,
                                  activity: activity,
                                ),
                        ),
                        IconButton(
                          tooltip: 'Hapus ${w.id}',
                          visualDensity: VisualDensity.standard,
                          icon: DesignIcon(
                            'imgTrash',
                            size: 18,
                            color: colors.dangerInk,
                          ),
                          onPressed: locked
                              ? null
                              : () async {
                                  final revision = planner.snapshot.revision;
                                  if (await confirmDelete(
                                    context,
                                    'Hapus rentang?',
                                    'Jadwal tersimpan tetap ada dan perlu ditinjau ulang.',
                                    'Hapus rentang',
                                  )) {
                                    await planner.deleteWindow(
                                      w.id,
                                      activity: activity,
                                      expectedRevision: revision,
                                    );
                                  }
                                },
                        ),
                      ],
                    ),
                  ],
                ),
              ),
              if (!isLast) const Divider(height: 1),
            ],
          );
        }

        return PageContent(
          children: [
            FocusPanel(
              eyebrow: 'WAKTU ANDA',
              title: '$totalMinutes menit',
              description:
                  'Ruang bersih untuk mengerjakan tugas dalam 14 tanggal kalender.',
              icon: 'imgClock1',
              footer: Text(
                'Izin kerja \u2212 kegiatan \u2212 penutupan',
                style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                  color: colors.accent,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
            const SizedBox(height: AppLayout.space16),
            const SectionHeader(
              title: 'Waktu yang diizinkan',
              subtitle:
                  'Pola mingguan dan tanggal khusus tempat jadwal boleh ditempatkan.',
            ),
            const SizedBox(height: 10),
            Wrap(
              spacing: AppLayout.space8,
              runSpacing: AppLayout.space8,
              children: [
                AppButton(
                  label: 'Tambah rentang',
                  icon: 'imgPlus',
                  onPressed: locked ? null : () => edit(context),
                ),
                if (hasWeeklyWindows)
                  OutlinedButton.icon(
                    key: const Key('copy-weekly-pattern-btn'),
                    onPressed: locked
                        ? null
                        : () => _showCopyWeeklyDialog(context),
                    icon: const Icon(Icons.copy_all_outlined, size: 18),
                    label: const Text('Salin pola hari'),
                  ),
              ],
            ),
            const SizedBox(height: AppLayout.space12),
            PaperCard(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  if (planner.snapshot.timeWindows.isEmpty)
                    Padding(
                      padding: const EdgeInsets.symmetric(vertical: 12),
                      child: Text(
                        'Belum ada rentang. Waktu kosong tidak otomatis menjadi waktu pengerjaan.',
                        style: TextStyle(color: colors.inkSecondary),
                      ),
                    ),
                  for (var i = 0; i < planner.snapshot.timeWindows.length; i++)
                    row(
                      planner.snapshot.timeWindows[i],
                      false,
                      isLast: i == planner.snapshot.timeWindows.length - 1,
                    ),
                ],
              ),
            ),
            const SizedBox(height: AppLayout.space8),
            const SectionHeader(
              title: 'Aktivitas & penutupan',
              subtitle:
                  'Kegiatan rutin, agenda sekali, dan penutupan yang memotong waktu kerja.',
            ),
            const SizedBox(height: 10),
            Wrap(
              spacing: AppLayout.space8,
              runSpacing: AppLayout.space8,
              children: [
                AppButton(
                  label: 'Tambah kegiatan',
                  secondary: true,
                  icon: 'imgPlus',
                  onPressed: locked ? null : () => edit(context, activity: true),
                ),
                AppButton(
                  label: 'Impor kalender',
                  secondary: true,
                  icon: 'imgCalendar',
                  onPressed: locked
                      ? null
                      : () {
                          Navigator.of(context, rootNavigator: true).push(
                            MaterialPageRoute<void>(
                              builder: (_) =>
                                  CalendarImportScreen(planner: planner),
                            ),
                          );
                        },
                ),
                OutlinedButton.icon(
                  key: const Key('rest-day-mode-btn'),
                  onPressed: locked ? null : () => _showRestDayDialog(context),
                  icon: const Icon(Icons.self_improvement_outlined, size: 18),
                  label: const Text('Mode Hari Istirahat'),
                ),
              ],
            ),
            const SizedBox(height: AppLayout.space12),
            PaperCard(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  if (planner.snapshot.activities.isEmpty)
                    Padding(
                      padding: const EdgeInsets.symmetric(vertical: 12),
                      child: Text(
                        'Tidak ada kegiatan atau penutupan.',
                        style: TextStyle(color: colors.inkSecondary),
                      ),
                    ),
                  for (var i = 0; i < planner.snapshot.activities.length; i++)
                    row(
                      planner.snapshot.activities[i],
                      true,
                      isLast: i == planner.snapshot.activities.length - 1,
                    ),
                ],
              ),
            ),
            const SizedBox(height: AppLayout.space8),
            const SectionHeader(
              title: 'Waktu bersih',
              subtitle: 'Kapasitas efektif selama jendela perencanaan 14 hari.',
            ),
            const SizedBox(height: 10),
            PaperCard(
              color: colors.surface,
              borderColor: colors.border,
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Padding(
                    padding: const EdgeInsets.only(bottom: 8),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.center,
                      children: [
                        Container(
                          width: 40,
                          height: 40,
                          decoration: BoxDecoration(
                            color: colors.surface,
                            borderRadius: BorderRadius.circular(10),
                          ),
                          alignment: Alignment.center,
                          child: DesignIcon(
                            'imgClock1',
                            size: 20,
                            color: colors.primary,
                          ),
                        ),
                        const SizedBox(width: AppLayout.space12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                '$totalMinutes menit',
                                style: Theme.of(context).textTheme.headlineSmall
                                    ?.copyWith(color: colors.onPrimarySoft),
                              ),
                              const SizedBox(height: 2),
                              Text(
                                '${dateTimeLabel(ceilMinute(planner.now))} – ${dateTimeLabel(horizonEnd(planner.now))}',
                                style: Theme.of(context).textTheme.bodySmall
                                    ?.copyWith(color: colors.inkSecondary),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: AppLayout.space12),
                  for (final w in available)
                    Padding(
                      padding: const EdgeInsets.symmetric(vertical: 4),
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Padding(
                            padding: const EdgeInsets.only(top: 3),
                            child: DesignIcon(
                              'imgCheckCircle',
                              size: 14,
                              color: colors.primary,
                            ),
                          ),
                          const SizedBox(width: AppLayout.space8),
                          Expanded(
                            child: Text(
                              '${dateLabel(w.start)} · ${clockLabel(w.start)}–${clockLabel(w.end)} (${w.minutes} menit)',
                              style: Theme.of(context).textTheme.bodyMedium
                                  ?.copyWith(color: colors.ink),
                            ),
                          ),
                        ],
                      ),
                    ),
                  const Padding(
                    padding: EdgeInsets.symmetric(vertical: 10),
                    child: Divider(height: 1),
                  ),
                  Text(
                    'Izin digabung sekali, lalu dikurangi aktivitas dan penutupan. Waktu kosong bukan izin.',
                    style: Theme.of(context).textTheme.bodySmall?.copyWith(
                      fontWeight: FontWeight.w600,
                      color: colors.inkSecondary,
                    ),
                  ),
                ],
              ),
            ),
            ErrorNotice(planner.error),
          ],
        );
      },
    );
  }
}
