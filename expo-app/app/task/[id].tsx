import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import {
  DatePickerField,
  TimePickerField,
} from '../../src/components/DateTimePickerField';
import { DesignIcon } from '../../src/components/DesignIcon';
import { TaskNoteWorkspace } from '../../src/components/TaskNoteWorkspace';
import { useToast } from '../../src/components/ToastProvider';
import {
  AppButton,
  AppTextButton,
  AppTextField,
  Divider,
  ErrorNotice,
  FormActions,
  Notice,
  PageContent,
  PaperCard,
  SectionHeader,
  SelectChip,
  StatusBadge,
  uiTextStyles,
} from '../../src/components/ui';
import {
  COURSE_TASK_TEMPLATES,
  CourseTaskTemplate,
} from '../../src/planner/noteBlocks';
import { suggestCapacityMinutes } from '../../src/planner/estimationCalibration';
import { suggestSubtaskBreakdown } from '../../src/planner/subtaskBreakdown';
import {
  FOCUS_MODES,
  FOCUS_MODE_META,
  FocusMode,
  Subtask,
  subtaskProgressLabel,
} from '../../src/planner/models';
import {
  parseDateKeyParts,
  toWibParts,
  wibDateKey,
  wibDateToUtc,
} from '../../src/planner/time';
import { usePlanner } from '../../src/state/PlannerContext';
import { useAppTheme } from '../../src/theme/ThemeContext';
import { AppLayout } from '../../src/theme/tokens';
import { safeGoBack } from '../../src/utils/navigation';

