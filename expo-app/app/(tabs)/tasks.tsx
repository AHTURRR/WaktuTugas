import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, RefreshControl, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { BottomSheet } from '../../src/components/BottomSheet';
import {
  ClassShareSheetMode,
  ClassTaskShareSheet,
} from '../../src/components/ClassTaskShareSheet';
import { DesignIcon } from '../../src/components/DesignIcon';
import { OfflineBanner } from '../../src/components/OfflineBanner';
import { ListCardSkeleton } from '../../src/components/SkeletonLoader';
import {
  SmartImportModal,
  SmartImportTaskPayload,
} from '../../src/components/SmartImportModal';
import { TasksBoardView } from '../../src/components/TasksBoardView';
import { TasksTableView } from '../../src/components/TasksTableView';
import { useToast } from '../../src/components/ToastProvider';
import {
  AppButton,
  AppTextButton,
  AppTextField,
  ConfirmModal,
  EmptyState,
  ErrorNotice,
  KpiStrip,
  PageContent,
  PageHeading,
  PaperCard,
  SelectChip,
  StatusBadge,
  StatusTone,
  uiTextStyles,
  useIsDesktopWeb,
} from '../../src/components/ui';
import {
  FOCUS_MODE_META,
  FocusMode,
  Task,
  subtaskProgressLabel,
} from '../../src/planner/models';
import {
  dateTimeLabel,
  toWibParts,
  wibDateToUtc,
} from '../../src/planner/time';
import { usePlanner } from '../../src/state/PlannerContext';
import { useAppTheme } from '../../src/theme/ThemeContext';
import { AppLayout } from '../../src/theme/tokens';

type GroupKey = 'overdue' | 'today' | 'upcoming' | 'completed';

const GROUP_META: Record<GroupKey, { label: string; tone: StatusTone }> = {
  overdue: { label: 'Terlambat', tone: 'danger' },
  today: { label: 'Hari ini', tone: 'warning' },
  upcoming: { label: 'Mendatang', tone: 'info' },
  completed: { label: 'Tugas selesai', tone: 'success' },
};

