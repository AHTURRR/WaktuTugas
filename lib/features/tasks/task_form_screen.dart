import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:timezone/timezone.dart' as tz;
import 'package:intl/intl.dart';
import '../../app/theme.dart';
import '../../planner/models.dart';
import '../../planner/schedule.dart';
import '../../state/planner_controller.dart';
import '../shared.dart';

class TaskFormScreen extends StatefulWidget {
  final PlannerController planner;
  final String? taskId;
  const TaskFormScreen({super.key, required this.planner, this.taskId});
  @override
  State<TaskFormScreen> createState() => _TaskFormScreenState();
}

class _TaskFormScreenState extends State<TaskFormScreen> {
  final form = GlobalKey<FormState>();
  final titleFocus = FocusNode(), remainingFocus = FocusNode();
  late final TextEditingController title, course, remaining, notes, referenceUrl;
  final newSubtaskController = TextEditingController();
  final editSubtaskController = TextEditingController();
  late DateTime deadline;
  late FocusMode focusMode;
  late int revision;
  bool titleEdited = false, remainingEdited = false;
  String? editingSubtaskId;
  bool showEstimateUpdatePrompt = false;

  bool get isNew => widget.taskId == null;
  @override
  void initState() {
    super.initState();
    final task = widget.taskId == null
        ? null
        : widget.planner.taskById(widget.taskId!);
    title = TextEditingController(text: task?.title);
    course = TextEditingController(text: task?.course);
    remaining = TextEditingController(
      text: task?.remainingMinutes.toString() ?? '60',
    );
    notes = TextEditingController(text: task?.notes);
    referenceUrl = TextEditingController(text: task?.referenceUrl);
    deadline =
        task?.deadlineAt ?? widget.planner.now.add(const Duration(days: 1));
    focusMode = task?.focusMode ?? FocusMode.standard;
    revision = widget.planner.snapshot.revision;
  }

  @override
  void dispose() {
    title.dispose();
    course.dispose();
    remaining.dispose();
    notes.dispose();
    referenceUrl.dispose();
    newSubtaskController.dispose();
    editSubtaskController.dispose();
    titleFocus.dispose();
    remainingFocus.dispose();
    super.dispose();
  }

  Future<void> _addSubtask(Task task) async {
    final trimmed = newSubtaskController.text.trim();
    if (trimmed.isEmpty) return;
    final ok = await widget.planner.saveSubtask(
      taskId: task.id,
      title: trimmed,
      isCompleted: false,
      expectedRevision: revision,
    );
    if (ok && mounted) {
      setState(() {
        revision = widget.planner.snapshot.revision;
        newSubtaskController.clear();
      });
    }
  }

  Future<void> _toggleSubtask(Task task, Subtask subtask, bool completed) async {
    final ok = await widget.planner.saveSubtask(
      taskId: task.id,
      subtaskId: subtask.id,
      title: subtask.title,
      isCompleted: completed,
      expectedRevision: revision,
    );
    if (ok && mounted) {
      setState(() {
        revision = widget.planner.snapshot.revision;
        if (completed) {
          showEstimateUpdatePrompt = true;
        }
      });
    }
  }

  void _startRenameSubtask(Subtask subtask) {
    setState(() {
      editingSubtaskId = subtask.id;
      editSubtaskController.text = subtask.title;
    });
  }

  Future<void> _saveRenameSubtask(Task task, Subtask subtask) async {
    final trimmed = editSubtaskController.text.trim();
    if (trimmed.isEmpty) return;
    final ok = await widget.planner.saveSubtask(
      taskId: task.id,
      subtaskId: subtask.id,
      title: trimmed,
      isCompleted: subtask.isCompleted,
      expectedRevision: revision,
    );
    if (ok && mounted) {
      setState(() {
        revision = widget.planner.snapshot.revision;
        editingSubtaskId = null;
      });
    }
  }