export default function TaskFormScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const isNew = !id || id === 'new';
  const planner = usePlanner();
  const router = useRouter();
  const { showToast } = useToast();
  const { colors, isDark } = useAppTheme();

  const existingTask = isNew ? undefined : planner.taskById(id);

  const defaultDeadline =
    existingTask?.deadlineAt ??
    new Date(planner.now.getTime() + 24 * 60 * 60 * 1000);
  const initialWib = toWibParts(defaultDeadline);

  const [title, setTitle] = useState(existingTask?.title ?? '');
  const [course, setCourse] = useState(existingTask?.course ?? '');
  const [remainingText, setRemainingText] = useState(
    existingTask ? String(existingTask.remainingMinutes) : '60',
  );
  const [focusMode, setFocusMode] = useState<FocusMode>(
    existingTask?.focusMode ?? 'standard',
  );
  const [notes, setNotes] = useState(existingTask?.notes ?? '');
  const [referenceUrl, setReferenceUrl] = useState(
    existingTask?.referenceUrl ?? '',
  );
  const [deadlineDateKey, setDeadlineDateKey] = useState(
    wibDateKey(defaultDeadline),
  );
  const [deadlineMinute, setDeadlineMinute] = useState(
    initialWib.hour * 60 + initialWib.minute,
  );
  const [revision, setRevision] = useState(planner.snapshot.revision);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [editingSubtaskId, setEditingSubtaskId] = useState<string | null>(null);
  const [editSubtaskTitle, setEditSubtaskTitle] = useState('');
  const [showEstimatePrompt, setShowEstimatePrompt] = useState(false);
  const [breakingDown, setBreakingDown] = useState(false);

  const [touched, setTouched] = useState<{
    title?: boolean;
    remaining?: boolean;
    referenceUrl?: boolean;
  }>({});
  const [submitted, setSubmitted] = useState(false);

  const clearError = planner.clearError;
  useEffect(() => {
    clearError();
  }, [clearError]);

  const currentDeadlineUtc = useMemo(() => {
    const parts = parseDateKeyParts(deadlineDateKey);
    if (!parts) return existingTask?.deadlineAt ?? defaultDeadline;
    const h = Math.floor(deadlineMinute / 60);
    const m = deadlineMinute % 60;
    return wibDateToUtc(parts.year, parts.month, parts.day, h, m);
  }, [deadlineDateKey, deadlineMinute, existingTask, defaultDeadline]);

  if (!isNew && !existingTask) {
    return (
      <PageContent>
        <Text style={[uiTextStyles.bodyLarge, { color: colors.ink }]}>
          Tugas tidak ditemukan.
        </Text>
      </PageContent>
    );
  }

  const locked = planner.isPending || planner.isOfflineSnapshot;
  const unknown =
    planner.errorCode === 'TIMEOUT' || planner.errorCode === 'UNKNOWN_ERROR';

  const calibration = planner.estimationCalibration(
    course.trim().length > 0 ? course.trim() : null,
  );
  const currentEstimateNum = Number(remainingText.trim());
  const suggestedMinutes =
    calibration && Number.isInteger(currentEstimateNum) && currentEstimateNum > 0
      ? suggestCapacityMinutes(calibration, currentEstimateNum)
      : null;

  const computeErrors = (vals?: {
    title?: string;
    remainingText?: string;
    referenceUrl?: string;
  }) => {
    const tVal = (vals?.title ?? title).trim();
    const rRaw = (vals?.remainingText ?? remainingText).trim();
    const uVal = (vals?.referenceUrl ?? referenceUrl).trim();
    const errs: {
      title?: string;
      remaining?: string;
      referenceUrl?: string;
    } = {};
    if (tVal.length === 0) {
      errs.title = 'Nama wajib diisi.';
    } else if (tVal.length > 120) {
      errs.title = 'Nama maksimal 120 karakter.';
    }
    const parsedRem = Number(rRaw);
    if (
      rRaw.length === 0 ||
      !Number.isInteger(parsedRem) ||
      parsedRem < (isNew ? 1 : 0)
    ) {
      errs.remaining = isNew
        ? 'Masukkan menit bulat positif.'
        : 'Masukkan menit bulat nonnegatif.';
    }
    if (uVal.length > 0) {
      if (uVal.length > 500) {
        errs.referenceUrl = 'Tautan maksimal 500 karakter.';
      } else if (!/^https?:\/\//i.test(uVal)) {
        errs.referenceUrl = 'Tautan harus diawali http:// atau https://';
      }
    }
    return errs;
  };

  const liveErrors = computeErrors();
  const fieldErrors = {
    title: submitted || touched.title ? liveErrors.title : undefined,
    remaining: submitted || touched.remaining ? liveErrors.remaining : undefined,
    referenceUrl:
      submitted || touched.referenceUrl ? liveErrors.referenceUrl : undefined,
  };
  const titleValid = title.trim().length > 0 && !liveErrors.title;
  const remainingValid =
    remainingText.trim().length > 0 && !liveErrors.remaining;

  const validate = (): boolean => {
    setSubmitted(true);
    return Object.keys(liveErrors).length === 0;
  };

  const handleSave = async () => {
    if (!validate()) return;
    const { year, month, day } = parseDateKeyParts(deadlineDateKey);
    const deadlineUtc = wibDateToUtc(
      year,
      month,
      day,
      Math.floor(deadlineMinute / 60),
      deadlineMinute % 60,
    );
    const payload = {
      id: isNew ? null : id,
      title: title.trim(),
      course: course.trim().length === 0 ? null : course.trim(),
      deadline: deadlineUtc,
      remaining: Number(remainingText.trim()),
      focusMode,
      notes: notes.trim().length === 0 ? null : notes.trim(),
      referenceUrl:
        referenceUrl.trim().length === 0 ? null : referenceUrl.trim(),
    };
    const rev = planner.getLatestRevision();
    let ok = await planner.saveTask({ ...payload, expectedRevision: rev });
    if (!ok) {
      const refreshedRev = planner.getLatestRevision();
      if (refreshedRev !== rev) {
        ok = await planner.saveTask({
          ...payload,
          expectedRevision: refreshedRev,
        });
      }
    }
    if (ok) {
      setRevision(planner.getLatestRevision());
      safeGoBack(router, '/(tabs)/tasks');
    }
  };

  const handleAddSubtask = async () => {
    if (!existingTask || newSubtaskTitle.trim().length === 0 || locked) return;
    const rev = planner.getLatestRevision();
    const ok = await planner.saveSubtask({
      taskId: existingTask.id,
      title: newSubtaskTitle.trim(),
      isCompleted: false,
      expectedRevision: rev,
    });
    if (ok) {
      setRevision(planner.getLatestRevision());
      setNewSubtaskTitle('');
    }
  };

  const handleToggleSubtask = async (sub: Subtask) => {
    if (!existingTask || locked) return;
    const nextDone = !sub.isCompleted;
    const ok = await planner.saveSubtask({
      taskId: existingTask.id,
      subtaskId: sub.id,
      title: sub.title,
      isCompleted: nextDone,
      expectedRevision: planner.getLatestRevision(),
    });
    if (ok) {
      setRevision(planner.getLatestRevision());
      if (nextDone) setShowEstimatePrompt(true);
    }
  };

  const handleRenameSubtask = async (sub: Subtask) => {
    if (!existingTask || editSubtaskTitle.trim().length === 0 || locked) return;
    const ok = await planner.saveSubtask({
      taskId: existingTask.id,
      subtaskId: sub.id,
      title: editSubtaskTitle.trim(),
      isCompleted: sub.isCompleted,
      expectedRevision: planner.getLatestRevision(),
    });
    if (ok) {
      setRevision(planner.getLatestRevision());
      setEditingSubtaskId(null);
    }
  };

  const handleAutoBreakdown = async () => {
    if (!existingTask || locked || breakingDown) return;
    const { steps } = suggestSubtaskBreakdown({
      title: title.trim() || existingTask.title,
      course: course.trim() || existingTask.course,
      remainingMinutes:
        Number.isInteger(currentEstimateNum) && currentEstimateNum > 0
          ? currentEstimateNum
          : existingTask.remainingMinutes,
      existingSubtasks: existingTask.subtasks,
    });
    if (steps.length === 0) {
      showToast({
        message: 'Semua saran langkah kecil sudah ada di daftar subtugas.',
        tone: 'info',
      });
      return;
    }
    setBreakingDown(true);
    try {
      let added = 0;
      for (const stepTitle of steps) {
        const rev = planner.getLatestRevision();
        const ok = await planner.saveSubtask({
          taskId: existingTask.id,
          title: stepTitle,
          isCompleted: false,
          expectedRevision: rev,
        });
        if (!ok) break;
        added += 1;
        setRevision(planner.getLatestRevision());
      }
      if (added > 0) {
        showToast({
          message: `${added} langkah kecil berhasil ditambahkan untuk tugas ini!`,
          tone: 'success',
        });
      }
    } finally {
      setBreakingDown(false);
    }
  };

  const handleDeleteSubtask = async (sub: Subtask) => {
    if (!existingTask || locked) return;
    const ok = await planner.deleteSubtask({
      taskId: existingTask.id,
      subtaskId: sub.id,
      expectedRevision: planner.getLatestRevision(),
    });
    if (ok) {
      setRevision(planner.getLatestRevision());
      if (editingSubtaskId === sub.id) setEditingSubtaskId(null);
    }
  };

  return (
    <>
      <Stack.Screen
        options={{ title: isNew ? 'Tambah tugas' : 'Ubah tugas' }}
      />
      <PageContent
        actions={
          <FormActions
            label={planner.isPending ? 'Menyimpan…' : 'Simpan tugas'}
            saveDisabled={locked || unknown}
            cancelDisabled={planner.isPending}
            loading={planner.isPending}
            onSave={() => void handleSave()}
            onCancel={() => safeGoBack(router, '/(tabs)/tasks')}
          />
        }
      >
        {planner.isPending ? (
          <Notice
            title="Sedang menyimpan"
            message="Jangan kirim ulang. Keberhasilan belum dikonfirmasi."
            tone="info"
          />
        ) : unknown ? (
          <Notice
            title="Hasil simpan belum pasti"
            message="Isian tetap ada. Periksa daftar tugas terbaru sebelum mengirim ulang agar tidak membuat tugas ganda."
            tone="warning"
            action={
              <AppButton
                label="Periksa daftar tugas"
                secondary
                compact
                disabled={locked}
                onPress={async () => {
                  const ok = await planner.fetchSnapshot();
                  if (ok && !planner.isOfflineNow()) {
                    safeGoBack(router, '/(tabs)/tasks');
                  }
                }}
              />
            }
          />
        ) : planner.error ? (
          <ErrorNotice message={planner.error} />
        ) : (
          <Notice
            title="Jadwal tidak berubah otomatis"
            message="Setelah mengubah tugas, hitung pratinjau dan konfirmasi untuk mengganti sesi rencana."
            tone="info"
          />
        )}

        {isNew ? (
          <PaperCard>
            <Text
              style={[
                uiTextStyles.bodySmall,
                {
                  color: colors.inkSecondary,
                  fontWeight: '700',
                  marginBottom: 8,
                },
              ]}
            >
              Template tugas sekali klik
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ flexDirection: 'row', gap: 6 }}
            >
              {COURSE_TASK_TEMPLATES.map((tpl: CourseTaskTemplate) => (
                <SelectChip
                  key={tpl.id}
                  label={`${tpl.label} · ${tpl.estimatedMinutes}m`}
                  selected={false}
                  disabled={locked}
                  onPress={() => {
                    if (title.trim().length === 0) {
                      setTitle(tpl.defaultTitle);
                    }
                    setRemainingText(String(tpl.estimatedMinutes));
                    setFocusMode(tpl.focusMode);
                    setNotes(tpl.notes());
                    setTouched((prev) => ({
                      ...prev,
                      title: true,
                      remaining: true,
                    }));
                    showToast({
                      message: `Template "${tpl.label}" diterapkan!`,
                      tone: 'success',
                    });
                  }}
                />
              ))}
            </ScrollView>
          </PaperCard>
        ) : null}

        <PaperCard>
          <SectionHeader title="Detail tugas" />
          <AppTextField
            label="Nama tugas *"
            value={title}
            onChangeText={(next) => {
              setTitle(next);
              setTouched((prev) => ({ ...prev, title: true }));
            }}
            editable={!locked}
            maxLength={120}
            placeholder="Contoh: Laporan praktikum"
            errorText={fieldErrors.title}
            trailing={
              touched.title && titleValid ? (
                <DesignIcon
                  name="checkCircle"
                  size={18}
                  color={colors.successInk}
                />
              ) : undefined
            }
          />
          <AppTextField
            label="Mata kuliah (opsional)"
            value={course}
            onChangeText={setCourse}
            editable={!locked}
            maxLength={100}
            placeholder="Contoh: Pemrograman Berbasis Platform"
          />
          <AppTextField
            label="Perkiraan sisa pengerjaan (menit) *"
            value={remainingText}
            onChangeText={(next) => {
              setRemainingText(next);
              setTouched((prev) => ({ ...prev, remaining: true }));
            }}
            editable={!locked}
            keyboardType="number-pad"
            helperText={
              isNew
                ? 'Masukkan bilangan bulat positif (mis. 60, 120, 240).'
                : 'Masukkan 0 jika tugas sudah selesai sepenuhnya.'
            }
            errorText={fieldErrors.remaining}
            trailing={
              touched.remaining && remainingValid ? (
                <DesignIcon
                  name="checkCircle"
                  size={18}
                  color={colors.successInk}
                />
              ) : undefined
            }
          />

          {/* Kalibrasi Bias Estimasi Pribadi */}
          {calibration &&
          suggestedMinutes !== null &&
          suggestedMinutes !== currentEstimateNum ? (
            <Notice
              title={`Saran kalibrasi estimasi (${calibration.realityFactor.toFixed(2)}x)`}
              message={`Berdasarkan ${calibration.sampleCount} sesi${calibration.courseLabel ? ` di ${calibration.courseLabel}` : ''}, perkiraan ${currentEstimateNum} mnt cenderung membutuhkan sekitar ${suggestedMinutes} mnt.`}
              tone="info"
              action={
                <View style={{ alignItems: 'flex-start' }}>
                  <AppTextButton
                    label={`Terapkan ${suggestedMinutes} menit`}
                    disabled={locked}
                    onPress={() => setRemainingText(String(suggestedMinutes))}
                  />
                </View>
              }
            />
          ) : null}

          <View style={{ marginTop: AppLayout.space4 }}>
            <DatePickerField
              label="Tanggal tenggat (WIB)"
              dateKey={deadlineDateKey}
              onChange={setDeadlineDateKey}
              disabled={locked}
            />
            <TimePickerField
              label="Jam tenggat (WIB)"
              minuteOfDay={deadlineMinute}
              onChange={setDeadlineMinute}
              disabled={locked}
            />
          </View>
        </PaperCard>

        {/* Jenis Fokus Anti-Fragmentasi */}
        <PaperCard>
          <SectionHeader
            title="Jenis fokus"
            subtitle="Mode Fokus mendalam menjaga agar tugas tidak dipecah ke slot singkat < 45 menit."
          />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {FOCUS_MODES.map((m) => (
              <SelectChip
                key={m}
                label={FOCUS_MODE_META[m].label}
                selected={focusMode === m}
                disabled={locked}
                onPress={() => setFocusMode(m)}
              />
            ))}
          </View>
        </PaperCard>

        {/* Workspace Catatan & Checklist ala Notion + Study Copilot + Tautan Referensi */}
        <PaperCard>
          <TaskNoteWorkspace
            value={notes}
            onChangeText={setNotes}
            disabled={locked}
            taskTitle={title}
            taskCourse={course}
            deadlineAt={currentDeadlineUtc}
            onApplyEstimate={(est) => {
              setRemainingText(String(est.minutes));
              setFocusMode(est.focusMode);
              setTouched((prev) => ({ ...prev, remaining: true }));
              showToast({
                message: `Copilot: ~${est.minutes}m (${est.sessionPlan}). ${est.reason}`,
                tone: 'success',
              });
            }}
          />
          <AppTextField
            label="Tautan referensi (opsional)"
            value={referenceUrl}
            onChangeText={(next) => {
              setReferenceUrl(next);
              setTouched((prev) => ({ ...prev, referenceUrl: true }));
            }}
            editable={!locked}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            maxLength={500}
            placeholder="https://..."
            errorText={fieldErrors.referenceUrl}
            trailing={
              referenceUrl.trim().length > 0 ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Salin tautan referensi"
                  hitSlop={8}
                  onPress={async () => {
                    try {
                      await Clipboard.setStringAsync(referenceUrl.trim());
                      showToast({
                        message: 'Tautan referensi berhasil disalin.',
                        tone: 'success',
                      });
                    } catch {
                      showToast({
                        message: 'Gagal menyalin tautan.',
                        tone: 'danger',
                      });
                    }
                  }}
                  style={{ padding: 6 }}
                >
                  <DesignIcon
                    name="copy"
                    size={16}
                    color={isDark ? colors.onPrimarySoft : colors.primary}
                  />
                </Pressable>
              ) : undefined
            }
          />
        </PaperCard>

        {/* Subtugas 1 Tingkat (tersedia saat mengubah tugas tersimpan) */}
        {!isNew && existingTask ? (
          <PaperCard>
            <SectionHeader
              title="Subtugas"
              subtitle={
                existingTask.subtasks.length === 0
                  ? 'Pecah tugas besar menjadi langkah kecil yang konkret.'
                  : subtaskProgressLabel(existingTask)
              }
              trailing={
                existingTask.subtasks.length > 0 ? (
                  <StatusBadge
                    label={`${existingTask.subtasks.filter((s) => s.isCompleted).length}/${existingTask.subtasks.length}`}
                    tone="info"
                  />
                ) : undefined
              }
            />

            {showEstimatePrompt ? (
              <Notice
                title="Subtugas selesai"
                message="Pertimbangkan memperbarui sisa perkiraan menit pengerjaan jika sebagian besar langkah telah rampung."
                tone="success"
              />
            ) : null}

            <View style={{ marginBottom: 10 }}>
              <AppButton
                label={
                  breakingDown
                    ? 'Memecah langkah…'
                    : existingTask.subtasks.length === 0
                      ? 'Pecah tugas otomatis jadi langkah kecil'
                      : 'Tambah saran langkah kecil otomatis'
                }
                icon="checkCircle"
                secondary
                compact
                loading={breakingDown}
                disabled={locked || breakingDown}
                onPress={() => void handleAutoBreakdown()}
              />
            </View>

            {existingTask.subtasks.map((sub, idx) => (
              <View key={sub.id}>
                {editingSubtaskId === sub.id ? (
                  <View style={{ paddingVertical: 8 }}>
                    <AppTextField
                      label="Ubah nama subtugas"
                      value={editSubtaskTitle}
                      onChangeText={setEditSubtaskTitle}
                      maxLength={120}
                    />
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <View style={{ flex: 1 }}>
                        <AppButton
                          label="Batal"
                          secondary
                          compact
                          onPress={() => setEditingSubtaskId(null)}
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <AppButton
                          label="Simpan"
                          compact
                          disabled={locked}
                          onPress={() => void handleRenameSubtask(sub)}
                        />
                      </View>
                    </View>
                  </View>
                ) : (
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      paddingVertical: 8,
                    }}
                  >
                    <Pressable
                      disabled={locked}
                      onPress={() => void handleToggleSubtask(sub)}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        flex: 1,
                      }}
                    >
                      <View
                        style={{
                          width: 22,
                          height: 22,
                          borderRadius: 6,
                          borderWidth: 1.5,
                          borderColor: sub.isCompleted
                            ? colors.successInk
                            : colors.outline,
                          backgroundColor: sub.isCompleted
                            ? colors.successInk
                            : 'transparent',
                          alignItems: 'center',
                          justifyContent: 'center',
                          marginRight: 10,
                        }}
                      >
                        {sub.isCompleted ? (
                          <DesignIcon
                            name="check"
                            size={14}
                            color={isDark ? colors.canvas : colors.onPrimary}
                          />
                        ) : null}
                      </View>
                      <Text
                        style={[
                          uiTextStyles.bodyMedium,
                          {
                            color: sub.isCompleted
                              ? colors.inkMuted
                              : colors.ink,
                            textDecorationLine: sub.isCompleted
                              ? 'line-through'
                              : 'none',
                            flex: 1,
                          },
                        ]}
                      >
                        {sub.title}
                      </Text>
                    </Pressable>
                    <Pressable
                      disabled={locked}
                      accessibilityRole="button"
                      accessibilityLabel={`Ubah subtugas ${sub.title}`}
                      hitSlop={6}
                      onPress={() => {
                        setEditingSubtaskId(sub.id);
                        setEditSubtaskTitle(sub.title);
                      }}
                      style={{ padding: 8 }}
                    >
                      <DesignIcon
                        name="edit"
                        size={15}
                        color={colors.inkSecondary}
                      />
                    </Pressable>
                    <Pressable
                      disabled={locked}
                      accessibilityRole="button"
                      accessibilityLabel={`Hapus subtugas ${sub.title}`}
                      hitSlop={6}
                      onPress={() => void handleDeleteSubtask(sub)}
                      style={{ padding: 8 }}
                    >
                      <DesignIcon
                        name="trash"
                        size={15}
                        color={colors.dangerInk}
                      />
                    </Pressable>
                  </View>
                )}
                {idx < existingTask.subtasks.length - 1 ? <Divider /> : null}
              </View>
            ))}

            <View style={{ marginTop: AppLayout.space12 }}>
              <AppTextField
                label="Tambah subtugas baru"
                value={newSubtaskTitle}
                onChangeText={setNewSubtaskTitle}
                editable={!locked}
                maxLength={120}
                placeholder="Contoh: Buat skema tabel"
                onSubmitEditing={() => void handleAddSubtask()}
              />
              <AppButton
                label="Tambah subtugas"
                icon="plus"
                secondary
                compact
                disabled={locked || newSubtaskTitle.trim().length === 0}
                onPress={() => void handleAddSubtask()}
              />
            </View>
          </PaperCard>
        ) : null}
      </PageContent>
    </>
  );
}
