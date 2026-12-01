import 'dart:convert';
import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import '../../app/theme.dart';
import '../../planner/models.dart';
import '../../planner/schedule.dart';
import '../../state/planner_controller.dart';
import '../shared.dart';
import 'schedule_visualizer_card.dart';
import 'suggest_time_screen.dart';
import 'weekly_summary_card.dart';

class ScheduleScreen extends StatelessWidget {
  final PlannerController planner;
  final bool missingPreview;
  const ScheduleScreen({
    super.key,
    required this.planner,
    this.missingPreview = false,
  });

  Future<void> _exportIcs(BuildContext context) async {
    final result = planner.exportConfirmedScheduleToIcs();
    if (result.exportedCount == 0) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            'Belum ada sesi mendatang yang terkonfirmasi untuk diekspor.',
          ),
        ),
      );
      return;
    }

    Uri? savedUri;
    try {
      savedUri = await FilePicker.saveFile(
        dialogTitle: 'Ekspor jadwal belajar (.ics)',
        fileName: 'waktutugas-jadwal.ics',
        bytes: utf8.encode(result.content),
      );
    } on Exception {
      savedUri = null;
    } catch (_) {
      savedUri = null;
    }

    if (!context.mounted) return;
    if (savedUri != null) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            '${result.exportedCount} sesi belajar berhasil diekspor ke file .ics.',
          ),
        ),
      );
      return;
    }

    await showAppDialog<void>(
      context,
      (dialogContext) => AlertDialog(
        scrollable: true,
        title: Text('Ekspor .ics (${result.exportedCount} sesi)'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const Text(
              'Salin isi kalender iCalendar (.ics) berikut atau simpan sebagai file .ics lalu impor ke Google Calendar / kalender perangkat.',
            ),
            const SizedBox(height: AppLayout.space12),
            Container(
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: AppColors.of(dialogContext).surfaceMuted,
                borderRadius: BorderRadius.circular(8),
              ),
              child: SelectableText(
                result.content,
                maxLines: 10,
                style: AppTypography.time.copyWith(fontSize: 11),
              ),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext),
            child: const Text('Tutup'),
          ),
          AppButton(
            label: 'Salin isi .ics',
            onPressed: () async {
              await Clipboard.setData(ClipboardData(text: result.content));
              if (dialogContext.mounted) Navigator.pop(dialogContext);
              if (context.mounted) {
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(content: Text('Isi file .ics disalin.')),
                );
              }
            },
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final colors = AppColors.of(context);
    return ListenableBuilder(
      listenable: planner,
      builder: (context, _) {
        final sessions = [...planner.snapshot.sessions]
          ..sort((a, b) => a.startsAt.compareTo(b.startsAt));
        final invalid = planner.invalidPlannedIds;
        String? lastDate;

        return PageContent(
          children: [
            FocusPanel(
              eyebrow: 'AGENDA FOKUS',
              title: 'Rencana Anda.',
              description:
                  'Rencana yang realistis dimulai dari waktu yang benar-benar tersedia.',
              icon: 'imgCalendar',
              footer: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Wrap(
                    spacing: 12,
                    runSpacing: 8,
                    alignment: WrapAlignment.spaceBetween,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    children: [
                      StatusBadge(
                        sessions.isEmpty
                            ? 'Belum ada jadwal'
                            : planner.needsReschedule
                            ? 'Perlu ditinjau'
                            : 'Terkonfirmasi',
                        tone: sessions.isEmpty || planner.needsReschedule
                            ? StatusTone.warning
                            : StatusTone.success,
                        icon: sessions.isEmpty
                            ? 'imgClock'
                            : planner.needsReschedule
                            ? 'imgAlertCircle'
                            : 'imgCheckCircle',
                      ),
                      Text(
                        'Semua jam WIB',
                        style: Theme.of(context).textTheme.bodySmall?.copyWith(
                          fontWeight: FontWeight.w600,
                          color: colors.onPanel,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: AppLayout.space12),

                  const SizedBox(height: 14),
                  AppButton(
                    label: planner.isPending
                        ? 'Menghitung…'
                        : 'Hitung pratinjau',
                    icon: 'imgRefreshCw',
                    highlighted: true,
                    onPressed:
                        planner.isPending ||
                            planner.hasStartedPlanned ||
                            planner.isOfflineSnapshot
                        ? null
                        : () async {
                            final ok = await planner.generatePreview();
                            if (ok && context.mounted) {
                              context.push('/schedule/preview');
                            }
                          },
                  ),
                ],
              ),
            ),
            if (missingPreview)
              const ErrorNotice('Hitung pratinjau terlebih dahulu.'),
            if (planner.hasStartedPlanned)
              Notice(
                title: 'Catat progres dahulu',
                message:
                    'Tutup progres sesi yang sudah mulai sebelum menyusun ulang.',
                color: colors.warningBg,
                icon: 'imgAlertCircle',
              ),
            if (planner.needsReschedule)
              Notice(
                title: 'Jadwal perlu ditinjau',
                message:
                    'Data berubah. ${invalid.length} sesi mendatang tidak sesuai data terbaru.',
                color: colors.warningBg,
                icon: 'imgAlertCircle',
              ),
            Builder(
              builder: (context) {
                if (!planner.needsReschedule) return const SizedBox.shrink();
                final missedSessions = sessions
                    .where((s) => s.status == SessionStatus.missed)
                    .toList();
                if (missedSessions.isEmpty) return const SizedBox.shrink();
                final latestMissed = missedSessions.last;
                final task = planner.taskById(latestMissed.taskId);
                if (task == null || task.remainingMinutes <= 0) {
                  return const SizedBox.shrink();
                }
                final locked = planner.isPending || planner.isOfflineSnapshot;
                final missedMinutes = latestMissed.endsAt
                    .difference(latestMissed.startsAt)
                    .inMinutes;
                return PaperCard(
                  key: const Key('missed-recovery-card'),
                  color: colors.infoBg,
                  padding: const EdgeInsets.all(AppLayout.space16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      SectionHeader(
                        title: 'Pulihkan rencana sesi terlewat',
                        subtitle:
                            'Sesi ${task.title} ($missedMinutes mnt) terlewat. Pilih cara memulihkan sisa ${task.remainingMinutes} menit sebelum tenggat.',
                      ),
                      const SizedBox(height: AppLayout.space12),
                      Wrap(
                        spacing: AppLayout.space8,
                        runSpacing: AppLayout.space8,
                        children: [
                          OutlinedButton.icon(
                            onPressed: locked || planner.hasStartedPlanned
                                ? null
                                : () async {
                                    final ok = await planner.generatePreview();
                                    if (ok && context.mounted) {
                                      context.push('/schedule/preview');
                                    }
                                  },
                            icon: const DesignIcon('imgCalendar', size: 16),
                            label: const Text('Sebar ke slot tersisa'),
                          ),
                          OutlinedButton.icon(
                            onPressed: locked
                                ? null
                                : () {
                                    Navigator.push(
                                      context,
                                      MaterialPageRoute<void>(
                                        builder: (_) => SuggestTimeScreen(
                                          planner: planner,
                                          task: task,
                                          unallocatedMinutes: missedMinutes,
                                        ),
                                      ),
                                    );
                                  },
                            icon: const DesignIcon('imgClock', size: 16),
                            label: const Text('Cari slot pengganti'),
                          ),
                        ],
                      ),
                    ],
                  ),
                );
              },
            ),
            ErrorNotice(planner.error),
            PaperCard(
              key: const Key('smart-pacing-card'),
              padding: const EdgeInsets.all(AppLayout.space16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const SectionHeader(
                    title: 'Jeda istirahat sehat',
                    subtitle:
                        'Pecah sesi panjang dengan jeda rehat otomatis saat menghitung pratinjau.',
                  ),
                  Wrap(
                    spacing: AppLayout.space8,
                    runSpacing: AppLayout.space8,
                    children: [
                      ChoiceChip(
                        key: const Key('pacing-none'),
                        label: const Text('Tanpa jeda otomatis'),
                        selected: planner.pacingConfig == null,
                        onSelected: planner.isPending
                            ? null
                            : (_) => planner.setPacingConfig(null),
                      ),
                      ChoiceChip(
                        key: const Key('pacing-60-10'),
                        label: const Text('60 mnt + 10 mnt rehat'),
                        selected:
                            planner.pacingConfig == PacingConfig.balanced60_10,
                        onSelected: planner.isPending
                            ? null
                            : (_) => planner.setPacingConfig(
                                PacingConfig.balanced60_10,
                              ),
                      ),
                      ChoiceChip(
                        key: const Key('pacing-90-15'),
                        label: const Text('90 mnt + 15 mnt rehat'),
                        selected:
                            planner.pacingConfig == PacingConfig.deep90_15,
                        onSelected: planner.isPending
                            ? null
                            : (_) => planner.setPacingConfig(
                                PacingConfig.deep90_15,
                              ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
            Wrap(
              spacing: AppLayout.space8,
              runSpacing: AppLayout.space8,
              children: [
                OutlinedButton.icon(
                  key: const Key('export-ics-btn'),
                  onPressed: () => _exportIcs(context),
                  icon: const DesignIcon('imgCalendar', size: 16),
                  label: const Text('Ekspor jadwal (.ics)'),
                ),
                OutlinedButton.icon(
                  key: const Key('open-insights-btn'),
                  onPressed: () => context.push('/insights'),
                  icon: const Icon(Icons.insights_outlined, size: 18),
                  label: const Text('Wawasan belajar'),
                ),
              ],
            ),
            const SizedBox(height: AppLayout.space12),
            ScheduleVisualizerCard(planner: planner),
            WeeklySummaryCard(planner: planner),
            if (sessions.isEmpty)
              const EmptyState(
                title: 'Belum ada jadwal terkonfirmasi',
                message:
                    'Hitung pratinjau dari tugas dan waktu yang diizinkan, lalu konfirmasi. Hasil pratinjau belum menjadi jadwal tersimpan.',
              ),
            for (final s in sessions) ...[
              if (lastDate != dateLabel(s.startsAt))
                Padding(
                  padding: const EdgeInsets.only(top: 10, bottom: 8),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Padding(
                        padding: const EdgeInsets.only(top: 6),
                        child: Container(
                          width: 8,
                          height: 8,
                          decoration: BoxDecoration(
                            color: colors.primary,
                            shape: BoxShape.circle,
                          ),
                        ),
                      ),
                      const SizedBox(width: AppLayout.space8),
                      Expanded(
                        child: Text(
                          lastDate = dateLabel(s.startsAt),
                          style: Theme.of(context).textTheme.titleMedium,
                        ),
                      ),
                    ],
                  ),
                ),
              SessionCard(
                key: Key('session-${s.id}'),
                session: s,
                title: planner.taskById(s.taskId)?.title ?? s.taskId,
                invalid: invalid.contains(s.id),
                onTap: () => context.push('/session/${s.id}'),
              ),
            ],
            if (!planner.isApiBacked) ...[
              PaperCard(
                color: colors.surfaceMuted,
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(
                      children: [
                        DesignIcon(
                          'imgClock',
                          size: 16,
                          color: colors.inkSecondary,
                        ),
                        const SizedBox(width: AppLayout.space8),
                        Expanded(
                          child: Text(
                            'Demo lokal · ${dateTimeLabel(planner.now)}',
                            style: Theme.of(context).textTheme.bodyMedium
                                ?.copyWith(
                                  fontWeight: FontWeight.w700,
                                  color: colors.ink,
                                ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: AppLayout.space4),
                    Text(
                      'Waktu contoh tidak mengikuti jam perangkat.',
                      style: Theme.of(context).textTheme.bodySmall?.copyWith(
                        color: colors.inkSecondary,
                      ),
                    ),
                    const SizedBox(height: AppLayout.space12),
                    AppButton(
                      label: 'Majukan jam demo ke sesi berikutnya',
                      secondary: true,
                      icon: 'imgSkipForward',
                      onPressed: planner.isPending
                          ? null
                          : planner.advanceDemoClock,
                    ),
                  ],
                ),
              ),
            ],
            Padding(
              padding: EdgeInsets.only(top: 4),
              child: Text(
                'Konfirmasi baru hanya mengganti sesi rencana mendatang. Riwayat selesai dan terlewat tetap ada.',
                style: Theme.of(
                  context,
                ).textTheme.bodySmall?.copyWith(color: colors.inkMuted),
              ),
            ),
          ],
        );
      },
    );
  }
}