  Future<void> _deleteSubtask(Task task, Subtask subtask) async {
    final ok = await widget.planner.deleteSubtask(
      taskId: task.id,
      subtaskId: subtask.id,
      expectedRevision: revision,
    );
    if (ok && mounted) {
      setState(() {
        revision = widget.planner.snapshot.revision;
        if (editingSubtaskId == subtask.id) {
          editingSubtaskId = null;
        }
      });
    }
  }

  Future<void> pickDeadline({bool timeOnly = false}) async {
    final local = tz.TZDateTime.from(deadline, jakarta);
    DateTime? date;
    TimeOfDay? time;
    if (timeOnly) {
      time = await showAppDialog<TimeOfDay>(
        context,
        (_) => TimePickerDialog(
          initialTime: TimeOfDay(hour: local.hour, minute: local.minute),
        ),
      );
      if (time == null || !mounted) return;
    } else {
      date = await showAppDialog<DateTime>(
        context,
        (_) => DatePickerDialog(
          initialDate: DateTime(local.year, local.month, local.day),
          firstDate: DateTime(2000),
          lastDate: DateTime(2100, 12, 31),
        ),
      );
      if (date == null || !mounted) return;
    }
    setState(
      () => deadline = tz.TZDateTime(
        jakarta,
        date?.year ?? local.year,
        date?.month ?? local.month,
        date?.day ?? local.day,
        time?.hour ?? local.hour,
        time?.minute ?? local.minute,
      ).toUtc(),
    );
  }

  String? titleError(String? value) =>
      value == null || value.trim().isEmpty ? 'Nama wajib diisi.' : null;

  String? remainingError(String? value) {
    final minutes = int.tryParse(value ?? '');
    if (minutes != null && minutes >= (isNew ? 1 : 0)) return null;
    return isNew
        ? 'Masukkan menit bulat positif.'
        : 'Masukkan menit bulat nonnegatif.';
  }

  String? referenceUrlError(String? value) {
    final trimmed = value?.trim() ?? '';
    if (trimmed.isEmpty) return null;
    if (trimmed.length > 500) return 'Tautan maksimal 500 karakter.';
    if (!RegExp(r'^https?://', caseSensitive: false).hasMatch(trimmed)) {
      return 'Tautan harus diawali http:// atau https://';
    }
    return null;
  }

