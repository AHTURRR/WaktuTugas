import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:timezone/timezone.dart' as tz;
import '../../app/theme.dart';
import '../../planner/models.dart';
import '../../planner/schedule.dart';
import '../../state/planner_controller.dart';
import '../shared.dart';

enum _TaskGroup {
  overdue('Terlambat', 'imgAlertCircle'),
  today('Hari ini', 'imgClock'),
  upcoming('Mendatang', 'imgCalendar'),
  completed('Tugas selesai', 'imgCheckCircle');

  const _TaskGroup(this.label, this.icon);
  final String label, icon;

  (Color, Color) palette(AppColors colors) => switch (this) {
    overdue => (colors.dangerBg, colors.dangerInk),
    today => (colors.warningBg, colors.warningInk),
    upcoming => (colors.infoBg, colors.infoInk),
    completed => (colors.successBg, colors.successInk),
  };
}

class TasksScreen extends StatefulWidget {
  final PlannerController planner;
  const TasksScreen({super.key, required this.planner});

  @override
  State<TasksScreen> createState() => _TasksScreenState();
}

class _TasksScreenState extends State<TasksScreen> {
  final _searchController = TextEditingController();
  String _searchQuery = '';
  String? _selectedCourse;
  FocusMode? _selectedFocusMode;
  bool _filtersExpanded = false;

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  bool get _hasActiveFilter =>
      _searchQuery.isNotEmpty ||
      _selectedCourse != null ||
      _selectedFocusMode != null;

  void _clearFilters() {
    setState(() {
      _searchController.clear();
      _searchQuery = '';
      _selectedCourse = null;
      _selectedFocusMode = null;
    });
  }

