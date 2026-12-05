import React, { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { useToast } from '../src/components/ToastProvider';
import {
  AppButton,
  AppTextField,
  Divider,
  ErrorNotice,
  FocusPanel,
  Notice,
  PageContent,
  PaperCard,
  SectionHeader,
  SelectChip,
  StatusBadge,
  uiTextStyles,
} from '../src/components/ui';
import {
  QUICK_DEADLINE_DAYS,
  QUICK_DURATION_MINUTES,
  STUDY_SLOT_PRESETS,
  StudySlotPreset,
  buildQuickSetupWindows,
  computeQuickDeadlineUtc,
} from '../src/planner/quickSetup';
import { WEEKDAYS_SHORT_ID, dateTimeLabel } from '../src/planner/time';
import { usePlanner } from '../src/state/PlannerContext';
import { useAppTheme } from '../src/theme/ThemeContext';
import { AppLayout } from '../src/theme/tokens';
import { safeGoBack } from '../src/utils/navigation';

export default function QuickSetupScreen() {
  const planner = usePlanner();
  const router = useRouter();
  const { showToast } = useToast();
  const { colors } = useAppTheme();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedPresets, setSelectedPresets] = useState<StudySlotPreset['id'][]>([
    'night',
  ]);
  const [selectedDays, setSelectedDays] = useState<number[]>([1, 2, 3, 4, 5, 6]);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskCourse, setTaskCourse] = useState('');
  const [deadlineDays, setDeadlineDays] = useState<number>(3);
  const [durationMinutes, setDurationMinutes] = useState<number>(60);
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const locked = submitting || planner.isPending || planner.isOfflineSnapshot;

  const togglePreset = (id: StudySlotPreset['id']) => {
    setSelectedPresets((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const toggleDay = (day: number) => {
    setSelectedDays((prev) =>
      prev.includes(day)
        ? prev.filter((d) => d !== day)
        : [...prev, day].sort((a, b) => a - b),
    );
  };

  const newWindows = useMemo(
    () =>
      buildQuickSetupWindows({
        presetIds: selectedPresets,
        weekdays: selectedDays,
        existingWindows: planner.snapshot.timeWindows,
      }),
    [selectedPresets, selectedDays, planner.snapshot.timeWindows],
  );

  const hasExistingActiveTasks = planner.snapshot.tasks.some(
    (t) => t.remainingMinutes > 0,
  );
  const willCreateTask = taskTitle.trim().length > 0;
  const computedDeadline = useMemo(
    () => computeQuickDeadlineUtc(planner.now, deadlineDays),
    [planner.now, deadlineDays],
  );

  const handleFinish = async () => {
    if (locked) return;
    setLocalError(null);
    if (
      newWindows.length === 0 &&
      planner.snapshot.timeWindows.length === 0
    ) {
      setLocalError('Pilih minimal 1 jam belajar dan 1 hari terlebih dahulu.');
      setStep(1);
      return;
    }

    setSubmitting(true);
    try {
      let addedWindows = 0;
      for (const win of newWindows) {
        const rev = planner.getLatestRevision();
        const ok = await planner.saveWindow(win, { expectedRevision: rev });
        if (!ok) {
          setLocalError(
            planner.getLatestError() ?? 'Gagal menyimpan sebagian waktu luang.',
          );
          return;
        }
        addedWindows += 1;
      }

      let addedTask = false;
      if (willCreateTask) {
        const rev = planner.getLatestRevision();
        const ok = await planner.saveTask({
          id: null,
          title: taskTitle.trim().slice(0, 120),
          course: taskCourse.trim().length > 0 ? taskCourse.trim().slice(0, 100) : null,
          deadline: computedDeadline,
          remaining: durationMinutes,
          focusMode: 'standard',
          expectedRevision: rev,
        });
        if (!ok) {
          setLocalError(
            planner.getLatestError() ?? 'Gagal menyimpan tugas pertama.',
          );
          return;
        }
        addedTask = true;
      }

      let scheduled = false;
      if ((willCreateTask || hasExistingActiveTasks) && !planner.hasStartedPlanned) {
        const previewOk = await planner.generatePreview();
        if (previewOk) {
          scheduled = await planner.confirmSchedule();
        }
      }

      showToast({
        message: scheduled
          ? `Setup selesai! ${addedWindows} waktu luang${addedTask ? ' + 1 tugas' : ''} & jadwal 14 hari siap dipakai.`
          : `Setup selesai! ${addedWindows} waktu luang${addedTask ? ' + 1 tugas' : ''} tersimpan.`,
        tone: 'success',
      });
      router.replace('/(tabs)/schedule');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Stack.Screen options={{ title: 'Mulai Cepat 30 Detik' }} />
      <PageContent>
        <FocusPanel
          eyebrow={`LANGKAH ${step} DARI 3`}
          icon="calendar"
          title={
            step === 1
              ? 'Kapan biasanya\nAnda luang belajar?'
              : step === 2
                ? 'Tugas terdekat\napa yang ada?'
                : 'Siap susun jadwal\n14 hari Anda!'
          }
          description={
            step === 1
              ? 'Pilih jam dan hari yang biasanya bisa Anda pakai untuk mengerjakan tugas.'
              : step === 2
                ? 'Catat 1 tugas dulu agar mesin langsung membuatkan sesi fokus pertama Anda.'
                : 'WaktuTugas akan menyimpan pengaturan ini dan langsung menyusun jadwal otomatis.'
          }
          footer={
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {[1, 2, 3].map((n) => (
                <StatusBadge
                  key={n}
                  label={`Langkah ${n}`}
                  tone={step === n ? 'success' : step > n ? 'info' : 'neutral'}
                />
              ))}
            </View>
          }
        />

        <ErrorNotice message={localError ?? planner.error} />

        {step === 1 ? (
          <PaperCard>
            <SectionHeader
              title="1. Pilih jam belajar"
              subtitle="Boleh pilih lebih dari satu rentang jam (WIB)."
            />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {STUDY_SLOT_PRESETS.map((preset) => (
                <SelectChip
                  key={preset.id}
                  label={`${preset.label} (${preset.rangeLabel})`}
                  selected={selectedPresets.includes(preset.id)}
                  onPress={() => togglePreset(preset.id)}
                />
              ))}
            </View>

            <Divider />

            <SectionHeader
              title="2. Pilih hari aktif"
              subtitle="Jadwal belajar hanya akan ditempatkan pada hari yang dipilih."
            />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {[1, 2, 3, 4, 5, 6, 7].map((day) => (
                <SelectChip
                  key={day}
                  label={WEEKDAYS_SHORT_ID[day - 1]}
                  selected={selectedDays.includes(day)}
                  onPress={() => toggleDay(day)}
                />
              ))}
            </View>

            <View style={{ flexDirection: 'row', gap: 8, marginTop: AppLayout.space16 }}>
              <View style={{ flex: 1 }}>
                <AppButton
                  label="Batal"
                  secondary
                  onPress={() => safeGoBack(router, '/(tabs)/home')}
                />
              </View>
              <View style={{ flex: 1 }}>
                <AppButton
                  label="Lanjut"
                  icon="arrowRight"
                  disabled={selectedPresets.length === 0 || selectedDays.length === 0}
                  onPress={() => setStep(2)}
                />
              </View>
            </View>
          </PaperCard>
        ) : null}

        {step === 2 ? (
          <PaperCard>
            <SectionHeader
              title="Catat tugas terdekat"
              subtitle={
                hasExistingActiveTasks
                  ? 'Opsional — Anda sudah punya tugas aktif, boleh langsung klik Lanjut.'
                  : 'Cukup isi judul singkat, tenggat, dan perkiraan lama pengerjaan.'
              }
            />
            <AppTextField
              label="Judul tugas"
              value={taskTitle}
              onChangeText={setTaskTitle}
              placeholder="Contoh: Makalah Basis Data"
              maxLength={120}
            />
            <AppTextField
              label="Mata kuliah (opsional)"
              value={taskCourse}
              onChangeText={setTaskCourse}
              placeholder="Contoh: Sistem Informasi"
              maxLength={100}
            />

            <Text
              style={[
                uiTextStyles.bodySmall,
                { color: colors.inkSecondary, fontWeight: '700', marginTop: 8, marginBottom: 6 },
              ]}
            >
              Tenggat waktu (pukul 23:59 WIB)
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
              {QUICK_DEADLINE_DAYS.map((d) => (
                <SelectChip
                  key={d}
                  label={d === 1 ? 'Besok' : `${d} hari lagi`}
                  selected={deadlineDays === d}
                  onPress={() => setDeadlineDays(d)}
                />
              ))}
            </View>

            <Text
              style={[
                uiTextStyles.bodySmall,
                { color: colors.inkSecondary, fontWeight: '700', marginBottom: 6 },
              ]}
            >
              Perkiraan lama pengerjaan
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {QUICK_DURATION_MINUTES.map((m) => (
                <SelectChip
                  key={m}
                  label={`${m} mnt`}
                  selected={durationMinutes === m}
                  onPress={() => setDurationMinutes(m)}
                />
              ))}
            </View>

            <View style={{ flexDirection: 'row', gap: 8, marginTop: AppLayout.space16 }}>
              <View style={{ flex: 1 }}>
                <AppButton
                  label="Kembali"
                  secondary
                  onPress={() => setStep(1)}
                />
              </View>
              <View style={{ flex: 1 }}>
                <AppButton
                  label="Lanjut"
                  icon="arrowRight"
                  onPress={() => setStep(3)}
                />
              </View>
            </View>
          </PaperCard>
        ) : null}

        {step === 3 ? (
          <PaperCard>
            <SectionHeader
              title="Ringkasan setup Anda"
              subtitle="Periksa singkat sebelum jadwal otomatis disusun."
            />
            <View style={{ gap: 8, marginBottom: AppLayout.space12 }}>
              <Text style={[uiTextStyles.bodyMedium, { color: colors.ink }]}>
                • Waktu luang baru: <Text style={{ fontWeight: '700' }}>{newWindows.length} rentang</Text>{' '}
                ({selectedPresets.map((id) => STUDY_SLOT_PRESETS.find((p) => p.id === id)?.label).join(', ')} · {selectedDays.length} hari/minggu)
              </Text>
              <Text style={[uiTextStyles.bodyMedium, { color: colors.ink }]}>
                • Tugas baru:{' '}
                <Text style={{ fontWeight: '700' }}>
                  {willCreateTask
                    ? `${taskTitle.trim()} (${durationMinutes} mnt · tenggat ${dateTimeLabel(computedDeadline)})`
                    : 'Tidak menambah tugas baru'}
                </Text>
              </Text>
              <Text style={[uiTextStyles.bodySmall, { color: colors.inkSecondary }]}>
                Setelah ini Anda tetap bisa menambah jadwal kuliah atau menyinkronkan Google Calendar kapan saja.
              </Text>
            </View>

            {planner.isOfflineSnapshot ? (
              <Notice
                title="Sedang luring"
                message="Sambungkan internet untuk menyimpan setup ke akun cloud Anda."
                tone="warning"
              />
            ) : null}

            <View style={{ flexDirection: 'row', gap: 8, marginTop: AppLayout.space8 }}>
              <View style={{ flex: 1 }}>
                <AppButton
                  label="Kembali"
                  secondary
                  disabled={locked}
                  onPress={() => setStep(2)}
                />
              </View>
              <View style={{ flex: 1 }}>
                <AppButton
                  label={submitting ? 'Menyusun…' : 'Buat Jadwal'}
                  icon="checkCircle"
                  loading={submitting}
                  disabled={locked}
                  onPress={() => void handleFinish()}
                />
              </View>
            </View>
          </PaperCard>
        ) : null}
      </PageContent>
    </>
  );
}
