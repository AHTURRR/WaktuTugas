import React, { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  AppButton,
  Notice,
  PageContent,
  PageHeading,
  PaperCard,
  SectionHeader,
  StatusBadge,
  uiTextStyles,
} from '../../src/components/ui';
import { simulateTaskPriority } from '../../src/planner/prioritySimulation';
import { usePlanner } from '../../src/state/PlannerContext';
import { useAppTheme } from '../../src/theme/ThemeContext';
import { AppLayout } from '../../src/theme/tokens';
import { safeGoBack } from '../../src/utils/navigation';

export default function TryPrioritizeTaskScreen() {
  const { taskId } = useLocalSearchParams<{ taskId: string }>();
  const planner = usePlanner();
  const router = useRouter();
  const { colors } = useAppTheme();

  const task = taskId ? planner.taskById(taskId) : undefined;
  const [initialRevision] = useState(planner.snapshot.revision);
  const revisionChanged = planner.snapshot.revision !== initialRevision;

  const { sim, simError } = useMemo(() => {
    if (!task) return { sim: null, simError: null };
    try {
      const basePreview =
        planner.preview?.inputRevision === planner.snapshot.revision
          ? planner.preview
          : null;
      return {
        sim: simulateTaskPriority({
          snapshot: planner.snapshot,
          now: planner.now,
          targetTask: task,
          baselinePreview: basePreview,
        }),
        simError: null,
      };
    } catch (e) {
      return {
        sim: null,
        simError:
          e instanceof Error ? e.message : 'Simulasi tidak dapat dijalankan.',
      };
    }
  }, [planner.now, planner.preview, planner.snapshot, task]);

  if (!task) {
    return (
      <PageContent>
        <Notice title="Tugas tidak ditemukan" tone="danger" />
      </PageContent>
    );
  }

  return (
    <PageContent
      actions={
        <AppButton label="Tutup simulasi" secondary onPress={() => safeGoBack(router, '/(tabs)/schedule')} />
      }
    >
      <PageHeading
        title={`Coba prioritaskan\n${task.title}`}
        subtitle="Bandingkan jadwal biasa dengan skenario prioritas sementara. Jadwal kuliah, blok waktu, dan tenggat setiap tugas tetap dipertahankan."
      />

      {revisionChanged ? (
        <Notice
          title="Data berubah selama simulasi"
          message="Data tugas atau waktu berubah sejak halaman ini dibuka. Perbandingan di bawah telah dihitung ulang dari data terbaru."
          tone="warning"
        />
      ) : null}

      {simError ? (
        <Notice
          title="Simulasi tidak dapat dijalankan"
          message={simError}
          tone="danger"
        />
      ) : null}

      {sim ? (
        <>
          <PaperCard>
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: 8,
                marginBottom: AppLayout.space12,
              }}
            >
              <View style={{ flex: 1 }}>
                <SectionHeader
                  title="Perbandingan tugas pilihan"
                  subtitle="Menggunakan data, batas waktu 14 hari, dan waktu acuan yang sama."
                />
              </View>
              <StatusBadge
                label={
                  sim.hasImprovement
                    ? `+${sim.gainedMinutes} menit diperoleh`
                    : 'Tidak ada perbaikan'
                }
                tone={
                  sim.hasImprovement
                    ? sim.isFullyResolved
                      ? 'success'
                      : 'info'
                    : 'warning'
                }
              />
            </View>

            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
              <MetricBox
                label="Jadwal biasa"
                value={`${sim.beforeAllocatedMinutes} mnt`}
                bg={colors.surfaceMuted}
                fg={colors.ink}
              />
              <MetricBox
                label="Prioritas sementara"
                value={`${sim.afterAllocatedMinutes} mnt`}
                bg={sim.hasImprovement ? colors.primarySoft : colors.warningBg}
                fg={sim.hasImprovement ? colors.successInk : colors.warningInk}
              />
            </View>
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
              <MetricBox
                label="Diperoleh"
                value={`+${sim.gainedMinutes} mnt`}
                bg={colors.surfaceMuted}
                fg={sim.hasImprovement ? colors.successInk : colors.inkSecondary}
              />
              <MetricBox
                label="Sisa kekurangan"
                value={`${sim.beforeUnallocatedMinutes} → ${sim.afterUnallocatedMinutes} mnt`}
                bg={colors.surfaceMuted}
                fg={
                  sim.afterUnallocatedMinutes === 0
                    ? colors.successInk
                    : colors.warningInk
                }
              />
            </View>

            <Notice
              title={
                sim.hasImprovement
                  ? `Prioritas sementara menambah ${sim.gainedMinutes} menit`
                  : 'Tidak ada perbaikan alokasi'
              }
              message={
                sim.hasImprovement
                  ? sim.isFullyResolved
                    ? 'Tugas ini mendapatkan seluruh waktu yang dibutuhkan sebelum tenggat, namun memeriksa dampak ke tugas lain di bawah tetap disarankan.'
                    : `Alokasi bertambah ${sim.gainedMinutes} menit, tetapi masih kurang ${sim.afterUnallocatedMinutes} menit karena keterbatasan slot sebelum tenggat.`
                  : 'Memprioritaskan tugas ini menghasilkan +0 menit tambahan. Jadwal kuliah, blok waktu belajar, atau tenggat tidak menyisakan kapasitas tambahan.'
              }
              tone={sim.hasImprovement ? 'info' : 'warning'}
            />
          </PaperCard>

          <PaperCard>
            <SectionHeader
              title="Dampak pada tugas lain"
              subtitle={
                sim.totalOtherLostMinutes > 0
                  ? `Total ${sim.totalOtherLostMinutes} menit berkurang pada tugas lain.`
                  : 'Menit yang hilang atau jadwal sesi yang bergeser pada tugas lain.'
              }
            />
            {sim.otherTasksImpact.length === 0 ? (
              <Text style={[uiTextStyles.bodySmall, { color: colors.inkMuted }]}>
                Tidak ada tugas lain yang kehilangan menit atau bergeser jadwalnya.
              </Text>
            ) : (
              sim.otherTasksImpact.map((imp) => (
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
        </>
      ) : null}
    </PageContent>
  );
}

function MetricBox({
  label,
  value,
  bg,
  fg,
}: {
  label: string;
  value: string;
  bg: string;
  fg: string;
}) {
  const { colors } = useAppTheme();
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: bg,
        borderRadius: 12,
        padding: 12,
      }}
    >
      <Text style={[uiTextStyles.bodySmall, { color: colors.inkSecondary }]}>
        {label}
      </Text>
      <Text
        style={[
          uiTextStyles.titleMedium,
          { color: fg, fontWeight: '700', marginTop: 2 },
        ]}
      >
        {value}
      </Text>
    </View>
  );
}