  Widget fieldError(BuildContext context, String message) {
    final color = AppColors.of(context).dangerInk;
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        DesignIcon('imgAlertCircle', size: 16, color: color),
        const SizedBox(width: AppLayout.space4),
        Expanded(
          child: Text(
            message,
            style: Theme.of(
              context,
            ).textTheme.bodySmall?.copyWith(color: color),
          ),
        ),
      ],
    );
  }

  Future<void> save() async {
    if (!form.currentState!.validate()) {
      final firstError = titleError(title.text) != null
          ? titleFocus
          : remainingFocus;
      firstError.requestFocus();
      if (firstError.context case final fieldContext?) {
        Scrollable.ensureVisible(fieldContext);
      }
      return;
    }
    final ok = await widget.planner.saveTask(
      id: widget.taskId,
      title: title.text,
      course: course.text.trim().isEmpty ? null : course.text.trim(),
      deadline: deadline,
      remaining: int.parse(remaining.text),
      focusMode: focusMode,
      notes: notes.text.trim().isEmpty ? null : notes.text.trim(),
      referenceUrl: referenceUrl.text.trim().isEmpty
          ? null
          : referenceUrl.text.trim(),
      expectedRevision: revision,
    );
    if (ok && mounted) Navigator.pop(context);
  }

  @override
  Widget build(BuildContext context) {
    final colors = AppColors.of(context);
    final validIcon = Semantics(
      label: 'Isian valid',
      child: Padding(
        padding: const EdgeInsets.all(AppLayout.space12),
        child: DesignIcon('imgCheckCircle', size: 20, color: colors.successInk),
      ),
    );
    return Scaffold(
      appBar: AppBar(title: Text(isNew ? 'Tambah tugas' : 'Ubah tugas')),
      body: ListenableBuilder(
        listenable: widget.planner,
        builder: (context, _) {
          final p = widget.planner, locked = p.isPending || p.isOfflineSnapshot;
          final unknown =
              p.errorCode == 'TIMEOUT' || p.errorCode == 'UNKNOWN_ERROR';
          if (widget.taskId != null && p.taskById(widget.taskId!) == null) {
            return const Center(child: Text('Tugas tidak ditemukan.'));
          }
          return Form(
            key: form,
            child: PageContent(
              actions: FormActions(
                label: p.isPending ? 'Menyimpan…' : 'Simpan tugas',
                onSave: locked || unknown ? null : save,
                onCancel: p.isPending ? null : () => Navigator.pop(context),
              ),
              children: [
                PaperCard(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      const SectionHeader(title: 'Detail tugas'),
                      TextFormField(
                        key: const Key('title'),
                        controller: title,
                        focusNode: titleFocus,
                        enabled: !locked,
                        maxLength: 120,
                        textCapitalization: TextCapitalization.sentences,
                        textInputAction: TextInputAction.next,
                        decoration: InputDecoration(
                          labelText: 'Nama tugas *',
                          hintText: 'Contoh: Laporan praktikum',
                          suffixIcon:
                              !locked &&
                                  titleEdited &&
                                  titleError(title.text) == null
                              ? validIcon
                              : null,
                        ),
                        onChanged: (_) => setState(() => titleEdited = true),
                        autovalidateMode: AutovalidateMode.onUserInteraction,
                        validator: titleError,
                        errorBuilder: fieldError,
                      ),
                      const SizedBox(height: AppLayout.space12),
                      TextFormField(
                        controller: course,
                        enabled: !locked,
                        maxLength: 100,
                        textInputAction: TextInputAction.next,
                        onChanged: (_) => setState(() {}),
                        decoration: const InputDecoration(
                          labelText: 'Mata kuliah (opsional)',
                          hintText: 'Contoh: Basis Data',
                        ),
                      ),
                      const SizedBox(height: AppLayout.space12),
                      Text(
                        'Jenis fokus penjadwalan',
                        style: Theme.of(context).textTheme.bodySmall?.copyWith(
                          fontWeight: FontWeight.w600,
                          color: colors.inkSecondary,
                        ),
                      ),
                      const SizedBox(height: AppLayout.space8),
                      Wrap(
                        spacing: AppLayout.space8,
                        runSpacing: AppLayout.space8,
                        children: [
                          for (final mode in FocusMode.values)
                            ChoiceChip(
                              key: Key('focus-mode-${mode.name}'),
                              label: Text(mode.label),
                              selected: focusMode == mode,
                              onSelected: locked
                                  ? null
                                  : (_) => setState(() => focusMode = mode),
                            ),
                        ],
                      ),
                    ],
                  ),
                ),
                PaperCard(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      const SectionHeader(title: 'Tenggat dan estimasi'),
                      ResponsiveFields(
                        first: PickerField(
                          label: 'Tanggal *',
                          value: DateFormat(
                            'd MMM yyyy',
                            'id_ID',
                          ).format(tz.TZDateTime.from(deadline, jakarta)),
                          icon: 'imgCalendar',
                          onTap: locked ? null : () => pickDeadline(),
                        ),
                        second: PickerField(
                          label: 'Jam (WIB) *',
                          value: clockLabel(deadline),
                          icon: 'imgClock',
                          onTap: locked
                              ? null
                              : () => pickDeadline(timeOnly: true),
                        ),
                      ),
                      const SizedBox(height: AppLayout.space16),
                      TextFormField(
                        key: const Key('remaining'),
                        controller: remaining,
                        focusNode: remainingFocus,
                        enabled: !locked,
                        keyboardType: TextInputType.number,
                        decoration: InputDecoration(
                          labelText: 'Sisa waktu (menit) *',
                          helperText: isNew
                              ? 'Perkirakan waktu untuk menyelesaikan tugas, minimal 1 menit.'
                              : 'Isi 0 jika tugas sudah selesai.',
                          suffixIcon:
                              !locked &&
                                  remainingEdited &&
                                  remainingError(remaining.text) == null
                              ? validIcon
                              : null,
                        ),
                        onChanged: (_) =>
                            setState(() => remainingEdited = true),
                        autovalidateMode: AutovalidateMode.onUserInteraction,
                        validator: remainingError,
                        errorBuilder: fieldError,
                      ),
                      Builder(
                        builder: (context) {
                          final entered = int.tryParse(remaining.text.trim());
                          final cal = p.estimationCalibration(
                            course: course.text,
                          );
                          if (entered == null || entered <= 0 || cal == null) {
                            return const SizedBox.shrink();
                          }
                          final suggested = cal.suggestCapacityMinutes(entered);
                          if (suggested == entered) {
                            return const SizedBox.shrink();
                          }
                          final scope = cal.courseLabel == null
                              ? 'riwayat sesi Anda'
                              : 'riwayat ${cal.courseLabel}';
                          return Padding(
                            padding: const EdgeInsets.only(
                              top: AppLayout.space12,
                            ),
                            child: Container(
                              key: const Key('estimation-calibration-hint'),
                              padding: const EdgeInsets.all(12),
                              decoration: BoxDecoration(
                                color: colors.infoBg,
                                borderRadius: BorderRadius.circular(10),
                              ),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    'Kalibrasi estimasi (${cal.realityFactor.toStringAsFixed(2)}x)',
                                    style: Theme.of(context)
                                        .textTheme
                                        .labelLarge
                                        ?.copyWith(
                                          fontWeight: FontWeight.w700,
                                          color: colors.infoInk,
                                        ),
                                  ),
                                  const SizedBox(height: 4),
                                  Text(
                                    'Berdasarkan $scope (${cal.sampleCount} sesi), estimasi $entered menit disarankan disiapkan sekitar $suggested menit.',
                                    style: Theme.of(context).textTheme.bodySmall
                                        ?.copyWith(color: colors.infoInk),
                                  ),
                                  Align(
                                    alignment: AlignmentDirectional.centerEnd,
                                    child: TextButton(
                                      key: const Key('apply-calibration-btn'),
                                      onPressed: locked
                                          ? null
                                          : () => setState(() {
                                              remaining.text = '$suggested';
                                              remainingEdited = true;
                                            }),
                                      child: Text(
                                        'Gunakan saran ($suggested mnt)',
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          );
                        },
                      ),
                    ],
                  ),
                ),
                PaperCard(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      const SectionHeader(
                        title: 'Konteks & referensi',
                        subtitle:
                            'Simpan catatan dan tautan LMS/dokumen agar langsung siap saat sesi dimulai.',
                      ),
                      TextFormField(
                        key: const Key('task-notes'),
                        controller: notes,
                        enabled: !locked,
                        maxLines: 3,
                        minLines: 2,
                        maxLength: 1000,
                        textCapitalization: TextCapitalization.sentences,
                        decoration: const InputDecoration(
                          labelText: 'Catatan tugas (opsional)',
                          hintText:
                              'Contoh: Fokus Bab 2, format PDF, kumpulkan lewat LMS',
                        ),
                      ),
                      const SizedBox(height: AppLayout.space12),
                      TextFormField(
                        key: const Key('task-reference-url'),
                        controller: referenceUrl,
                        enabled: !locked,
                        maxLength: 500,
                        keyboardType: TextInputType.url,
                        onChanged: (_) => setState(() {}),
                        decoration: InputDecoration(
                          labelText: 'Tautan referensi (opsional)',
                          hintText: 'https://docs.google.com/...',
                          suffixIcon:
                              referenceUrl.text.trim().isNotEmpty &&
                                  referenceUrlError(referenceUrl.text) == null
                              ? IconButton(
                                  key: const Key('copy-reference-url'),
                                  tooltip: 'Salin tautan',
                                  icon: const Icon(Icons.copy, size: 18),
                                  onPressed: () async {
                                    await Clipboard.setData(
                                      ClipboardData(
                                        text: referenceUrl.text.trim(),
                                      ),
                                    );
                                    if (!context.mounted) return;
                                    ScaffoldMessenger.of(context).showSnackBar(
                                      const SnackBar(
                                        content: Text(
                                          'Tautan referensi disalin.',
                                        ),
                                      ),
                                    );
                                  },
                                )
                              : null,
                        ),
                        autovalidateMode: AutovalidateMode.onUserInteraction,
                        validator: referenceUrlError,
                        errorBuilder: fieldError,
                      ),
                    ],
                  ),
                ),
                if (widget.taskId != null)
                  Builder(
                    builder: (context) {
                      final task = p.taskById(widget.taskId!)!;
                      return PaperCard(
                        key: const Key('subtasks-card'),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Expanded(
                                  child: SectionHeader(
                                    title: 'Subtugas',
                                    subtitle:
                                        'Checklist langkah satu tingkat. Sumber penjadwalan tetap memakai Sisa waktu (menit) tugas induk.',
                                  ),
                                ),
                                if (task.subtasks.isNotEmpty) ...[
                                  const SizedBox(width: AppLayout.space8),
                                  StatusBadge(
                                    task.subtaskProgressLabel,
                                    key: const Key('subtask-progress'),
                                    tone:
                                        task.completedSubtasksCount ==
                                            task.subtasks.length
                                        ? StatusTone.success
                                        : StatusTone.info,
                                  ),
                                ],
                              ],
                            ),
                            const SizedBox(height: AppLayout.space12),
                            if (task.subtasks.isEmpty)
                              Text(
                                'Belum ada subtugas pada tugas ini.',
                                style: Theme.of(context).textTheme.bodyMedium
                                    ?.copyWith(color: colors.inkSecondary),
                              )
                            else
                              Material(
                                type: MaterialType.transparency,
                                child: Column(
                                  children: [
                                    for (final sub in task.subtasks)
                                      if (editingSubtaskId == sub.id)
                                        Padding(
                                          padding: const EdgeInsets.only(
                                            bottom: 8,
                                          ),
                                          child: Row(
                                            children: [
                                              Expanded(
                                                child: TextField(
                                                  key: Key(
                                                    'edit-subtask-${sub.id}',
                                                  ),
                                                  controller:
                                                      editSubtaskController,
                                                  enabled: !locked,
                                                  maxLength: 120,
                                                  decoration:
                                                      const InputDecoration(
                                                        labelText:
                                                            'Nama subtugas',
                                                      ),
                                                ),
                                              ),
                                              const SizedBox(
                                                width: AppLayout.space8,
                                              ),
                                              IconButton(
                                                key: Key(
                                                  'save-rename-subtask-${sub.id}',
                                                ),
                                                tooltip: 'Simpan nama subtugas',
                                                icon: DesignIcon(
                                                  'imgCheck',
                                                  size: 18,
                                                  color: colors.successInk,
                                                ),
                                                onPressed: locked
                                                    ? null
                                                    : () => _saveRenameSubtask(
                                                        task,
                                                        sub,
                                                      ),
                                              ),
                                              IconButton(
                                                tooltip: 'Batal ubah subtugas',
                                                icon: const Icon(
                                                  Icons.close,
                                                  size: 18,
                                                ),
                                                onPressed: () => setState(
                                                  () => editingSubtaskId = null,
                                                ),
                                              ),
                                            ],
                                          ),
                                        )
                                      else
                                        Row(
                                          children: [
                                            Checkbox(
                                              key: Key(
                                                'toggle-subtask-${sub.id}',
                                              ),
                                              value: sub.isCompleted,
                                              onChanged: locked
                                                  ? null
                                                  : (val) => _toggleSubtask(
                                                      task,
                                                      sub,
                                                      val ?? false,
                                                    ),
                                            ),
                                            Expanded(
                                              child: Text(
                                                sub.title,
                                                style: Theme.of(context)
                                                    .textTheme
                                                    .bodyMedium
                                                    ?.copyWith(
                                                      color: colors.ink,
                                                      decoration:
                                                          sub.isCompleted
                                                          ? TextDecoration
                                                                .lineThrough
                                                          : null,
                                                    ),
                                              ),
                                            ),
                                            IconButton(
                                              key: Key(
                                                'rename-subtask-${sub.id}',
                                              ),
                                              tooltip: 'Ubah ${sub.title}',
                                              icon: const DesignIcon(
                                                'imgEdit',
                                                size: 18,
                                              ),
                                              onPressed: locked
                                                  ? null
                                                  : () => _startRenameSubtask(
                                                      sub,
                                                    ),
                                            ),
                                            IconButton(
                                              key: Key(
                                                'delete-subtask-${sub.id}',
                                              ),
                                              tooltip: 'Hapus ${sub.title}',
                                              color: colors.dangerInk,
                                              icon: const DesignIcon(
                                                'imgTrash',
                                                size: 18,
                                              ),
                                              onPressed: locked
                                                  ? null
                                                  : () => _deleteSubtask(
                                                      task,
                                                      sub,
                                                    ),
                                            ),
                                          ],
                                        ),
                                  ],
                                ),
                              ),
                            if (showEstimateUpdatePrompt) ...[
                              const SizedBox(height: AppLayout.space12),
                              Notice(
                                title: 'Subtugas selesai',
                                message:
                                    'Jika sisa pengerjaan berkurang, perbarui Sisa waktu (menit) tugas induk di atas lalu tekan Simpan tugas.',
                                color: colors.infoBg,
                              ),
                            ],
                            const SizedBox(height: AppLayout.space12),
                            TextField(
                              key: const Key('new-subtask-title'),
                              controller: newSubtaskController,
                              enabled: !locked,
                              maxLength: 120,
                              decoration: const InputDecoration(
                                labelText: 'Subtugas baru',
                                hintText: 'Contoh: Susun daftar pustaka',
                              ),
                            ),
                            const SizedBox(height: AppLayout.space8),
                            OutlinedButton.icon(
                              onPressed: locked
                                  ? null
                                  : () => _addSubtask(task),
                              icon: const DesignIcon('imgPlus', size: 16),
                              label: const Text('Tambah subtugas'),
                            ),
                          ],
                        ),
                      );
                    },
                  ),
                if (p.isPending)
                  const Notice(
                    title: 'Sedang menyimpan',
                    message:
                        'Jangan kirim ulang. Keberhasilan belum dikonfirmasi.',
                  )
                else if (unknown) ...[
                  Notice(
                    title: 'Hasil simpan belum pasti',
                    color: colors.warningBg,
                    icon: 'imgAlertCircle',
                    message:
                        'Isian tetap ada. Periksa daftar tugas terbaru sebelum mengirim ulang agar tidak membuat tugas ganda.',
                  ),
                  AppButton(
                    label: 'Periksa daftar tugas',
                    secondary: true,
                    onPressed: locked
                        ? null
                        : () async {
                            final ok = await p.fetchSnapshot();
                            if (ok && !p.isOfflineSnapshot && context.mounted) {
                              Navigator.pop(context);
                            }
                          },
                  ),
                ] else if (p.error != null)
                  ErrorNotice(p.error)
                else
                  const Notice(
                    title: 'Jadwal tidak berubah otomatis',
                    message:
                        'Setelah mengubah tugas, hitung pratinjau dan konfirmasi untuk mengganti sesi rencana.',
                  ),
                Text(
                  '* Wajib diisi',
                  style: Theme.of(
                    context,
                  ).textTheme.bodySmall?.copyWith(color: colors.inkMuted),
                ),
              ],
            ),
          );
        },
      ),
    );
  }
}