  @override
  Widget build(BuildContext context) {
    final planner = widget.planner;
    final colors = AppColors.of(context);
    return ListenableBuilder(
      listenable: planner,
      builder: (context, _) {
        final snapshot = planner.snapshot;
        final now = planner.now;
        final today = tz.TZDateTime.from(now, jakarta);
        final tomorrow = tz.TZDateTime(
          jakarta,
          today.year,
          today.month,
          today.day + 1,
        );
        final allTasks = [...snapshot.tasks]
          ..sort((a, b) => a.deadlineAt.compareTo(b.deadlineAt));

        final courses =
            allTasks
                .map((t) => t.course?.trim())
                .whereType<String>()
                .where((c) => c.isNotEmpty)
                .toSet()
                .toList()
              ..sort();

        final activeCourse =
            _selectedCourse != null && courses.contains(_selectedCourse)
            ? _selectedCourse
            : null;
        final normalizedQuery = _searchQuery.trim().toLowerCase();

        final filteredTasks = allTasks.where((task) {
          if (activeCourse != null && task.course?.trim() != activeCourse) {
            return false;
          }
          if (_selectedFocusMode != null &&
              task.focusMode != _selectedFocusMode) {
            return false;
          }
          if (normalizedQuery.isNotEmpty) {
            final hay = [
              task.title,
              task.course ?? '',
              task.notes ?? '',
            ].join(' ').toLowerCase();
            if (!hay.contains(normalizedQuery)) return false;
          }
          return true;
        }).toList();

        final groups = {for (final group in _TaskGroup.values) group: <Task>[]};
        var remainingMinutes = 0;
        var completedTotal = 0;
        for (final task in allTasks) {
          if (task.remainingMinutes == 0) {
            completedTotal++;
          } else {
            remainingMinutes += task.remainingMinutes;
          }
        }
        for (final task in filteredTasks) {
          final group = task.remainingMinutes == 0
              ? _TaskGroup.completed
              : !task.deadlineAt.isAfter(now)
              ? _TaskGroup.overdue
              : task.deadlineAt.isBefore(tomorrow)
              ? _TaskGroup.today
              : _TaskGroup.upcoming;
          groups[group]!.add(task);
        }

        final started = {
          for (final session in snapshot.sessions)
            if (session.status == SessionStatus.completed) session.taskId,
        };
        final pending = planner.isPending;
        final locked = pending || planner.isOfflineSnapshot;

        return PageContent(
          actions: Tooltip(
            message: 'Tambah tugas',
            child: AppButton(
              label: 'Tambah tugas',
              icon: 'imgPlus',
              onPressed: locked ? null : () => context.push('/task/new'),
            ),
          ),
          children: [
            Semantics(
              liveRegion: true,
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(
                    child: PageHeading(
                      'Daftar tugas',
                      pending && allTasks.isEmpty
                          ? 'Menyiapkan daftar untuk akun Anda.'
                          : '${allTasks.length - completedTotal} aktif · $completedTotal selesai · $remainingMinutes menit tersisa',
                    ),
                  ),
                  if (allTasks.isNotEmpty)
                    IconButton(
                      key: const Key('toggle-task-filters-btn'),
                      tooltip: 'Cari & filter tugas',
                      icon: Icon(
                        _filtersExpanded || _hasActiveFilter
                            ? Icons.filter_alt
                            : Icons.search,
                        size: 22,
                        color: _hasActiveFilter
                            ? colors.primary
                            : colors.inkSecondary,
                      ),
                      onPressed: () => setState(
                        () => _filtersExpanded = !_filtersExpanded,
                      ),
                    ),
                ],
              ),
            ),
            if (pending)
              Semantics(
                liveRegion: true,
                child: PaperCard(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        allTasks.isEmpty
                            ? 'Memuat tugas…'
                            : 'Memperbarui tugas…',
                      ),
                      const SizedBox(height: AppLayout.space8),
                      const LinearProgressIndicator(),
                    ],
                  ),
                ),
              ),
            ErrorNotice(planner.error),
            if (allTasks.isNotEmpty && (_filtersExpanded || _hasActiveFilter))
              PaperCard(
                key: const Key('tasks-filter-card'),
                padding: const EdgeInsets.all(AppLayout.space12),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    TextField(
                      key: const Key('tasks-search-field'),
                      controller: _searchController,
                      onChanged: (value) =>
                          setState(() => _searchQuery = value),
                      decoration: InputDecoration(
                        hintText: 'Cari judul, mata kuliah, atau catatan…',
                        prefixIcon: const Icon(Icons.search, size: 18),
                        isDense: true,
                        suffixIcon: _searchQuery.isNotEmpty
                            ? IconButton(
                                tooltip: 'Hapus pencarian',
                                icon: const Icon(Icons.close, size: 18),
                                onPressed: () {
                                  _searchController.clear();
                                  setState(() => _searchQuery = '');
                                },
                              )
                            : null,
                      ),
                    ),
                    const SizedBox(height: AppLayout.space8),
                    Wrap(
                      spacing: AppLayout.space8,
                      runSpacing: AppLayout.space4,
                      children: [
                        if (courses.length > 1)
                          for (final courseName in courses)
                            FilterChip(
                              key: Key('filter-course-$courseName'),
                              label: Text(courseName),
                              selected: activeCourse == courseName,
                              onSelected: (selected) => setState(
                                () => _selectedCourse = selected
                                    ? courseName
                                    : null,
                              ),
                            ),
                        for (final mode in const [
                          FocusMode.deep,
                          FocusMode.light,
                        ])
                          FilterChip(
                            key: Key('filter-focus-${mode.name}'),
                            label: Text(
                              mode == FocusMode.deep
                                  ? 'Fokus mendalam'
                                  : 'Cicilan ringan',
                            ),
                            selected: _selectedFocusMode == mode,
                            onSelected: (selected) => setState(
                              () =>
                                  _selectedFocusMode = selected ? mode : null,
                            ),
                          ),
                      ],
                    ),
                    if (_hasActiveFilter) ...[
                      const SizedBox(height: AppLayout.space4),
                      Align(
                        alignment: AlignmentDirectional.centerEnd,
                        child: TextButton(
                          key: const Key('clear-task-filters-btn'),
                          onPressed: _clearFilters,
                          child: Text(
                            'Reset filter (${filteredTasks.length}/${allTasks.length})',
                            style: TextStyle(color: colors.primary),
                          ),
                        ),
                      ),
                    ],
                  ],
                ),
              ),
            if (allTasks.isEmpty && !pending)
              const EmptyState(
                title: 'Belum ada tugas',
                message:
                    'Tambahkan tugas pertama untuk mulai merencanakan tenggat dan waktu belajarmu.',
              )
            else if (filteredTasks.isEmpty && !pending)
              EmptyState(
                title: 'Tidak ada tugas yang cocok',
                message:
                    'Coba ubah kata kunci pencarian atau matikan filter yang aktif.',
                action: TextButton(
                  onPressed: _clearFilters,
                  child: const Text('Tampilkan semua tugas'),
                ),
              ),
            for (final MapEntry(key: group, value: items) in groups.entries)
              if (items.isNotEmpty) ...[
                _GroupHeading(group: group, count: items.length),
                for (final task in items)
                  _TaskCard(
                    key: ValueKey(task.id),
                    task: task,
                    started: started.contains(task.id),
                    locked: locked,
                    planner: planner,
                  ),
                const SizedBox(height: AppLayout.space12),
              ],
            if (allTasks.isNotEmpty)
              Text(
                'Perubahan tugas tidak mengganti jadwal tersimpan secara otomatis.',
                style: Theme.of(context).textTheme.bodySmall,
              ),
          ],
        );
      },
    );
  }
}