export default function TasksScreen() {
  const planner = usePlanner();
  const router = useRouter();
  const params = useLocalSearchParams<{
    kelas?: string | string[];
    autoInput?: string | string[];
  }>();
  const { colors } = useAppTheme();
  const { showToast } = useToast();
  const isDesktop = useIsDesktopWeb();

  const [deleteTarget, setDeleteTarget] = useState<Task | null>(null);
  const [quickEditTask, setQuickEditTask] = useState<Task | null>(null);
  const [quickMinutes, setQuickMinutes] = useState(60);
  const [completingTaskId, setCompletingTaskId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [classSheetVisible, setClassSheetVisible] = useState(false);
  const [smartImportVisible, setSmartImportVisible] = useState(false);
  const [classSheetMode, setClassSheetMode] =
    useState<ClassShareSheetMode>('import');
  const [initialImportCode, setInitialImportCode] = useState<string | null>(
    null,
  );
  const handledKelasParamRef = useRef<string | null>(null);

  useEffect(() => {
    const rawAuto = Array.isArray(params.autoInput)
      ? params.autoInput[0]
      : params.autoInput;
    if (rawAuto === '1') {
      setSmartImportVisible(true);
      router.setParams({ autoInput: undefined });
    }
  }, [params.autoInput, router]);

  const handleSmartImportTasks = async (
    items: SmartImportTaskPayload[],
  ): Promise<number> => {
    if (planner.isOfflineSnapshot || items.length === 0) return 0;
    let importedCount = 0;
    for (const item of items) {
      const rev = planner.getLatestRevision();
      let ok = await planner.saveTask({
        title: item.title,
        course: item.course,
        deadline: item.deadline,
        remaining: item.remaining,
        focusMode: item.focusMode,
        notes: item.notes,
        referenceUrl: item.referenceUrl,
        expectedRevision: rev,
      });
      if (!ok) {
        const refreshedRev = planner.getLatestRevision();
        if (refreshedRev !== rev) {
          ok = await planner.saveTask({
            title: item.title,
            course: item.course,
            deadline: item.deadline,
            remaining: item.remaining,
            focusMode: item.focusMode,
            notes: item.notes,
            referenceUrl: item.referenceUrl,
            expectedRevision: refreshedRev,
          });
        }
      }
      if (ok) importedCount += 1;
    }
    if (importedCount > 0) {
      let rescheduled = false;
      if (!planner.hasStartedPlanned) {
        const pOk = await planner.generatePreview();
        if (pOk) {
          rescheduled = await planner.confirmSchedule();
        }
      }
      showToast({
        message: rescheduled
          ? `${importedCount} tugas otomatis masuk & jadwal diperbarui!`
          : `${importedCount} tugas otomatis berhasil ditambahkan!`,
        tone: 'success',
      });
    } else {
      showToast({
        message: 'Gagal menyimpan tugas otomatis. Coba lagi.',
        tone: 'warning',
      });
    }
    return importedCount;
  };

  const openClassSheet = (mode: ClassShareSheetMode, code?: string | null) => {
    setClassSheetMode(mode);
    setInitialImportCode(code ?? null);
    setClassSheetVisible(true);
  };

  useEffect(() => {
    const rawParam = Array.isArray(params.kelas)
      ? params.kelas[0]
      : params.kelas;
    if (!rawParam || !rawParam.trim()) return;
    if (handledKelasParamRef.current === rawParam) return;
    handledKelasParamRef.current = rawParam;
    openClassSheet('import', rawParam);
  }, [params.kelas]);

  const handleImportClassTasks = async (
    items: ReadonlyArray<{
      title: string;
      course: string | null;
      deadline: Date;
      remaining: number;
      focusMode: FocusMode;
      notes: string | null;
    }>,
  ): Promise<number> => {
    if (planner.isOfflineSnapshot || items.length === 0) return 0;
    let importedCount = 0;
    for (const item of items) {
      const rev = planner.getLatestRevision();
      let ok = await planner.saveTask({
        title: item.title,
        course: item.course,
        deadline: item.deadline,
        remaining: item.remaining,
        focusMode: item.focusMode,
        notes: item.notes,
        expectedRevision: rev,
      });
      if (!ok) {
        const refreshedRev = planner.getLatestRevision();
        if (refreshedRev !== rev) {
          ok = await planner.saveTask({
            title: item.title,
            course: item.course,
            deadline: item.deadline,
            remaining: item.remaining,
            focusMode: item.focusMode,
            notes: item.notes,
            expectedRevision: refreshedRev,
          });
        }
      }
      if (ok) importedCount += 1;
    }
    if (importedCount > 0) {
      let rescheduled = false;
      if (!planner.hasStartedPlanned) {
        const pOk = await planner.generatePreview();
        if (pOk) {
          rescheduled = await planner.confirmSchedule();
        }
      }
      showToast({
        message: rescheduled
          ? `${importedCount} tugas kelas diimpor & jadwal otomatis diperbarui!`
          : `${importedCount} tugas kelas berhasil diimpor!`,
        tone: 'success',
      });
    } else {
      showToast({
        message: 'Gagal mengimpor tugas kelas. Coba lagi sebentar.',
        tone: 'warning',
      });
    }
    return importedCount;
  };

  const handleMarkTaskComplete = async (task: Task) => {
    if (completingTaskId || planner.isPending || planner.isOfflineSnapshot) {
      return;
    }
    setCompletingTaskId(task.id);
    try {
      let rev = planner.getLatestRevision();
      let ok = await planner.saveTask({
        id: task.id,
        title: task.title,
        course: task.course,
        deadline: task.deadlineAt,
        remaining: 0,
        focusMode: task.focusMode,
        notes: task.notes,
        referenceUrl: task.referenceUrl,
        expectedRevision: rev,
      });
      if (!ok) {
        const refreshedRev = planner.getLatestRevision();
        if (refreshedRev !== rev) {
          ok = await planner.saveTask({
            id: task.id,
            title: task.title,
            course: task.course,
            deadline: task.deadlineAt,
            remaining: 0,
            focusMode: task.focusMode,
            notes: task.notes,
            referenceUrl: task.referenceUrl,
            expectedRevision: refreshedRev,
          });
        }
      }
      if (ok) {
        let rescheduled = false;
        if (!planner.hasStartedPlanned) {
          const pOk = await planner.generatePreview();
          if (pOk) {
            rescheduled = await planner.confirmSchedule();
          }
        }
        showToast({
          message: rescheduled
            ? `"${task.title}" selesai & jadwal otomatis diperbarui!`
            : `"${task.title}" ditandai selesai!`,
          tone: 'success',
        });
      }
    } finally {
      setCompletingTaskId(null);
    }
  };
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCourse, setSelectedCourse] = useState<string | null>(null);
  const [selectedFocusMode, setSelectedFocusMode] = useState<FocusMode | null>(
    null,
  );
  const [filtersExpanded, setFiltersExpanded] = useState(false);
  const [taskTab, setTaskTab] = useState<'active' | 'completed' | 'all'>('active');
  const [viewMode, setViewMode] = useState<'list' | 'board' | 'table'>('list');

  const now = planner.now;
  const todayParts = toWibParts(now);
  const tomorrowUtc = wibDateToUtc(
    todayParts.year,
    todayParts.month,
    todayParts.day + 1,
  );

  const allTasks = useMemo(
    () =>
      [...planner.snapshot.tasks].sort(
        (a, b) => a.deadlineAt.getTime() - b.deadlineAt.getTime(),
      ),
    [planner.snapshot.tasks],
  );

  const courses = useMemo(
    () =>
      Array.from(
        new Set(
          allTasks
            .map((t) => t.course?.trim())
            .filter((c): c is string => Boolean(c && c.length > 0)),
        ),
      ).sort(),
    [allTasks],
  );

  const activeCourse =
    selectedCourse && courses.includes(selectedCourse) ? selectedCourse : null;
  const hasActiveFilter =
    searchQuery.trim().length > 0 ||
    activeCourse !== null ||
    selectedFocusMode !== null;

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allTasks.filter((t) => {
      if (activeCourse && t.course?.trim() !== activeCourse) return false;
      if (selectedFocusMode && t.focusMode !== selectedFocusMode) return false;
      if (q.length > 0) {
        const hay = `${t.title} ${t.course ?? ''} ${t.notes ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [activeCourse, allTasks, searchQuery, selectedFocusMode]);

  const clearFilters = () => {
    setSearchQuery('');
    setSelectedCourse(null);
    setSelectedFocusMode(null);
  };

  let remainingMinutes = 0;
  let completedTotal = 0;
  for (const t of allTasks) {
    if (t.remainingMinutes === 0) completedTotal++;
    else remainingMinutes += t.remainingMinutes;
  }

  const groups: Record<GroupKey, Task[]> = {
    overdue: [],
    today: [],
    upcoming: [],
    completed: [],
  };
  for (const t of filteredTasks) {
    if (t.remainingMinutes === 0) groups.completed.push(t);
    else if (t.deadlineAt.getTime() <= now.getTime()) groups.overdue.push(t);
    else if (t.deadlineAt.getTime() < tomorrowUtc.getTime()) groups.today.push(t);
    else groups.upcoming.push(t);
  }

  const locked = planner.isPending || planner.isOfflineSnapshot;
  const startedTaskIds = useMemo(
    () =>
      new Set(
        planner.snapshot.sessions
          .filter((s) => s.status === 'completed')
          .map((s) => s.taskId),
      ),
    [planner.snapshot.sessions],
  );

  return (
    <>
      <PageContent
        wide
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await planner.fetchSnapshot();
              setRefreshing(false);
              showToast({ message: 'Daftar tugas diperbarui', tone: 'success' });
            }}
            tintColor={colors.primary}
          />
        }
        actions={
          isDesktop ? (
            <AppButton
              label="Tambah tugas"
              icon="plus"
              disabled={locked}
              onPress={() => router.push('/task/new')}
            />
          ) : undefined
        }
      >
        <OfflineBanner />
        <PageHeading
          title="Tugas"
          subtitle={
            planner.isPending && allTasks.length === 0
              ? 'Memuat…'
              : `${allTasks.length - completedTotal} aktif · ${completedTotal} selesai · ${remainingMinutes} mnt`
          }
          trailing={
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Pressable
                onPress={() => setSmartImportVisible(true)}
                disabled={locked}
                accessibilityRole="button"
                accessibilityLabel="Auto-Input tugas dari chat atau foto"
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 5,
                  paddingHorizontal: 10,
                  paddingVertical: 8,
                  borderRadius: 12,
                  backgroundColor: colors.accent,
                  opacity: locked ? 0.5 : 1,
                }}
              >
                <DesignIcon name="camera" size={16} color={colors.onAccent} />
                <Text
                  style={[
                    uiTextStyles.bodySmall,
                    { color: colors.onAccent, fontWeight: '800' },
                  ]}
                >
                  Auto-Input
                </Text>
              </Pressable>
              <Pressable
                onPress={() =>
                  openClassSheet(
                    allTasks.some((t) => t.remainingMinutes > 0)
                      ? 'share'
                      : 'import',
                  )
                }
                accessibilityLabel="Bagikan atau impor tugas sekelas"
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 5,
                  paddingHorizontal: 10,
                  paddingVertical: 8,
                  borderRadius: 12,
                  backgroundColor: colors.primarySoft,
                }}
              >
                <DesignIcon name="upload" size={16} color={colors.primary} />
                <Text
                  style={[
                    uiTextStyles.bodySmall,
                    { color: colors.primary, fontWeight: '700' },
                  ]}
                >
                  Kelas
                </Text>
              </Pressable>
              {allTasks.length > 0 ? (
                <Pressable
                  onPress={() => setFiltersExpanded((v) => !v)}
                  accessibilityLabel="Cari dan filter tugas"
                  style={{
                    padding: 10,
                    borderRadius: 12,
                    backgroundColor: hasActiveFilter
                      ? colors.primarySoft
                      : colors.surfaceMuted,
                  }}
                >
                  <DesignIcon
                    name={
                      filtersExpanded || hasActiveFilter ? 'filter' : 'search'
                    }
                    size={20}
                    color={
                      hasActiveFilter ? colors.primary : colors.inkSecondary
                    }
                  />
                </Pressable>
              ) : null}
            </View>
          }
        />

        <ErrorNotice message={planner.error} />

        {isDesktop && allTasks.length > 0 ? (
          <KpiStrip
            items={[
              {
                label: 'Tugas aktif',
                value: String(allTasks.length - completedTotal),
                hint:
                  groups.overdue.length > 0
                    ? `${groups.overdue.length} terlambat`
                    : 'Terkendali',
                tone: groups.overdue.length > 0 ? 'danger' : 'neutral',
                icon: 'tasks',
              },
              {
                label: 'Sisa estimasi',
                value: `${Math.floor(remainingMinutes / 60)}j ${remainingMinutes % 60}m`,
                hint: `${remainingMinutes} menit`,
                tone: remainingMinutes > 600 ? 'warning' : 'neutral',
                icon: 'clock',
              },
              {
                label: 'Tuntas',
                value: String(completedTotal),
                hint: `dari ${allTasks.length} tugas`,
                tone: completedTotal > 0 ? 'success' : 'neutral',
                icon: 'checkCircle',
              },
            ]}
          />
        ) : null}

        {allTasks.length > 0 && (filtersExpanded || hasActiveFilter) ? (
          <PaperCard>
            <AppTextField
              label="Cari tugas"
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Cari judul, mata kuliah, atau catatan…"
              trailing={
                searchQuery.length > 0 ? (
                  <Pressable onPress={() => setSearchQuery('')}>
                    <DesignIcon name="x" size={16} color={colors.inkMuted} />
                  </Pressable>
                ) : (
                  <DesignIcon name="search" size={16} color={colors.inkMuted} />
                )
              }
            />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {courses.length > 1
                ? courses.map((courseName) => (
                    <SelectChip
                      key={courseName}
                      label={courseName}
                      selected={activeCourse === courseName}
                      onPress={() =>
                        setSelectedCourse((prev) =>
                          prev === courseName ? null : courseName,
                        )
                      }
                    />
                  ))
                : null}
              <SelectChip
                label="Fokus mendalam"
                selected={selectedFocusMode === 'deep'}
                onPress={() =>
                  setSelectedFocusMode((prev) => (prev === 'deep' ? null : 'deep'))
                }
              />
              <SelectChip
                label="Cicilan ringan"
                selected={selectedFocusMode === 'light'}
                onPress={() =>
                  setSelectedFocusMode((prev) =>
                    prev === 'light' ? null : 'light',
                  )
                }
              />
            </View>
            {hasActiveFilter ? (
              <View style={{ alignItems: 'flex-end', marginTop: 8 }}>
                <AppTextButton
                  label={`Reset filter (${filteredTasks.length}/${allTasks.length})`}
                  onPress={clearFilters}
                />
              </View>
            ) : null}
          </PaperCard>
        ) : null}

        {allTasks.length > 0 ? (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 8,
              marginBottom: AppLayout.space12,
            }}
          >
            <View
              style={{
                flex: 1,
                minWidth: 220,
                flexDirection: 'row',
                backgroundColor: colors.panel,
                borderRadius: 999,
                padding: 4,
                gap: 4,
              }}
            >
              {(
                [
                  { id: 'active', label: `Aktif (${allTasks.length - completedTotal})` },
                  { id: 'completed', label: `Selesai (${completedTotal})` },
                  { id: 'all', label: `Semua (${allTasks.length})` },
                ] as const
              ).map((tab) => {
                const selected = taskTab === tab.id;
                return (
                  <Pressable
                    key={tab.id}
                    onPress={() => setTaskTab(tab.id)}
                    style={{
                      flex: 1,
                      paddingVertical: 6,
                      borderRadius: 999,
                      alignItems: 'center',
                      backgroundColor: selected ? colors.accent : 'transparent',
                    }}
                  >
                    <Text
                      numberOfLines={1}
                      style={{
                        fontSize: 12,
                        fontWeight: '800',
                        color: selected ? colors.onAccent : 'rgba(255,255,255,0.78)',
                      }}
                    >
                      {tab.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Notion-style View Switcher: List | Board | Table */}
            <View
              style={{
                flexDirection: 'row',
                backgroundColor: colors.surfaceMuted,
                borderRadius: 999,
                padding: 3,
                gap: 2,
              }}
            >
              {(
                [
                  { id: 'list', label: 'List' },
                  { id: 'board', label: 'Board' },
                  { id: 'table', label: 'Table' },
                ] as const
              ).map((opt) => {
                const selected = viewMode === opt.id;
                return (
                  <Pressable
                    key={opt.id}
                    onPress={() => setViewMode(opt.id)}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    style={{
                      paddingHorizontal: 10,
                      paddingVertical: 5,
                      borderRadius: 999,
                      backgroundColor: selected ? colors.primary : 'transparent',
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 11.5,
                        fontWeight: '800',
                        color: selected ? colors.onPrimary : colors.inkSecondary,
                      }}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        {allTasks.length === 0 && planner.isPending ? (
          <ListCardSkeleton rows={4} />
        ) : allTasks.length === 0 && !planner.isPending ? (
          <EmptyState
            title="Belum ada tugas"
            message="Tambahkan tugas pertama untuk mulai merencanakan tenggat dan waktu belajarmu, atau impor langsung daftar tugas dari teman sekelas."
            action={
              <AppTextButton
                label="Impor tugas sekelas"
                onPress={() => openClassSheet('import')}
              />
            }
          />
        ) : filteredTasks.length === 0 && !planner.isPending ? (
          <EmptyState
            title="Tidak ada tugas yang cocok"
            message="Coba ubah kata kunci pencarian atau matikan filter yang aktif."
            action={
              <AppTextButton
                label="Tampilkan semua tugas"
                onPress={clearFilters}
              />
            }
          />
        ) : viewMode === 'board' ? (
          <TasksBoardView
            overdue={taskTab === 'completed' ? [] : groups.overdue}
            today={taskTab === 'completed' ? [] : groups.today}
            upcoming={taskTab === 'completed' ? [] : groups.upcoming}
            completed={taskTab === 'active' ? [] : groups.completed}
            locked={locked}
            onOpenTask={(taskId) => router.push(`/task/${taskId}`)}
            onToggleComplete={(task) => void handleMarkTaskComplete(task)}
          />
        ) : viewMode === 'table' ? (
          <TasksTableView
            tasks={
              taskTab === 'active'
                ? [...groups.overdue, ...groups.today, ...groups.upcoming]
                : taskTab === 'completed'
                  ? groups.completed
                  : filteredTasks
            }
            locked={locked}
            onOpenTask={(taskId) => router.push(`/task/${taskId}`)}
            onToggleComplete={(task) => void handleMarkTaskComplete(task)}
          />
        ) : (
          (
            (taskTab === 'active'
              ? ['overdue', 'today', 'upcoming']
              : taskTab === 'completed'
                ? ['completed']
                : ['overdue', 'today', 'upcoming', 'completed']) as GroupKey[]
          ).map(
            (key) => {
              const items = groups[key];
              if (items.length === 0) return null;
              const meta = GROUP_META[key];
              return (
                <View key={key} style={{ marginBottom: AppLayout.space16 }}>
                  <View style={{ marginBottom: AppLayout.space8 }}>
                    <StatusBadge
                      label={`${meta.label} (${items.length})`}
                      tone={meta.tone}
                    />
                  </View>
                  {items.map((task) => {
                    const completed = task.remainingMinutes === 0;
                    const started = startedTaskIds.has(task.id);
                    const contextHints = [
                      task.notes ? 'Ada catatan' : null,
                      task.referenceUrl ? 'Ada tautan' : null,
                    ].filter((x): x is string => x !== null);
                    return (
                      <PaperCard key={task.id}>
                        <View
                          style={{
                            flexDirection: 'row',
                            alignItems: 'flex-start',
                          }}
                        >
                          <Pressable
                            accessibilityRole="checkbox"
                            accessibilityState={{
                              checked: completed,
                              disabled: locked || completed,
                            }}
                            accessibilityLabel={
                              completed
                                ? `${task.title} sudah selesai`
                                : `Tandai ${task.title} selesai`
                            }
                            hitSlop={10}
                            disabled={locked || completed}
                            onPress={() => void handleMarkTaskComplete(task)}
                            style={{
                              width: 24,
                              height: 24,
                              borderRadius: 6,
                              borderWidth: 1.5,
                              borderColor: completed
                                ? colors.successInk
                                : locked
                                  ? colors.inkMuted
                                  : colors.outline,
                              backgroundColor: completed
                                ? colors.successInk
                                : 'transparent',
                              alignItems: 'center',
                              justifyContent: 'center',
                              marginRight: 12,
                              marginTop: 2,
                            }}
                          >
                            {completed ? (
                              <DesignIcon
                                name="check"
                                size={14}
                                color={colors.successBg}
                              />
                            ) : null}
                          </Pressable>

                          <Pressable
                            style={{ flex: 1 }}
                            onPress={() => router.push(`/task/${task.id}`)}
                          >
                            <View
                              style={{
                                flexDirection: 'row',
                                justifyContent: 'space-between',
                                alignItems: 'flex-start',
                              }}
                            >
                              <View style={{ flex: 1, marginRight: 8 }}>
                                <Text
                                  style={[
                                    uiTextStyles.titleMedium,
                                    { color: colors.ink },
                                  ]}
                                >
                                  {task.title}
                                </Text>
                                {task.course ? (
                                  <Text
                                    style={[
                                      uiTextStyles.bodySmall,
                                      {
                                        color: colors.inkSecondary,
                                        marginTop: 2,
                                      },
                                    ]}
                                  >
                                    {task.course}
                                  </Text>
                                ) : null}
                                <Text
                                  style={[
                                    uiTextStyles.bodySmall,
                                    {
                                      color:
                                        key === 'overdue'
                                          ? colors.dangerInk
                                          : colors.inkMuted,
                                      marginTop: 6,
                                    },
                                  ]}
                                >
                                  Tenggat: {dateTimeLabel(task.deadlineAt)}
                                </Text>
                                {contextHints.length > 0 ? (
                                  <Text
                                    style={[
                                      uiTextStyles.bodySmall,
                                      {
                                        color: colors.infoInk,
                                        fontWeight: '600',
                                        marginTop: 4,
                                      },
                                    ]}
                                  >
                                    {contextHints.join(' · ')}
                                  </Text>
                                ) : null}
                              </View>
                              <StatusBadge
                                label={
                                  completed
                                    ? 'Selesai'
                                    : `${task.remainingMinutes} mnt`
                                }
                                tone={completed ? 'success' : 'info'}
                              />
                            </View>

                            <View
                              style={{
                                flexDirection: 'row',
                                flexWrap: 'wrap',
                                gap: 6,
                                marginTop: 8,
                              }}
                            >
                              <StatusBadge
                                label={
                                  completed
                                    ? 'Selesai'
                                    : started
                                      ? 'Dalam proses'
                                      : 'Belum mulai'
                                }
                                tone={
                                  completed
                                    ? 'success'
                                    : started
                                      ? 'info'
                                      : 'neutral'
                                }
                                icon={
                                  completed
                                    ? 'checkCircle'
                                    : started
                                      ? 'clock'
                                      : 'calendar'
                                }
                              />
                              {task.focusMode !== 'standard' ? (
                                <StatusBadge
                                  label={FOCUS_MODE_META[task.focusMode].label}
                                  tone="neutral"
                                />
                              ) : null}
                              {task.subtasks.length > 0 ? (
                                <StatusBadge
                                  label={`Subtugas: ${subtaskProgressLabel(task)}`}
                                  tone="info"
                                  icon="checkCircle"
                                />
                              ) : null}
                            </View>
                          </Pressable>
                        </View>

                        <View
                          style={{
                            flexDirection: 'row',
                            justifyContent: 'flex-end',
                            flexWrap: 'wrap',
                            marginTop: AppLayout.space12,
                            gap: 6,
                          }}
                        >
                          {!completed ? (
                            <ActionChip
                              icon="checkCircle"
                              label={
                                completingTaskId === task.id
                                  ? 'Menyimpan…'
                                  : 'Selesai'
                              }
                              disabled={locked || completingTaskId !== null}
                              color={colors.successInk}
                              onPress={() => void handleMarkTaskComplete(task)}
                            />
                          ) : null}
                          <ActionChip
                            icon="copy"
                            label="+7 hari"
                            disabled={locked}
                            color={colors.inkSecondary}
                            onPress={async () => {
                              const ok = await planner.duplicateTask(task, 7);
                              if (ok) {
                                showToast({
                                  message: `"${task.title}" diduplikasi (+7 hari)`,
                                  tone: 'success',
                                });
                              }
                            }}
                          />
                          <ActionChip
                            icon="edit"
                            label="Ubah cepat"
                            disabled={locked}
                            color={colors.primary}
                            onPress={() => {
                              setQuickEditTask(task);
                              setQuickMinutes(task.remainingMinutes);
                            }}
                          />
                          <ActionChip
                            icon="trash"
                            label="Hapus"
                            disabled={locked}
                            color={colors.dangerInk}
                            onPress={() => setDeleteTarget(task)}
                          />
                        </View>
                      </PaperCard>
                    );
                  })}
                </View>
              );
            },
          )
        )}
      </PageContent>

      <BottomSheet
        visible={quickEditTask !== null}
        title={quickEditTask?.title ?? 'Ubah cepat tugas'}
        subtitle={
          quickEditTask?.course
            ? `${quickEditTask.course} · atur sisa menit`
            : 'Sesuaikan perkiraan sisa menit pengerjaan'
        }
        onClose={() => setQuickEditTask(null)}
      >
        <View style={{ gap: 12 }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              backgroundColor: colors.surfaceMuted,
              borderRadius: 14,
              padding: 12,
            }}
          >
            <AppButton
              label="-15m"
              secondary
              compact
              onPress={() => setQuickMinutes((m) => Math.max(0, m - 15))}
            />
            <Text
              style={[
                uiTextStyles.headlineSmall,
                { color: colors.ink, fontVariant: ['tabular-nums'] },
              ]}
            >
              {quickMinutes} menit
            </Text>
            <AppButton
              label="+15m"
              secondary
              compact
              onPress={() => setQuickMinutes((m) => m + 15)}
            />
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {[30, 60, 90, 120, 180].map((preset) => (
              <SelectChip
                key={preset}
                label={`${preset} mnt`}
                selected={quickMinutes === preset}
                onPress={() => setQuickMinutes(preset)}
              />
            ))}
          </View>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
            <View style={{ flex: 1 }}>
              <AppButton
                label="Detail penuh"
                secondary
                onPress={() => {
                  const t = quickEditTask;
                  setQuickEditTask(null);
                  if (t) router.push(`/task/${t.id}`);
                }}
              />
            </View>
            <View style={{ flex: 1 }}>
              <AppButton
                label="Simpan"
                icon="check"
                disabled={locked}
                onPress={async () => {
                  const t = quickEditTask;
                  setQuickEditTask(null);
                  if (!t) return;
                  const ok = await planner.saveTask({
                    id: t.id,
                    title: t.title,
                    course: t.course,
                    deadline: t.deadlineAt,
                    remaining: quickMinutes,
                    expectedRevision: planner.getLatestRevision(),
                  });
                  if (ok) {
                    showToast({
                      message: `Sisa menit "${t.title}" diubah ke ${quickMinutes} mnt`,
                      tone: 'success',
                    });
                  }
                }}
              />
            </View>
          </View>
        </View>
      </BottomSheet>

      <ClassTaskShareSheet
        visible={classSheetVisible}
        initialMode={classSheetMode}
        initialImportCode={initialImportCode}
        tasks={allTasks}
        locked={locked}
        onClose={() => setClassSheetVisible(false)}
        onImportTasks={handleImportClassTasks}
      />

      <ConfirmModal
        visible={deleteTarget !== null}
        title="Hapus tugas?"
        message={
          deleteTarget
            ? `Tugas "${deleteTarget.title}" dan seluruh sesi belajar terkait akan dihapus.`
            : ''
        }
        confirmLabel="Hapus tugas"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          const target = deleteTarget;
          setDeleteTarget(null);
          if (!target) return;
          const ok = await planner.deleteTask(target.id, {
            confirmed: true,
            expectedRevision: planner.getLatestRevision(),
          });
          if (ok) {
            if (target.remainingMinutes > 0) {
              showToast({
                message: `"${target.title}" dihapus`,
                tone: 'info',
                actionLabel: 'Urungkan',
                onAction: () => {
                  void planner.saveTask({
                    title: target.title,
                    course: target.course,
                    deadline: target.deadlineAt,
                    remaining: target.remainingMinutes,
                    notes: target.notes,
                    referenceUrl: target.referenceUrl,
                    focusMode: target.focusMode,
                    expectedRevision: planner.getLatestRevision(),
                  });
                },
              });
            } else {
              showToast({
                message: `"${target.title}" dihapus`,
                tone: 'info',
              });
            }
          }
        }}
      />
      <SmartImportModal
        visible={smartImportVisible}
        now={planner.now}
        onClose={() => setSmartImportVisible(false)}
        onImport={handleSmartImportTasks}
      />
    </>
  );
}

function ActionChip({
  icon,
  label,
  disabled,
  color,
  onPress,
}: {
  icon: 'checkCircle' | 'copy' | 'edit' | 'trash';
  label: string;
  disabled: boolean;
  color: string;
  onPress: () => void;
}) {
  const { colors } = useAppTheme();
  const fg = disabled ? colors.inkMuted : color;
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 10,
        paddingVertical: 6,
      }}
    >
      <DesignIcon name={icon} size={15} color={fg} />
      <Text
        style={[
          uiTextStyles.bodySmall,
          { color: fg, fontWeight: '700', marginLeft: 5 },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}
