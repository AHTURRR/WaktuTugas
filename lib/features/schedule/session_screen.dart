import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import '../../app/theme.dart';
import '../../data/offline_progress_draft_storage.dart';
import '../../data/session_timer_service.dart';
import '../../planner/models.dart';
import '../../state/planner_controller.dart';
import '../shared.dart';
import 'suggest_time_screen.dart';

class SessionScreen extends StatefulWidget {
  final PlannerController planner;
  final String sessionId;
  const SessionScreen({
    super.key,
    required this.planner,
    required this.sessionId,
  });
  @override
  State<SessionScreen> createState() => _SessionScreenState();
}

class _SessionScreenState extends State<SessionScreen>
    with WidgetsBindingObserver {
  final form = GlobalKey<FormState>();
  final remaining = TextEditingController();
  final handoffController = TextEditingController();
  bool recording = false;
  bool timerBusy = false;
  TimerRhythm rhythm = TimerRhythm.free;
  Duration? recordedFocusDuration;
  final Set<String> committedSubtaskIds = <String>{};
  final Set<String> completedSubtaskIds = <String>{};
  Timer? _ticker;
  late int revision;
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    revision = widget.planner.snapshot.revision;
    final session = widget.planner.sessionById(widget.sessionId);
    final existingDraft = widget.planner.offlineDraftForSession(
      widget.sessionId,
    );
    if (existingDraft != null) {
      if (existingDraft.remainingAfter != null) {
        remaining.text = existingDraft.remainingAfter.toString();
      }
      if (existingDraft.handoffNote != null) {
        handoffController.text = existingDraft.handoffNote!;
      }
      completedSubtaskIds.addAll(existingDraft.completedSubtaskIds);
    } else if (session != null) {
      remaining.text =
          widget.planner
              .taskById(session.taskId)
              ?.remainingMinutes
              .toString() ??
          '0';
    }
    _ticker = Timer.periodic(const Duration(seconds: 1), (_) {
      if (!mounted) return;
      if (widget.planner.isTimerActiveForSession(widget.sessionId) &&
          (widget.planner.activeSessionTimer?.isRunning ?? false)) {
        setState(() {});
      }
    });
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed && mounted) {
      setState(() {});
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _ticker?.cancel();
    remaining.dispose();
    handoffController.dispose();
    super.dispose();
  }

  String _formatClock(Duration d) {
    final total = d.inSeconds < 0 ? 0 : d.inSeconds;
    final hours = total ~/ 3600;
    final minutes = (total % 3600) ~/ 60;
    final seconds = total % 60;
    final mm = minutes.toString().padLeft(2, '0');
    final ss = seconds.toString().padLeft(2, '0');
    if (hours > 0) {
      return '${hours.toString().padLeft(2, '0')}:$mm:$ss';
    }
    return '$mm:$ss';
  }

  String _formatFocusDuration(Duration d) {
    final total = d.inSeconds < 0 ? 0 : d.inSeconds;
    final minutes = total ~/ 60;
    final seconds = total % 60;
    if (minutes == 0) return '$seconds detik';
    if (seconds == 0) return '$minutes menit';
    return '$minutes menit $seconds detik';
  }

  Future<void> _startTimer() async {
    if (timerBusy) return;
    setState(() => timerBusy = true);
    await widget.planner.startSessionTimer(widget.sessionId);
    if (mounted) setState(() => timerBusy = false);
  }

  Future<void> _pauseTimer() async {
    if (timerBusy) return;
    setState(() => timerBusy = true);
    await widget.planner.pauseSessionTimer(widget.sessionId);
    if (mounted) setState(() => timerBusy = false);
  }

  Future<void> _resumeTimer() async {
    if (timerBusy) return;
    setState(() => timerBusy = true);
    await widget.planner.resumeSessionTimer(widget.sessionId);
    if (mounted) setState(() => timerBusy = false);
  }

  Future<void> _finishTimer() async {
    if (timerBusy) return;
    setState(() => timerBusy = true);
    final duration = await widget.planner.finishSessionTimer(widget.sessionId);
    if (mounted) {
      setState(() {
        timerBusy = false;
        recordedFocusDuration = duration;
        recording = true;
      });
    }
  }

  Future<void> save(SessionStatus status) async {
    if (status == SessionStatus.completed && !form.currentState!.validate()) {
      return;
    }
    final measuredMinutes = recordedFocusDuration == null
        ? null
        : (recordedFocusDuration!.inSeconds / 60).round();
    final handoff = handoffController.text.trim().isEmpty
        ? null
        : handoffController.text.trim();

    if (widget.planner.isOfflineSnapshot) {
      final ok = await widget.planner.saveOfflineProgressDraft(
        OfflineProgressDraft(
          sessionId: widget.sessionId,
          status: status,
          remainingAfter: status == SessionStatus.completed
              ? int.parse(remaining.text)
              : null,
          handoffNote: status == SessionStatus.completed ? handoff : null,
          measuredFocusMinutes: status == SessionStatus.completed
              ? measuredMinutes
              : null,
          completedSubtaskIds: status == SessionStatus.completed
              ? completedSubtaskIds.toList()
              : const [],
          savedAtUtc: widget.planner.now,
        ),
      );
      if (ok && mounted) {
        setState(() => recording = false);
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text(
              'Draf progres luring tersimpan. Kirim saat perangkat kembali daring.',
            ),
          ),
        );
      }
      return;
    }

    if (status == SessionStatus.completed && completedSubtaskIds.isNotEmpty) {
      final session = widget.planner.sessionById(widget.sessionId);
      final task = session == null
          ? null
          : widget.planner.taskById(session.taskId);
      if (task != null) {
        for (final sub in task.subtasks) {
          if (completedSubtaskIds.contains(sub.id) && !sub.isCompleted) {
            final subOk = await widget.planner.saveSubtask(
              taskId: task.id,
              subtaskId: sub.id,
              title: sub.title,
              isCompleted: true,
              expectedRevision: revision,
            );
            if (!subOk) return;
            revision = widget.planner.snapshot.revision;
          }
        }
      }
    }
    final ok = await widget.planner.recordProgress(
      widget.sessionId,
      status,
      status == SessionStatus.completed ? int.parse(remaining.text) : null,
      expectedRevision: revision,
      handoffNote: status == SessionStatus.completed ? handoff : null,
      measuredFocusMinutes: measuredMinutes,
    );
    if (ok && mounted) {
      if (GoRouter.maybeOf(context) != null) {
        context.pop();
      } else {
        Navigator.of(context).maybePop();
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final colors = AppColors.of(context);
    return Scaffold(
      appBar: AppBar(title: Text(recording ? 'Catat progres' : 'Detail sesi')),
      body: ListenableBuilder(
        listenable: widget.planner,
        builder: (context, _) {
          final p = widget.planner, s = p.sessionById(widget.sessionId);
          if (s == null) {
            return const Center(child: Text('Sesi tidak ditemukan.'));
          }
          final task = p.taskById(s.taskId);
          final canClose =
              s.status == SessionStatus.planned && !s.startsAt.isAfter(p.now);
          final locked = p.isPending || p.isOfflineSnapshot;
          final offline = p.isOfflineSnapshot;
          final existingDraft = p.offlineDraftForSession(widget.sessionId);
          final lastHandoff = task == null
              ? null
              : p.latestHandoffNoteForTask(task.id);
          final hasContext =
              task != null &&
              (task.notes != null ||
                  task.referenceUrl != null ||
                  lastHandoff != null);

          return Form(
            key: form,
            child: PageContent(
              actions: recording && canClose
                  ? FormActions(
                      label: p.isPending
                          ? 'Menyimpan…'
                          : offline
                          ? 'Simpan draf luring'
                          : 'Simpan progres',
                      onSave: p.isPending
                          ? null
                          : () => save(SessionStatus.completed),
                      onCancel: p.isPending
                          ? null
                          : () => setState(() => recording = false),
                    )
                  : s.status == SessionStatus.planned
                  ? Column(
                      mainAxisSize: MainAxisSize.min,
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        AppButton(
                          label: offline
                              ? 'Catat draf luring'
                              : 'Selesai dikerjakan',
                          icon: 'imgCheck',
                          onPressed: !canClose || p.isPending
                              ? null
                              : () => setState(() => recording = true),
                        ),
                        const SizedBox(height: 10),
                        AppButton(
                          label: 'Tandai terlewat',
                          icon: 'imgSkipForward',
                          secondary: true,
                          onPressed: !canClose || locked
                              ? null
                              : () => save(SessionStatus.missed),
                        ),
                        const SizedBox(height: AppLayout.space12),
                      ],
                    )
                  : null,
              children: [
                if (recording && canClose)
                  SectionHeader(
                    title: task?.title ?? s.taskId,
                    subtitle:
                        '${clockLabel(s.startsAt)} \u2013 ${clockLabel(s.endsAt)} WIB',
                  )
                else
                  FocusPanel(
                    eyebrow: recording ? 'PROGRES SESI' : 'SESI FOKUS',
                    icon: 'imgCheckSquare',
                    title: task?.title ?? s.taskId,
                    description: task?.course,
                  ),
                if (existingDraft != null && s.status == SessionStatus.planned)
                  PaperCard(
                    key: const Key('offline-draft-banner'),
                    color: colors.warningBg,
                    borderColor: colors.warningInk.withValues(alpha: 0.4),
                    padding: const EdgeInsets.all(AppLayout.space12),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Text(
                          'Draf progres luring tersimpan',
                          style: Theme.of(context).textTheme.labelLarge
                              ?.copyWith(
                                fontWeight: FontWeight.w700,
                                color: colors.warningInk,
                              ),
                        ),
                        const SizedBox(height: AppLayout.space4),
                        Text(
                          existingDraft.status == SessionStatus.completed
                              ? 'Sisa aktual: ${existingDraft.remainingAfter} menit${existingDraft.handoffNote != null ? ' · Catatan: ${existingDraft.handoffNote}' : ''}. Belum tersinkron ke server.'
                              : 'Status draf: terlewat. Belum tersinkron ke server.',
                          style: Theme.of(context).textTheme.bodySmall
                              ?.copyWith(color: colors.warningInk),
                        ),
                        const SizedBox(height: AppLayout.space8),
                        Wrap(
                          spacing: AppLayout.space8,
                          runSpacing: AppLayout.space4,
                          alignment: WrapAlignment.end,
                          children: [
                            TextButton(
                              key: const Key('discard-offline-draft-btn'),
                              onPressed: p.isPending
                                  ? null
                                  : () => p.discardOfflineProgressDraft(
                                      widget.sessionId,
                                    ),
                              child: const Text('Hapus draf'),
                            ),
                            if (!offline)
                              AppButton(
                                label: 'Kirim draf progres',
                                icon: 'imgCheck',
                                onPressed: p.isPending
                                    ? null
                                    : () async {
                                        final ok = await p
                                            .submitOfflineProgressDraft(
                                              widget.sessionId,
                                            );
                                        if (ok && context.mounted) {
                                          if (GoRouter.maybeOf(context) !=
                                              null) {
                                            context.pop();
                                          } else {
                                            Navigator.of(context).maybePop();
                                          }
                                        }
                                      },
                              ),
                          ],
                        ),
                      ],
                    ),
                  ),
                if (!recording && hasContext)
                  PaperCard(
                    key: const Key('session-context-card'),
                    color: colors.infoBg,
                    padding: const EdgeInsets.all(AppLayout.space16),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Konteks & titik lanjut',
                          style: Theme.of(context).textTheme.labelLarge
                              ?.copyWith(
                                fontWeight: FontWeight.w700,
                                color: colors.infoInk,
                              ),
                        ),
                        if (lastHandoff != null) ...[
                          const SizedBox(height: AppLayout.space8),
                          Text(
                            'Terakhir sampai: $lastHandoff',
                            key: const Key('session-last-handoff'),
                            style: Theme.of(context).textTheme.bodyMedium
                                ?.copyWith(
                                  fontWeight: FontWeight.w600,
                                  color: colors.ink,
                                ),
                          ),
                        ],
                        if (task.notes != null) ...[
                          const SizedBox(height: AppLayout.space8),
                          Text(
                            task.notes!,
                            key: const Key('session-task-notes'),
                            style: Theme.of(context).textTheme.bodySmall
                                ?.copyWith(color: colors.inkSecondary),
                          ),
                        ],
                        if (task.referenceUrl != null) ...[
                          const SizedBox(height: AppLayout.space8),
                          Row(
                            children: [
                              Expanded(
                                child: Text(
                                  task.referenceUrl!,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: Theme.of(context).textTheme.bodySmall
                                      ?.copyWith(color: colors.infoInk),
                                ),
                              ),
                              TextButton.icon(
                                key: const Key('session-copy-link-btn'),
                                onPressed: () async {
                                  await Clipboard.setData(
                                    ClipboardData(text: task.referenceUrl!),
                                  );
                                  if (!context.mounted) return;
                                  ScaffoldMessenger.of(context).showSnackBar(
                                    const SnackBar(
                                      content: Text('Tautan disalin.'),
                                    ),
                                  );
                                },
                                icon: const Icon(Icons.copy, size: 16),
                                label: const Text('Salin tautan'),
                              ),
                            ],
                          ),
                        ],
                      ],
                    ),
                  ),
                if (!recording)
                  PaperCard(
                    padding: const EdgeInsets.all(16),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            StatusBadge(
                              statusLabel(s.status),
                              tone: sessionTone(s.status),
                              icon: s.status == SessionStatus.completed
                                  ? 'imgCheckCircle'
                                  : s.status == SessionStatus.missed
                                  ? 'imgAlertCircle'
                                  : 'imgClock',
                            ),
                          ],
                        ),
                        const SizedBox(height: 14),
                        Text(
                          dateLabel(s.startsAt),
                          style: Theme.of(context).textTheme.bodyLarge
                              ?.copyWith(
                                fontWeight: FontWeight.w600,
                                color: colors.inkSecondary,
                              ),
                        ),
                        const SizedBox(height: AppLayout.space4),
                        Text(
                          '${clockLabel(s.startsAt)}–${clockLabel(s.endsAt)} WIB',
                          style: Theme.of(context).textTheme.headlineMedium,
                        ),
                        const Padding(
                          padding: EdgeInsets.symmetric(vertical: 12),
                          child: Divider(height: 1),
                        ),
                        Row(
                          children: [
                            DesignIcon(
                              'imgClock',
                              size: 16,
                              color: colors.primary,
                            ),
                            const SizedBox(width: AppLayout.space8),
                            Expanded(
                              child: Text(
                                'Durasi rencana · ${s.endsAt.difference(s.startsAt).inMinutes} menit',
                                style: Theme.of(context).textTheme.bodyMedium
                                    ?.copyWith(
                                      fontWeight: FontWeight.w600,
                                      color: colors.ink,
                                    ),
                              ),
                            ),
                          ],
                        ),
                        if (task != null) ...[
                          const SizedBox(height: AppLayout.space8),
                          Row(
                            children: [
                              DesignIcon(
                                'imgCalendar',
                                size: 16,
                                color: colors.inkMuted,
                              ),
                              const SizedBox(width: AppLayout.space8),
                              Expanded(
                                child: Text(
                                  'Tenggat tugas · ${dateTimeLabel(task.deadlineAt)}',
                                  style: Theme.of(context).textTheme.bodyMedium
                                      ?.copyWith(color: colors.inkSecondary),
                                ),
                              ),
                            ],
                          ),
                        ],
                      ],
                    ),
                  ),
                if (!recording && s.status == SessionStatus.planned)
                  Builder(
                    builder: (context) {
                      final isThisActive = p.isTimerActiveForSession(
                        widget.sessionId,
                      );
                      final isRunning =
                          isThisActive &&
                          (p.activeSessionTimer?.isRunning ?? false);
                      final hasOther = p.hasOtherActiveTimer(widget.sessionId);
                      final elapsed = isThisActive
                          ? p.sessionTimerElapsed(widget.sessionId)
                          : Duration.zero;
                      final phase = computeRhythmPhase(elapsed, rhythm);
                      return PaperCard(
                        padding: const EdgeInsets.all(16),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                const Expanded(
                                  child: SectionHeader(title: 'Timer fokus'),
                                ),
                                const SizedBox(width: AppLayout.space8),
                                StatusBadge(
                                  isRunning
                                      ? 'Berjalan'
                                      : isThisActive
                                      ? 'Dijeda'
                                      : 'Siap',
                                  tone: isRunning
                                      ? StatusTone.success
                                      : isThisActive
                                      ? StatusTone.warning
                                      : StatusTone.neutral,
                                  icon: 'imgClock',
                                ),
                              ],
                            ),
                            const SizedBox(height: AppLayout.space4),
                            Wrap(
                              spacing: AppLayout.space8,
                              runSpacing: AppLayout.space4,
                              children: [
                                for (final mode in TimerRhythm.values)
                                  ChoiceChip(
                                    key: Key('timer-rhythm-${mode.name}'),
                                    label: Text(mode.label),
                                    selected: rhythm == mode,
                                    onSelected: (_) =>
                                        setState(() => rhythm = mode),
                                  ),
                              ],
                            ),
                            const SizedBox(height: AppLayout.space12),
                            Text(
                              _formatClock(elapsed),
                              key: const Key('session-timer-display'),
                              style: Theme.of(context).textTheme.headlineMedium
                                  ?.copyWith(fontWeight: FontWeight.w700),
                            ),
                            if (rhythm != TimerRhythm.free) ...[
                              const SizedBox(height: AppLayout.space8),
                              Container(
                                key: const Key('timer-rhythm-phase'),
                                padding: const EdgeInsets.all(10),
                                decoration: BoxDecoration(
                                  color: phase.isBreak
                                      ? colors.successBg
                                      : colors.primarySoft,
                                  borderRadius: BorderRadius.circular(10),
                                ),
                                child: Column(
                                  crossAxisAlignment:
                                      CrossAxisAlignment.stretch,
                                  children: [
                                    Text(
                                      '${phase.phaseLabel} · sisa ${_formatClock(phase.remainingInPhase)}',
                                      style: Theme.of(context)
                                          .textTheme
                                          .bodySmall
                                          ?.copyWith(
                                            fontWeight: FontWeight.w700,
                                            color: phase.isBreak
                                                ? colors.successInk
                                                : colors.onPrimarySoft,
                                          ),
                                    ),
                                    const SizedBox(height: 6),
                                    LinearProgressIndicator(
                                      value: phase.phaseProgress,
                                      color: phase.isBreak
                                          ? colors.successInk
                                          : colors.primary,
                                    ),
                                  ],
                                ),
                              ),
                            ],
                            if (!canClose) ...[
                              const SizedBox(height: AppLayout.space8),
                              Text(
                                'Timer dapat dimulai saat sesi sudah masuk waktunya.',
                                style: Theme.of(context).textTheme.bodySmall
                                    ?.copyWith(color: colors.inkSecondary),
                              ),
                            ],
                            if (offline && canClose) ...[
                              const SizedBox(height: AppLayout.space8),
                              Text(
                                'Mode luring aktif: timer tetap berjalan dan progres bisa disimpan sebagai draf lokal.',
                                style: Theme.of(context).textTheme.bodySmall
                                    ?.copyWith(color: colors.warningInk),
                              ),
                            ],
                            if (hasOther) ...[
                              const SizedBox(height: AppLayout.space12),
                              Notice(
                                title: 'Timer aktif di sesi lain',
                                message:
                                    'Satu akun hanya dapat menjalankan satu timer aktif. Selesaikan timer pada sesi lain terlebih dahulu.',
                                color: colors.warningBg,
                              ),
                            ] else ...[
                              const SizedBox(height: AppLayout.space12),
                              Wrap(
                                spacing: AppLayout.space8,
                                runSpacing: AppLayout.space8,
                                children: [
                                  if (!isThisActive)
                                    AppButton(
                                      label: 'Mulai',
                                      icon: 'imgClock',
                                      onPressed:
                                          !canClose || p.isPending || timerBusy
                                          ? null
                                          : _startTimer,
                                    )
                                  else if (isRunning) ...[
                                    AppButton(
                                      label: 'Jeda',
                                      secondary: true,
                                      onPressed: timerBusy ? null : _pauseTimer,
                                    ),
                                    AppButton(
                                      label: 'Selesai',
                                      icon: 'imgCheck',
                                      onPressed:
                                          !canClose || p.isPending || timerBusy
                                          ? null
                                          : _finishTimer,
                                    ),
                                  ] else ...[
                                    AppButton(
                                      label: 'Lanjutkan',
                                      icon: 'imgClock',
                                      onPressed: timerBusy
                                          ? null
                                          : _resumeTimer,
                                    ),
                                    AppButton(
                                      label: 'Selesai',
                                      icon: 'imgCheck',
                                      onPressed:
                                          !canClose || p.isPending || timerBusy
                                          ? null
                                          : _finishTimer,
                                    ),
                                  ],
                                ],
                              ),
                              if (task != null &&
                                  task.subtasks.any((sub) => !sub.isCompleted)) ...[
                                const SizedBox(height: AppLayout.space12),
                                const Divider(height: 1),
                                const SizedBox(height: AppLayout.space8),
                                Text(
                                  'Kontrak fokus · target subtugas sesi ini',
                                  style: Theme.of(context).textTheme.bodySmall
                                      ?.copyWith(
                                        fontWeight: FontWeight.w700,
                                        color: colors.inkSecondary,
                                      ),
                                ),
                                const SizedBox(height: AppLayout.space4),
                                Material(
                                  type: MaterialType.transparency,
                                  child: Column(
                                    children: [
                                      for (final sub in task.subtasks.where(
                                        (st) => !st.isCompleted,
                                      ))
                                        CheckboxListTile(
                                          key: Key('commit-subtask-${sub.id}'),
                                          contentPadding: EdgeInsets.zero,
                                          dense: true,
                                          controlAffinity:
                                              ListTileControlAffinity.leading,
                                          title: Text(sub.title),
                                          value: committedSubtaskIds.contains(
                                            sub.id,
                                          ),
                                          onChanged: p.isPending
                                              ? null
                                              : (checked) => setState(() {
                                                  if (checked == true) {
                                                    committedSubtaskIds.add(
                                                      sub.id,
                                                    );
                                                  } else {
                                                    committedSubtaskIds.remove(
                                                      sub.id,
                                                    );
                                                  }
                                                }),
                                        ),
                                    ],
                                  ),
                                ),
                              ],
                            ],
                          ],
                        ),
                      );
                    },
                  ),
                if (s.status != SessionStatus.planned) ...[
                  Notice(
                    title: 'Hanya baca · sesi sudah ditutup',
                    message: switch (s.status) {
                      SessionStatus.completed =>
                        'Progres tersimpan. Sisa saat penutupan: ${s.remainingAfter} menit.${s.handoffNote != null ? '\nCatatan lanjut: ${s.handoffNote}' : ''}',
                      SessionStatus.missed =>
                        'Sesi terlewat. Sisa tugas tidak dikurangi otomatis.',
                      _ =>
                        'Sesi dibatalkan saat rencana diganti. Tidak ada progres yang dicatat.',
                    },
                  ),
                  PaperCard(
                    color: colors.surfaceMuted,
                    padding: const EdgeInsets.all(14),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Sisa pekerjaan saat ini',
                          style: Theme.of(context).textTheme.bodySmall
                              ?.copyWith(
                                fontWeight: FontWeight.w600,
                                color: colors.inkMuted,
                              ),
                        ),
                        const SizedBox(height: AppLayout.space4),
                        Text(
                          '${task?.remainingMinutes ?? 0} menit tersisa',
                          style: Theme.of(context).textTheme.titleLarge,
                        ),
                        const SizedBox(height: 6),
                        Text(
                          'Status akhir sesi tidak dapat diubah dari tampilan ini.',
                          style: Theme.of(context).textTheme.bodySmall
                              ?.copyWith(color: colors.inkSecondary),
                        ),
                      ],
                    ),
                  ),
                  if (s.status == SessionStatus.missed &&
                      task != null &&
                      task.remainingMinutes > 0)
                    PaperCard(
                      key: const Key('session-missed-recovery'),
                      color: colors.infoBg,
                      padding: const EdgeInsets.all(AppLayout.space16),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          SectionHeader(
                            title: 'Pulihkan rencana',
                            subtitle:
                                'Sebar ulang sisa ${task.remainingMinutes} menit ke slot tersisa atau cari waktu pengganti.',
                          ),
                          const SizedBox(height: AppLayout.space12),
                          Wrap(
                            spacing: AppLayout.space8,
                            runSpacing: AppLayout.space8,
                            children: [
                              OutlinedButton.icon(
                                onPressed: locked || p.hasStartedPlanned
                                    ? null
                                    : () async {
                                        final ok = await p.generatePreview();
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
                                              planner: p,
                                              task: task,
                                              unallocatedMinutes: s.endsAt
                                                  .difference(s.startsAt)
                                                  .inMinutes,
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
                    ),
                ] else if (recording && canClose) ...[
                  PaperCard(
                    padding: const EdgeInsets.all(16),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 12,
                            vertical: 8,
                          ),
                          decoration: BoxDecoration(
                            color: colors.surfaceMuted,
                            borderRadius: BorderRadius.circular(10),
                          ),
                          child: Text(
                            'Sisa sebelum sesi · ${task?.remainingMinutes ?? 0} menit',
                            style: Theme.of(context).textTheme.bodyMedium
                                ?.copyWith(
                                  fontWeight: FontWeight.w600,
                                  color: colors.ink,
                                ),
                          ),
                        ),
                        if (recordedFocusDuration != null) ...[
                          const SizedBox(height: AppLayout.space8),
                          Container(
                            key: const Key('recorded-focus-duration'),
                            padding: const EdgeInsets.symmetric(
                              horizontal: 12,
                              vertical: 8,
                            ),
                            decoration: BoxDecoration(
                              color: colors.primarySoft,
                              borderRadius: BorderRadius.circular(10),
                            ),
                            child: Text(
                              'Durasi fokus · ${_formatFocusDuration(recordedFocusDuration!)}',
                              style: Theme.of(context).textTheme.bodyMedium
                                  ?.copyWith(
                                    fontWeight: FontWeight.w600,
                                    color: colors.onPrimarySoft,
                                  ),
                            ),
                          ),
                        ],
                        const SizedBox(height: AppLayout.space16),
                        if (task != null &&
                            committedSubtaskIds.isNotEmpty &&
                            task.subtasks.any(
                              (st) =>
                                  !st.isCompleted &&
                                  committedSubtaskIds.contains(st.id),
                            )) ...[
                          Builder(
                            builder: (context) {
                              final incomplete = task.subtasks
                                  .where((st) => !st.isCompleted)
                                  .toList();
                              final committed = incomplete
                                  .where(
                                    (st) => committedSubtaskIds.contains(st.id),
                                  )
                                  .toList();
                              final newlyDone = committed
                                  .where(
                                    (st) => completedSubtaskIds.contains(st.id),
                                  )
                                  .length;
                              final remainingAfterRatio =
                                  incomplete.isEmpty || newlyDone == 0
                                  ? null
                                  : ((task.remainingMinutes *
                                                (incomplete.length -
                                                    newlyDone)) /
                                            incomplete.length)
                                        .round();
                              return Container(
                                key: const Key('subtask-commitment-review'),
                                margin: const EdgeInsets.only(
                                  bottom: AppLayout.space16,
                                ),
                                padding: const EdgeInsets.all(12),
                                decoration: BoxDecoration(
                                  color: colors.surfaceMuted,
                                  borderRadius: BorderRadius.circular(10),
                                ),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      'Konfirmasi target subtugas',
                                      style: Theme.of(context)
                                          .textTheme
                                          .labelLarge
                                          ?.copyWith(
                                            fontWeight: FontWeight.w700,
                                            color: colors.ink,
                                          ),
                                    ),
                                    Material(
                                      type: MaterialType.transparency,
                                      child: Column(
                                        children: [
                                          for (final sub in committed)
                                            CheckboxListTile(
                                              key: Key(
                                                'confirm-subtask-${sub.id}',
                                              ),
                                              contentPadding: EdgeInsets.zero,
                                              dense: true,
                                              controlAffinity:
                                                  ListTileControlAffinity
                                                      .leading,
                                              title: Text(sub.title),
                                              value: completedSubtaskIds
                                                  .contains(sub.id),
                                              onChanged: p.isPending
                                                  ? null
                                                  : (checked) => setState(() {
                                                      if (checked == true) {
                                                        completedSubtaskIds.add(
                                                          sub.id,
                                                        );
                                                      } else {
                                                        completedSubtaskIds
                                                            .remove(sub.id);
                                                      }
                                                    }),
                                            ),
                                        ],
                                      ),
                                    ),
                                    if (remainingAfterRatio != null)
                                      Align(
                                        alignment:
                                            AlignmentDirectional.centerEnd,
                                        child: TextButton(
                                          key: const Key(
                                            'apply-proportional-remaining',
                                          ),
                                          onPressed: p.isPending
                                              ? null
                                              : () => setState(() {
                                                  remaining.text =
                                                      '$remainingAfterRatio';
                                                }),
                                          child: Text(
                                            'Pakai saran sisa ($remainingAfterRatio mnt)',
                                          ),
                                        ),
                                      ),
                                  ],
                                ),
                              );
                            },
                          ),
                        ],
                        const SectionHeader(
                          title: 'Berapa menit yang masih dibutuhkan?',
                        ),
                        TextFormField(
                          key: const Key('remaining-after'),
                          controller: remaining,
                          enabled: !p.isPending,
                          keyboardType: TextInputType.number,
                          decoration: const InputDecoration(
                            labelText: 'Sisa aktual (menit) *',
                            helperText:
                                'Bilangan bulat ≥ 0. Boleh lebih besar dari sisa sebelumnya.',
                          ),
                          validator: (v) {
                            final n = int.tryParse(v ?? '');
                            return n == null || n < 0
                                ? 'Masukkan menit bulat nonnegatif.'
                                : null;
                          },
                        ),
                        const SizedBox(height: AppLayout.space16),
                        TextFormField(
                          key: const Key('handoff-note-field'),
                          controller: handoffController,
                          enabled: !p.isPending,
                          maxLength: 500,
                          minLines: 2,
                          maxLines: 3,
                          textCapitalization: TextCapitalization.sentences,
                          decoration: const InputDecoration(
                            labelText:
                                'Terakhir sampai mana? (opsional untuk sesi berikutnya)',
                            hintText:
                                'Contoh: Selesai Bab 2, besok lanjut uji query SQL.',
                          ),
                        ),
                      ],
                    ),
                  ),
                  Notice(
                    title: 'Selesai sesi ≠ selesai tugas',
                    message:
                        'Tugas hanya selesai jika sisa aktual 0. Isi berdasarkan pekerjaan yang benar-benar masih tersisa.',
                    color: colors.warningBg,
                    icon: 'imgAlertCircle',
                  ),
                  Text(
                    'Jika sesi terlewat, sisa menit tidak berubah. Tidak ada pengurangan otomatis berdasarkan durasi sesi.',
                    style: Theme.of(
                      context,
                    ).textTheme.bodySmall?.copyWith(color: colors.inkSecondary),
                  ),
                ] else ...[
                  Notice(
                    title: canClose
                        ? 'Sesi sudah dimulai'
                        : 'Sesi belum dimulai',
                    message:
                        '${dateTimeLabel(p.now)}. ${canClose ? 'Tutup sesi sebelum menyusun ulang jadwal.' : 'Progres hanya dapat dicatat setelah waktu mulai.'}',
                    color: canClose ? colors.warningBg : colors.primarySoft,
                    icon: canClose ? 'imgAlertCircle' : 'imgClock',
                  ),
                  Text(
                    'Selesai dikerjakan membuka isian sisa aktual. Terlewat mempertahankan sisa tugas.',
                    style: Theme.of(
                      context,
                    ).textTheme.bodySmall?.copyWith(color: colors.inkSecondary),
                  ),
                ],
                ErrorNotice(p.error),
              ],
            ),
          );
        },
      ),
    );
  }
}