class _GroupHeading extends StatelessWidget {
  const _GroupHeading({required this.group, required this.count});

  final _TaskGroup group;
  final int count;

  @override
  Widget build(BuildContext context) {
    final (fill, ink) = group.palette(AppColors.of(context));
    final type = Theme.of(context).textTheme;
    return Padding(
      padding: const EdgeInsets.only(bottom: AppLayout.space12),
      child: Material(
        color: fill,
        borderRadius: BorderRadius.circular(AppLayout.controlRadius),
        child: Padding(
          padding: const EdgeInsets.all(AppLayout.space12),
          child: Semantics(
            header: true,
            label: '${group.label}, $count tugas',
            excludeSemantics: true,
            child: Row(
              children: [
                DesignIcon(group.icon, size: 18, color: ink),
                const SizedBox(width: AppLayout.space8),
                Expanded(
                  child: Text(
                    group.label,
                    style: type.titleMedium?.copyWith(color: ink),
                  ),
                ),
                const SizedBox(width: AppLayout.space8),
                Text('$count', style: AppTypography.time.copyWith(color: ink)),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _TaskCard extends StatelessWidget {
  const _TaskCard({
    super.key,
    required this.task,
    required this.started,
    required this.locked,
    required this.planner,
  });

  final Task task;
  final bool started, locked;
  final PlannerController planner;

  @override
  Widget build(BuildContext context) {
    final colors = AppColors.of(context);
    final type = Theme.of(context).textTheme;
    final completed = task.remainingMinutes == 0;
    final reduceMotion = MediaQuery.disableAnimationsOf(context);
    final markLabel = completed
        ? '${task.title} selesai'
        : 'Tandai ${task.title} selesai';
    final actionStyle = ButtonStyle(
      side: WidgetStateProperty.resolveWith(
        (states) => states.contains(WidgetState.focused)
            ? BorderSide(color: colors.focus, width: 2)
            : BorderSide.none,
      ),
    );

    return PaperCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Tooltip(
                message: markLabel,
                excludeFromSemantics: true,
                child: Checkbox(
                  // Replace the native toggle only when its check animation must be skipped.
                  key: reduceMotion ? ValueKey(completed) : null,
                  value: completed,
                  semanticLabel: markLabel,
                  visualDensity: VisualDensity.standard,
                  materialTapTargetSize: MaterialTapTargetSize.padded,
                  hoverColor: colors.primarySoft,
                  splashRadius: reduceMotion ? 0 : null,
                  checkColor: colors.successBg,
                  fillColor: WidgetStateProperty.resolveWith(
                    (states) => states.contains(WidgetState.selected)
                        ? colors.successInk
                        : null,
                  ),
                  focusColor: colors.focus.withValues(alpha: .18),
                  side: WidgetStateBorderSide.resolveWith(
                    (states) => states.contains(WidgetState.focused)
                        ? BorderSide(color: colors.focus, width: 2)
                        : states.contains(WidgetState.disabled)
                        ? BorderSide(color: colors.inkMuted)
                        : BorderSide(color: colors.outline),
                  ),
                  onChanged: locked || completed
                      ? null
                      : (_) => planner.saveTask(
                          id: task.id,
                          title: task.title,
                          course: task.course,
                          deadline: task.deadlineAt,
                          remaining: 0,
                          preserveContextIfNull: true,
                          expectedRevision: planner.snapshot.revision,
                        ),
                ),
              ),
              const SizedBox(width: AppLayout.space8),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(task.title, style: type.titleLarge),
                    if (task.course case final course?)
                      Text(
                        course,
                        style: type.bodySmall?.copyWith(
                          color: colors.inkSecondary,
                        ),
                      ),
                    const SizedBox(height: AppLayout.space4),
                    Text(
                      'Tenggat ${dateTimeLabel(task.deadlineAt)}',
                      style: type.bodySmall?.copyWith(
                        color: colors.inkSecondary,
                      ),
                    ),
                    if (!completed) ...[
                      const SizedBox(height: AppLayout.space4),
                      Text(
                        '${task.remainingMinutes} menit tersisa',
                        style: AppTypography.time,
                      ),
                    ],
                    if (task.subtasks.isNotEmpty) ...[
                      const SizedBox(height: AppLayout.space4),
                      Text(
                        'Subtugas: ${task.subtaskProgressLabel}',
                        style: type.bodySmall?.copyWith(
                          color: colors.inkSecondary,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ],
                    if (task.notes != null || task.referenceUrl != null) ...[
                      const SizedBox(height: AppLayout.space4),
                      Text(
                        [
                          if (task.notes != null) 'Ada catatan',
                          if (task.referenceUrl != null) 'Ada tautan',
                        ].join(' · '),
                        style: type.bodySmall?.copyWith(
                          color: colors.infoInk,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ],
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: AppLayout.space8),
          Row(
            children: [
              Expanded(
                child: Wrap(
                  spacing: AppLayout.space4,
                  runSpacing: AppLayout.space4,
                  children: [
                    completed
                        ? const StatusBadge('Selesai', tone: StatusTone.success)
                        : started
                        ? const StatusBadge(
                            'Dalam proses',
                            tone: StatusTone.info,
                            icon: 'imgClock',
                          )
                        : const StatusBadge('Belum mulai', icon: 'imgCalendar'),
                    if (task.focusMode != FocusMode.standard)
                      StatusBadge(
                        task.focusMode == FocusMode.deep
                            ? 'Fokus mendalam'
                            : 'Cicilan ringan',
                        tone: StatusTone.neutral,
                      ),
                  ],
                ),
              ),
              IconButton(
                key: Key('duplicate-task-${task.id}'),
                tooltip: 'Duplikasi ${task.title} (+7 hari)',
                visualDensity: VisualDensity.standard,
                style: actionStyle,
                icon: const Icon(Icons.copy_all_outlined, size: 18),
                onPressed: locked
                    ? null
                    : () async {
                        final ok = await planner.duplicateTask(task);
                        if (ok && context.mounted) {
                          ScaffoldMessenger.of(context).showSnackBar(
                            SnackBar(
                              content: Text(
                                '${task.title} diduplikasi untuk +7 hari.',
                              ),
                            ),
                          );
                        }
                      },
              ),
              IconButton(
                tooltip: 'Ubah ${task.title}',
                visualDensity: VisualDensity.standard,
                style: actionStyle,
                icon: const DesignIcon('imgEdit', size: 18),
                onPressed: locked
                    ? null
                    : () => context.push('/task/${task.id}'),
              ),
              IconButton(
                tooltip: 'Hapus ${task.title}',
                visualDensity: VisualDensity.standard,
                style: actionStyle,
                color: colors.dangerInk,
                icon: const DesignIcon('imgTrash', size: 18),
                onPressed: locked
                    ? null
                    : () async {
                        final revision = planner.snapshot.revision;
                        final confirmed = await confirmDelete(
                          context,
                          'Hapus tugas?',
                          '${task.title}\nSeluruh sesi terkait, termasuk riwayat, juga akan dihapus.',
                          'Hapus tugas dan sesi',
                        );
                        if (confirmed) {
                          await planner.deleteTask(
                            task.id,
                            confirmed: true,
                            expectedRevision: revision,
                          );
                        }
                      },
              ),
            ],
          ),
        ],
      ),
    );
  }
}
