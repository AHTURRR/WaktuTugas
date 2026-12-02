import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import '../../app/theme.dart';
import '../../planner/schedule_visualizer.dart';
import '../../state/planner_controller.dart';
import '../shared.dart';

/// Pemvisualisasi penjadwalan 14 hari WIB interaktif (kapasitas, sesi, dan tenggat).
class ScheduleVisualizerCard extends StatefulWidget {
  final PlannerController planner;
  final bool usePreview;

  const ScheduleVisualizerCard({
    super.key,
    required this.planner,
    this.usePreview = false,
  });

  @override
  State<ScheduleVisualizerCard> createState() => _ScheduleVisualizerCardState();
}

class _ScheduleVisualizerCardState extends State<ScheduleVisualizerCard> {
  int selectedDayIndex = 0;

  String _shortDay(DateTime d) => DateFormat('EEE', 'id_ID').format(d);
  String _dayNumber(DateTime d) => DateFormat('d', 'id_ID').format(d);
  String _fullDay(DateTime d) => DateFormat('EEEE, d MMM', 'id_ID').format(d);

  @override
  Widget build(BuildContext context) {
    final colors = AppColors.of(context);
    final text = Theme.of(context).textTheme;
    final model = buildScheduleTimeline(
      snapshot: widget.planner.snapshot,
      now: widget.planner.now,
      preview: widget.usePreview ? widget.planner.preview : null,
    );

    final safeIndex = selectedDayIndex.clamp(0, model.days.length - 1);
    final selectedDay = model.days[safeIndex];
    final sessionBlocks = selectedDay.blocks
        .where((b) => b.kind != TimelineBlockKind.freeWindow)
        .toList();
    final freeBlocks = selectedDay.blocks
        .where((b) => b.kind == TimelineBlockKind.freeWindow)
        .toList();

    return PaperCard(
      key: Key(
        widget.usePreview
            ? 'preview-schedule-visualizer'
            : 'schedule-visualizer',
      ),
      padding: const EdgeInsets.all(AppLayout.space16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(
                child: SectionHeader(
                  title: widget.usePreview
                      ? 'Visualisasi pratinjau 14 hari'
                      : 'Visualisasi jadwal 14 hari',
                  subtitle:
                      'Alokasi ${model.totalAllocatedMinutes} mnt dari ${model.totalAvailableMinutes} mnt kapasitas bersih.',
                ),
              ),
              const SizedBox(width: AppLayout.space8),
              StatusBadge(
                model.totalShortfallMinutes > 0
                    ? 'Kurang ${model.totalShortfallMinutes} mnt'
                    : '${(model.utilizationRatio * 100).round()}% terisi',
                tone: model.totalShortfallMinutes > 0
                    ? StatusTone.warning
                    : StatusTone.info,
                icon: model.totalShortfallMinutes > 0
                    ? 'imgAlertCircle'
                    : 'imgCalendar',
              ),
            ],
          ),
          const SizedBox(height: AppLayout.space12),

          // Bilah kapasitas responsif menggunakan LayoutBuilder (tanpa lebar tetap)
          Semantics(
            label:
                'Kapasitas terisi ${model.totalAllocatedMinutes} dari ${model.totalAvailableMinutes} menit, sisa luang ${model.totalFreeRemainingMinutes} menit',
            child: LayoutBuilder(
              builder: (context, constraints) {
                final maxW = constraints.maxWidth;
                final fillW = maxW * model.utilizationRatio;
                return Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Container(
                      height: 10,
                      decoration: BoxDecoration(
                        color: colors.surfaceMuted,
                        borderRadius: BorderRadius.circular(999),
                        border: Border.all(color: colors.border),
                      ),
                      alignment: AlignmentDirectional.centerStart,
                      child: AnimatedContainer(
                        duration: AppMotion.durationOf(context),
                        width: fillW,
                        height: 10,
                        decoration: BoxDecoration(
                          color: model.totalShortfallMinutes > 0
                              ? colors.warningInk
                              : colors.primary,
                          borderRadius: BorderRadius.circular(999),
                        ),
                      ),
                    ),
                    const SizedBox(height: AppLayout.space8),
                    Wrap(
                      spacing: AppLayout.space12,
                      runSpacing: AppLayout.space4,
                      children: [
                        _LegendChip(
                          color: colors.primary,
                          label: 'Terjadwal (${model.totalAllocatedMinutes} mnt)',
                        ),
                        _LegendChip(
                          color: colors.surfaceMuted,
                          borderColor: colors.outline,
                          label: 'Sisa luang (${model.totalFreeRemainingMinutes} mnt)',
                        ),
                        if (model.totalShortfallMinutes > 0)
                          _LegendChip(
                            color: colors.warningInk,
                            label: 'Kurang (${model.totalShortfallMinutes} mnt)',
                          ),
                      ],
                    ),
                  ],
                );
              },
            ),
          ),

          const SizedBox(height: AppLayout.space16),

          // Strip interaktif 14 hari kalender WIB (target sentuh >= 48dp)
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: [
                for (var i = 0; i < model.days.length; i++)
                  Padding(
                    padding: EdgeInsets.only(
                      right: i == model.days.length - 1 ? 0 : AppLayout.space8,
                    ),
                    child: _DayBarButton(
                      day: model.days[i],
                      dayLabel: _shortDay(model.days[i].dateWib),
                      dateNumber: _dayNumber(model.days[i].dateWib),
                      selected: i == safeIndex,
                      onTap: () => setState(() => selectedDayIndex = i),
                    ),
                  ),
              ],
            ),
          ),

          const SizedBox(height: AppLayout.space16),
          const Divider(height: 1),
          const SizedBox(height: AppLayout.space12),

          // Rincian linimasa hari terpilih
          Row(
            children: [
              Expanded(
                child: Text(
                  _fullDay(selectedDay.dateWib),
                  key: const Key('visualizer-selected-day'),
                  style: text.titleMedium?.copyWith(color: colors.ink),
                ),
              ),
              Text(
                '${selectedDay.allocatedMinutes}/${selectedDay.availableMinutes} mnt',
                style: AppTypography.time.copyWith(color: colors.inkSecondary),
              ),
            ],
          ),
          const SizedBox(height: AppLayout.space8),

          if (selectedDay.deadlines.isNotEmpty) ...[
            for (final task in selectedDay.deadlines)
              Container(
                margin: const EdgeInsets.only(bottom: AppLayout.space8),
                padding: const EdgeInsets.symmetric(
                  horizontal: AppLayout.space12,
                  vertical: AppLayout.space8,
                ),
                decoration: BoxDecoration(
                  color: colors.warningBg,
                  borderRadius: BorderRadius.circular(AppLayout.controlRadius),
                  border: Border.all(
                    color: colors.warningInk.withValues(alpha: 0.35),
                  ),
                ),
                child: Row(
                  children: [
                    DesignIcon(
                      'imgAlertCircle',
                      size: 16,
                      color: colors.warningInk,
                    ),
                    const SizedBox(width: AppLayout.space8),
                    Expanded(
                      child: Text(
                        'Tenggat · ${task.title} (${clockLabel(task.deadlineAt)} WIB)',
                        style: text.bodySmall?.copyWith(
                          fontWeight: FontWeight.w700,
                          color: colors.warningInk,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
          ],

          if (sessionBlocks.isEmpty && freeBlocks.isEmpty)
            Text(
              'Tidak ada rentang waktu belajar atau sesi pada hari ini.',
              key: const Key('visualizer-day-empty'),
              style: text.bodySmall?.copyWith(color: colors.inkSecondary),
            )
          else ...[
            for (final block in sessionBlocks)
              _TimelineBlockTile(
                block: block,
                onTap: block.sessionId == null
                    ? null
                    : () {
                        if (GoRouter.maybeOf(context) != null) {
                          context.push('/session/${block.sessionId}');
                        }
                      },
              ),
            if (freeBlocks.isNotEmpty)
              Padding(
                padding: const EdgeInsets.only(top: AppLayout.space4),
                child: Text(
                  'Slot luang bersih: ${freeBlocks.map((b) => '${clockLabel(b.startsAt)}–${clockLabel(b.endsAt)}').join(', ')} WIB',
                  style: text.bodySmall?.copyWith(color: colors.inkMuted),
                ),
              ),
          ],
        ],
      ),
    );
  }
}

class _DayBarButton extends StatelessWidget {
  final DayTimelineSummary day;
  final String dayLabel;
  final String dateNumber;
  final bool selected;
  final VoidCallback onTap;

  const _DayBarButton({
    required this.day,
    required this.dayLabel,
    required this.dateNumber,
    required this.selected,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final colors = AppColors.of(context);
    final text = Theme.of(context).textTheme;
    final hasDeadline = day.deadlines.isNotEmpty;
    final hasCapacity = day.availableMinutes > 0;

    return Semantics(
      button: true,
      selected: selected,
      label:
          '$dayLabel $dateNumber, terjadwal ${day.allocatedMinutes} dari ${day.availableMinutes} menit${hasDeadline ? ', ada tenggat tugas' : ''}',
      child: Material(
        color: selected ? colors.primarySoft : colors.surface,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(AppLayout.controlRadius),
          side: BorderSide(
            color: selected ? colors.primary : colors.border,
            width: selected ? 1.5 : 1,
          ),
        ),
        child: InkWell(
          key: Key('visualizer-day-${day.dateKey}'),
          onTap: onTap,
          borderRadius: BorderRadius.circular(AppLayout.controlRadius),
          child: ConstrainedBox(
            constraints: const BoxConstraints(
              minWidth: 56,
              minHeight: 84,
            ),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 8),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(
                    dayLabel,
                    style: text.labelSmall?.copyWith(
                      color: selected
                          ? colors.onPrimarySoft
                          : colors.inkSecondary,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  Text(
                    dateNumber,
                    style: text.titleSmall?.copyWith(
                      color: selected ? colors.onPrimarySoft : colors.ink,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  const SizedBox(height: 6),
                  // Bar beban vertikal mini
                  Container(
                    width: 10,
                    height: 24,
                    alignment: Alignment.bottomCenter,
                    decoration: BoxDecoration(
                      color: hasCapacity
                          ? colors.surfaceMuted
                          : colors.border.withValues(alpha: 0.4),
                      borderRadius: BorderRadius.circular(4),
                    ),
                    child: FractionallySizedBox(
                      heightFactor: day.utilizationRatio,
                      widthFactor: 1,
                      child: DecoratedBox(
                        decoration: BoxDecoration(
                          color: hasDeadline
                              ? colors.warningInk
                              : colors.primary,
                          borderRadius: BorderRadius.circular(4),
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(height: 4),
                  Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      if (hasDeadline)
                        DesignIcon(
                          'imgAlertCircle',
                          size: 11,
                          color: colors.warningInk,
                        )
                      else
                        Text(
                          '${day.sessionCount}s',
                          style: text.labelSmall?.copyWith(
                            fontSize: 10,
                            color: colors.inkMuted,
                          ),
                        ),
                    ],
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _TimelineBlockTile extends StatelessWidget {
  final TimelineBlock block;
  final VoidCallback? onTap;

  const _TimelineBlockTile({required this.block, this.onTap});

  @override
  Widget build(BuildContext context) {
    final colors = AppColors.of(context);
    final text = Theme.of(context).textTheme;

    final (bg, fg, statusText, icon) = switch (block.kind) {
      TimelineBlockKind.completedSession => (
        colors.successBg,
        colors.successInk,
        'Selesai',
        'imgCheckCircle',
      ),
      TimelineBlockKind.missedSession => (
        colors.dangerBg,
        colors.dangerInk,
        'Terlewat',
        'imgAlertCircle',
      ),
      TimelineBlockKind.proposedSession => (
        colors.infoBg,
        colors.infoInk,
        'Pratinjau',
        'imgCalendar',
      ),
      _ => (colors.primarySoft, colors.onPrimarySoft, 'Terjadwal', 'imgClock'),
    };

    return Padding(
      padding: const EdgeInsets.only(bottom: AppLayout.space8),
      child: Material(
        color: bg,
        borderRadius: BorderRadius.circular(AppLayout.controlRadius),
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(AppLayout.controlRadius),
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: AppLayout.control),
            child: Padding(
              padding: const EdgeInsets.symmetric(
                horizontal: AppLayout.space12,
                vertical: AppLayout.space8,
              ),
              child: Row(
                children: [
                  DesignIcon(icon, size: 16, color: fg),
                  const SizedBox(width: AppLayout.space8),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          block.label,
                          style: text.bodyMedium?.copyWith(
                            fontWeight: FontWeight.w700,
                            color: colors.ink,
                          ),
                        ),
                        Text(
                          '${clockLabel(block.startsAt)}–${clockLabel(block.endsAt)} WIB · ${block.minutes} mnt · $statusText',
                          style: text.bodySmall?.copyWith(color: fg),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _LegendChip extends StatelessWidget {
  final Color color;
  final Color? borderColor;
  final String label;

  const _LegendChip({
    required this.color,
    this.borderColor,
    required this.label,
  });

  @override
  Widget build(BuildContext context) {
    final colors = AppColors.of(context);
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: 10,
          height: 10,
          decoration: BoxDecoration(
            color: color,
            borderRadius: BorderRadius.circular(3),
            border: borderColor == null ? null : Border.all(color: borderColor!),
          ),
        ),
        const SizedBox(width: 6),
        Flexible(
          child: Text(
            label,
            style: Theme.of(
              context,
            ).textTheme.bodySmall?.copyWith(color: colors.inkSecondary),
          ),
        ),
      ],
    );
  }
}
