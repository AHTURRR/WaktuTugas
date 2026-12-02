import 'package:flutter/material.dart';
import '../../app/theme.dart';
import '../../state/planner_controller.dart';
import '../shared.dart';

/// Layar Wawasan & Refleksi Belajar pribadi (Study Insights).
class StudyInsightsScreen extends StatelessWidget {
  final PlannerController planner;
  const StudyInsightsScreen({super.key, required this.planner});

  String _formatMinutes(int minutes) {
    final h = minutes ~/ 60;
    final m = minutes % 60;
    if (h == 0) return '$m menit';
    if (m == 0) return '$h jam';
    return '$h jam $m menit';
  }

  String _calibrationMessage(double factor) {
    if (factor > 1.10) {
      return 'Cenderung butuh ${((factor - 1) * 100).round()}% lebih lama dari perkiraan awal — beri ruang napas ekstra saat mencatat tugas.';
    }
    if (factor < 0.90) {
      return 'Biasanya selesai ${((1 - factor) * 100).round()}% lebih cepat dari perkiraan — estimasi Anda cukup longgar.';
    }
    return 'Estimasi Anda sudah sangat realistis dan dekat dengan durasi pengerjaan nyata.';
  }

  @override
  Widget build(BuildContext context) {
    final colors = AppColors.of(context);
    final text = Theme.of(context).textTheme;

    return Scaffold(
      appBar: AppBar(title: const Text('Wawasan belajar')),
      body: ListenableBuilder(
        listenable: planner,
        builder: (context, _) {
          final report = planner.studyInsights;
          final maxCourseMinutes = report.courseStats.isEmpty
              ? 1
              : report.courseStats
                    .map((c) => c.focusMinutes)
                    .reduce((a, b) => a > b ? a : b)
                    .clamp(1, 1000000);

          return PageContent(
            children: [
              FocusPanel(
                eyebrow: 'REFLEKSI PRIBADI',
                icon: 'imgCheckCircle',
                title: report.isEmpty
                    ? 'Mulai catat\nlangkah Anda.'
                    : _formatMinutes(report.totalCompletedMinutes),
                description: report.isEmpty
                    ? 'Selesaikan sesi belajar pertama untuk melihat pola fokus, konsistensi, dan akurasi estimasi Anda.'
                    : '${report.totalCompletedSessions} sesi selesai · ${report.activeDaysLast14} hari aktif dalam 14 hari terakhir.',
                footer: report.completionRatePercent == null
                    ? null
                    : Align(
                        alignment: Alignment.centerLeft,
                        child: StatusBadge(
                          'Tingkat penyelesaian ${report.completionRatePercent}%',
                          tone: report.completionRatePercent! >= 75
                              ? StatusTone.success
                              : StatusTone.info,
                          icon: 'imgCheckCircle',
                        ),
                      ),
              ),
              if (report.isEmpty)
                const EmptyState(
                  title: 'Belum ada data refleksi',
                  message:
                      'Setiap sesi yang Anda tutup akan memperkaya ringkasan ini secara otomatis tanpa sistem hukuman.',
                )
              else ...[
                PaperCard(
                  key: const Key('insights-consistency-card'),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      const SectionHeader(
                        title: 'Konsistensi sehat',
                        subtitle:
                            'Melihat kemajuan jujur Anda tanpa tekanan streak yang menghukum.',
                      ),
                      Row(
                        children: [
                          Expanded(
                            child: _MetricTile(
                              key: const Key('insights-completed-count'),
                              label: 'Sesi selesai',
                              value: '${report.totalCompletedSessions}',
                              color: colors.successInk,
                            ),
                          ),
                          Expanded(
                            child: _MetricTile(
                              key: const Key('insights-missed-count'),
                              label: 'Sesi terlewat',
                              value: '${report.totalMissedSessions}',
                              color: colors.warningInk,
                            ),
                          ),
                          Expanded(
                            child: _MetricTile(
                              key: const Key('insights-active-days'),
                              label: 'Hari aktif (14 hr)',
                              value: '${report.activeDaysLast14}',
                              color: colors.primary,
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
                if (report.courseStats.isNotEmpty)
                  PaperCard(
                    key: const Key('insights-courses-card'),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        const SectionHeader(
                          title: 'Waktu fokus per mata kuliah',
                          subtitle:
                              'Distribusi durasi fokus aktual atau rencana dari sesi yang selesai.',
                        ),
                        for (final stat in report.courseStats) ...[
                          Padding(
                            padding: const EdgeInsets.only(bottom: 12),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.stretch,
                              children: [
                                Row(
                                  mainAxisAlignment:
                                      MainAxisAlignment.spaceBetween,
                                  children: [
                                    Expanded(
                                      child: Text(
                                        stat.courseLabel,
                                        style: text.bodyMedium?.copyWith(
                                          fontWeight: FontWeight.w700,
                                          color: colors.ink,
                                        ),
                                      ),
                                    ),
                                    const SizedBox(width: AppLayout.space8),
                                    Text(
                                      '${_formatMinutes(stat.focusMinutes)} (${stat.completedSessions} sesi)',
                                      style: text.bodySmall?.copyWith(
                                        color: colors.inkSecondary,
                                      ),
                                    ),
                                  ],
                                ),
                                const SizedBox(height: 6),
                                ClipRRect(
                                  borderRadius: BorderRadius.circular(999),
                                  child: LinearProgressIndicator(
                                    minHeight: 8,
                                    value: stat.focusMinutes / maxCourseMinutes,
                                    color: colors.primary,
                                    backgroundColor: colors.primarySoft,
                                  ),
                                ),
                                if (stat.realityFactor != null) ...[
                                  const SizedBox(height: 4),
                                  Text(
                                    'Reality Factor: ${stat.realityFactor!.toStringAsFixed(2)}x',
                                    style: text.bodySmall?.copyWith(
                                      color: colors.infoInk,
                                    ),
                                  ),
                                ],
                              ],
                            ),
                          ),
                        ],
                      ],
                    ),
                  ),
                if (report.overallCalibration case final cal?)
                  PaperCard(
                    key: const Key('insights-calibration-card'),
                    color: colors.infoBg,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Akurasi estimasi Anda (${cal.realityFactor.toStringAsFixed(2)}x)',
                          style: text.titleMedium?.copyWith(
                            fontWeight: FontWeight.w700,
                            color: colors.infoInk,
                          ),
                        ),
                        const SizedBox(height: AppLayout.space4),
                        Text(
                          _calibrationMessage(cal.realityFactor),
                          style: text.bodySmall?.copyWith(
                            color: colors.infoInk,
                          ),
                        ),
                        const SizedBox(height: AppLayout.space8),
                        Text(
                          'Dihitung dari ${cal.sampleCount} sampel sesi (${cal.totalActualMinutes} mnt aktual vs ${cal.totalReducedMinutes} mnt pengurangan estimasi).',
                          style: text.bodySmall?.copyWith(
                            color: colors.inkSecondary,
                          ),
                        ),
                      ],
                    ),
                  ),
              ],
            ],
          );
        },
      ),
    );
  }
}

class _MetricTile extends StatelessWidget {
  final String label;
  final String value;
  final Color color;
  const _MetricTile({
    super.key,
    required this.label,
    required this.value,
    required this.color,
  });

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          value,
          style: text.headlineSmall?.copyWith(
            color: color,
            fontWeight: FontWeight.w700,
          ),
        ),
        Text(label, style: text.bodySmall),
      ],
    );
  }
}
