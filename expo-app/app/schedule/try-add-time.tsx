import React, { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  DatePickerField,
  TimePickerField,
} from '../../src/components/DateTimePickerField';
import {
  AppButton,
  ErrorNotice,
  FormActions,
  Notice,
  PageContent,
  PageHeading,
  PaperCard,
  SectionHeader,
  StatusBadge,
  uiTextStyles,
} from '../../src/components/ui';
import { simulateCapacityAddition } from '../../src/planner/capacitySimulation';
import { createTimeWindow } from '../../src/planner/models';
import { wibDateKey } from '../../src/planner/time';
import { usePlanner } from '../../src/state/PlannerContext';
import { useAppTheme } from '../../src/theme/ThemeContext';
import { AppLayout } from '../../src/theme/tokens';
import { safeGoBack } from '../../src/utils/navigation';

export default function TryAddTimeScreen() {
  const params = useLocalSearchParams<{
    taskId: string;
    shortfall?: string;
    date?: string;
    startMinute?: string;
    endMinute?: string;
  }>();
  const planner = usePlanner();
  const router = useRouter();
  const { colors } = useAppTheme();

  const task = params.taskId ? planner.taskById(params.taskId) : undefined;
  const shortfallMinutes = Number(params.shortfall ?? 60) || 60;
  const defaultStart = params.startMinute ? Number(params.startMinute) : 1140;
  const defaultEnd = params.endMinute
    ? Number(params.endMinute)
    : Math.min(defaultStart + Math.min(shortfallMinutes, 180), 1440);

  const [dateKey, setDateKey] = useState(params.date ?? wibDateKey(planner.now));
  const [startMinute, setStartMinute] = useState(defaultStart);
  const [endMinute, setEndMinute] = useState(defaultEnd);
  const [baselineRevision] = useState(planner.snapshot.revision);
  const [isSaving, setIsSaving] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [saveDonePreviewFailed, setSaveDonePreviewFailed] = useState(false);

  const simulation = useMemo(() => {
    if (!task || startMinute >= endMinute) return null;
    try {
      const candidate = createTimeWindow({
        id: `candidate-sim-${baselineRevision + 1}`,
        date: dateKey,
        startMinute,
        endMinute,
      });
      return simulateCapacityAddition({
        snapshot: planner.snapshot,
        now: planner.now,
        targetTask: task,
        candidateWindow: candidate,
        baselinePreview: planner.preview,
      });
    } catch {
      return null;
    }
  }, [
    baselineRevision,
    dateKey,
    endMinute,
    planner.now,
    planner.preview,
    planner.snapshot,
    startMinute,
    task,
  ]);

  if (!task) {
    return (
      <PageContent>
        <Notice title="Tugas tidak ditemukan" tone="danger" />
      </PageContent>
    );
  }

  const locked =
    isSaving || planner.isPending || saveDonePreviewFailed || planner.isOfflineSnapshot;

  const handleSave = async () => {
    setLocalError(null);
    if (planner.isOfflineSnapshot) {
      setLocalError('Mode luring hanya baca. Tidak dapat menyimpan slot baru.');
      return;
    }
    if (planner.snapshot.revision !== baselineRevision) {
      setLocalError(
        'Data jadwal telah diperbarui di tempat lain. Silakan tinjau kembali hasil terbaru.',
      );
      return;
    }
    if (endMinute <= startMinute) {
      setLocalError('Jam selesai harus setelah jam mulai.');
      return;
    }

    setIsSaving(true);
    const rev = planner.getLatestRevision();
    const ok = await planner.saveWindow(
      createTimeWindow({
        id: `window-${rev + 1}-${dateKey}`,
        date: dateKey,
        startMinute,
        endMinute,
      }),
      { expectedRevision: rev },
    );
    if (!ok) {
      setIsSaving(false);
      setLocalError(planner.getLatestError() ?? 'Gagal menyimpan slot waktu.');
      return;
    }

    const previewOk = await planner.generatePreview();
    setIsSaving(false);
    if (previewOk) {
      router.replace('/schedule/preview');
    } else {
      setSaveDonePreviewFailed(true);
    }
  };

  return (
    <PageContent
      actions={
        saveDonePreviewFailed ? (
          <AppButton
            label="Buka Jadwal"
            icon="check"
            onPress={() => router.replace('/(tabs)/schedule')}
          />
        ) : (
          <FormActions
            label={isSaving ? 'Menyimpan…' : 'Simpan slot'}
            saveDisabled={locked || !simulation}
            cancelDisabled={isSaving}
            loading={isSaving}
            onSave={() => void handleSave()}
            onCancel={() => safeGoBack(router, '/(tabs)/schedule')}
          />
        )
      }
    >
      <PageHeading
        title={`Coba tambah waktu\n${task.title}`}
        subtitle="Simulasikan dampak penambahan satu slot sebelum menyimpannya."
      />

      <ErrorNotice message={localError} />

      {saveDonePreviewFailed ? (
        <Notice
          title="Slot tersimpan, pratinjau perlu dihitung ulang"
          message="Buka tab Jadwal lalu tekan Hitung pratinjau untuk melihat rencana terbaru."
          tone="warning"
        />
      ) : null}

      <PaperCard>
        <SectionHeader title="Kandidat slot tambahan" />
        <DatePickerField
          label="Tanggal (WIB)"
          dateKey={dateKey}
          onChange={setDateKey}
          disabled={locked}
        />
        <TimePickerField
          label="Jam mulai (WIB)"
          minuteOfDay={startMinute}
          onChange={setStartMinute}
          disabled={locked}
        />
        <TimePickerField
          label="Jam selesai (WIB)"
          minuteOfDay={endMinute}
          allowEndOfDay
          onChange={setEndMinute}
          disabled={locked}
        />
      </PaperCard>

      {simulation ? (
        <>
          {simulation.isPastDeadline ? (
            <Notice
              title="Slot berada setelah tenggat tugas"
              message="Slot ini tidak dapat membantu tugas target karena melewati tenggat."
              tone="danger"
            />
          ) : null}

          {simulation.isCollidingWithBusy ? (
            <Notice
              title={`Bertabrakan ${simulation.collidingMinutes} menit`}
              message={`Kapasitas efektif yang benar-benar bertambah hanya ${simulation.effectiveCapacityAddedMinutes} menit dari ${simulation.candidateDurationMinutes} menit karena bentrok dengan kegiatan/waktu lain.`}
              tone="warning"
            />
          ) : null}

          <PaperCard>
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: AppLayout.space12,
              }}
            >
              <Text style={[uiTextStyles.titleMedium, { color: colors.ink }]}>
                Hasil simulasi
              </Text>
              <StatusBadge
                label={
                  simulation.isFullyResolved
                    ? 'Kekurangan teratasi'
                    : simulation.isPartiallyResolved
                      ? `Berkurang ${simulation.shortfallReduction} mnt`
                      : 'Belum mengurangi'
                }
                tone={
                  simulation.isFullyResolved
                    ? 'success'
                    : simulation.isPartiallyResolved
                      ? 'info'
                      : 'warning'
                }
              />
            </View>
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
              <View
                style={{
                  flex: 1,
                  backgroundColor: colors.surfaceMuted,
                  borderRadius: 12,
                  padding: 12,
                }}
              >
                <Text
                  style={[uiTextStyles.bodySmall, { color: colors.inkSecondary }]}
                >
                  Sebelum simulasi
                </Text>
                <Text
                  style={[
                    uiTextStyles.titleMedium,
                    { color: colors.ink, fontWeight: '700', marginTop: 2 },
                  ]}
                >
                  Kurang {simulation.beforeUnallocatedMinutes} mnt
                </Text>
              </View>
              <View
                style={{
                  flex: 1,
                  backgroundColor: simulation.isFullyResolved
                    ? colors.successBg
                    : colors.primarySoft,
                  borderRadius: 12,
                  padding: 12,
                }}
              >
                <Text
                  style={[uiTextStyles.bodySmall, { color: colors.inkSecondary }]}
                >
                  Sesudah slot ditambah
                </Text>
                <Text
                  style={[
                    uiTextStyles.titleMedium,
                    {
                      color: simulation.isFullyResolved
                        ? colors.successInk
                        : colors.onPrimarySoft,
                      fontWeight: '700',
                      marginTop: 2,
                    },
                  ]}
                >
                  Kurang {simulation.afterUnallocatedMinutes} mnt
                </Text>
              </View>
            </View>
            <Text
              style={[
                uiTextStyles.bodySmall,
                { color: colors.inkSecondary },
              ]}
            >
              Kapasitas efektif bertambah: +
              {simulation.effectiveCapacityAddedMinutes} menit
            </Text>
          </PaperCard>

          <PaperCard>
            <SectionHeader
              title="Dampak pada tugas lain"
              subtitle="Perubahan durasi atau pergeseran jadwal tugas lain."
            />
            {simulation.otherTasksImpact.length === 0 ? (
              <Text style={[uiTextStyles.bodySmall, { color: colors.inkMuted }]}>
                Tidak ada tugas lain yang terdampak.
              </Text>
            ) : (
              simulation.otherTasksImpact.map((imp) => (
                <View
                  key={imp.task.id}
                  style={{
                    backgroundColor:
                      imp.minuteDelta < 0 ? colors.dangerBg : colors.surfaceMuted,
                    borderRadius: 10,
                    padding: 10,
                    marginBottom: 8,
                  }}
                >
                  <Text
                    style={[
                      uiTextStyles.bodyMedium,
                      { color: colors.ink, fontWeight: '700' },
                    ]}
                  >
                    {imp.task.title}
                  </Text>
                  <Text
                    style={[
                      uiTextStyles.bodySmall,
                      {
                        color:
                          imp.minuteDelta < 0
                            ? colors.dangerInk
                            : colors.inkSecondary,
                      },
                    ]}
                  >
                    {imp.beforeMinutes} → {imp.afterMinutes} menit (
                    {imp.minuteDelta >= 0
                      ? `+${imp.minuteDelta}`
                      : imp.minuteDelta}{' '}
                    mnt){imp.timingsShifted ? ' · jam bergeser' : ''}
                  </Text>
                </View>
              ))
            )}
          </PaperCard>

          <View style={{ marginBottom: AppLayout.space12 }}>
            <AppButton
              label="Coba prioritaskan tugas ini"
              icon="sliders"
              secondary
              compact
              onPress={() =>
                router.push({
                  pathname: '/schedule/try-prioritize',
                  params: { taskId: task.id },
                })
              }
            />
          </View>
        </>
      ) : null}
    </PageContent>
  );
}
