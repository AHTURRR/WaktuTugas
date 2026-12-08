import React, { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { TimePickerField } from '../../src/components/DateTimePickerField';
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
import { suggestTimeSlots } from '../../src/planner/timeSuggestions';
import { shortDateLabel, timeLabel } from '../../src/planner/time';
import { usePlanner } from '../../src/state/PlannerContext';
import { useAppTheme } from '../../src/theme/ThemeContext';
import { AppLayout } from '../../src/theme/tokens';
import { safeGoBack } from '../../src/utils/navigation';

export default function SuggestTimeScreen() {
  const { taskId, shortfall } = useLocalSearchParams<{
    taskId: string;
    shortfall?: string;
  }>();
  const planner = usePlanner();
  const router = useRouter();
  const { colors } = useAppTheme();

  const [prefStart, setPrefStart] = useState(19 * 60);
  const [prefEnd, setPrefEnd] = useState(22 * 60);
  const [initialRevision] = useState(planner.snapshot.revision);
  const revisionChanged = planner.snapshot.revision !== initialRevision;

  const task = taskId ? planner.taskById(taskId) : undefined;
  const shortfallMinutes = Number(shortfall ?? 60) || 60;

  const result = useMemo(() => {
    if (!task || prefStart >= prefEnd) return null;
    const basePreview =
      planner.preview?.inputRevision === planner.snapshot.revision
        ? planner.preview
        : null;
    return suggestTimeSlots({
      snapshot: planner.snapshot,
      now: planner.now,
      targetTask: task,
      preferredStartMinute: prefStart,
      preferredEndMinute: prefEnd,
      baselinePreview: basePreview,
    });
  }, [planner.now, planner.preview, planner.snapshot, prefEnd, prefStart, task]);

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
        <AppButton label="Kembali" secondary onPress={() => safeGoBack(router, '/(tabs)/schedule')} />
      }
    >
      <PageHeading
        title={`Cari saran waktu\n${task.title}`}
        subtitle="Pilih rentang jam belajar yang bersedia Anda pakai. Sistem mencari hingga 3 slot terbaik sebelum tenggat."
      />

      {revisionChanged ? (
        <Notice
          title="Data jadwal diperbarui"
          message="Data tugas atau rentang waktu berubah sejak halaman ini dibuka. Saran di bawah telah dihitung ulang terhadap data terbaru."
          tone="warning"
        />
      ) : null}

      <PaperCard>
        <SectionHeader
          title="Rentang jam bersedia belajar"
          subtitle="Berlaku untuk pencarian di seluruh tanggal sebelum tenggat."
        />
        <TimePickerField
          label="Jam mulai (WIB)"
          minuteOfDay={prefStart}
          onChange={setPrefStart}
        />
        <TimePickerField
          label="Jam selesai (WIB)"
          minuteOfDay={prefEnd}
          allowEndOfDay
          onChange={setPrefEnd}
        />
      </PaperCard>

      {result === null ? (
        <Notice
          title="Rentang jam belum valid"
          message="Pastikan jam mulai lebih awal daripada jam selesai."
          tone="warning"
        />
      ) : result.isEmpty ? (
        <Notice
          title="Belum ada saran slot yang membantu"
          message={result.emptyExplanation ?? 'Coba ubah rentang jam pencarian.'}
          tone="warning"
          action={
            <View style={{ marginTop: 8 }}>
              <AppButton
                label="Coba input manual"
                secondary
                compact
                onPress={() =>
                  router.push({
                    pathname: '/schedule/try-add-time',
                    params: {
                      taskId: task.id,
                      shortfall: String(shortfallMinutes),
                    },
                  })
                }
              />
            </View>
          }
        />
      ) : (
        <>
          <SectionHeader
            title={`Rekomendasi slot (${result.suggestions.length})`}
            subtitle="Diurutkan berdasarkan pengurangan kekurangan terbesar dan dampak terkecil ke tugas lain."
          />
          {result.suggestions.map((sug, idx) => (
            <PaperCard key={sug.candidateWindow.id}>
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 8,
                }}
              >
                <StatusBadge
                  label={`Opsi #${idx + 1} · +${sug.addedMinutes} mnt`}
                  tone={sug.simulation.isFullyResolved ? 'success' : 'info'}
                />
                <Text style={[uiTextStyles.bodySmall, { color: colors.successInk, fontWeight: '700' }]}>
                  Kurangi {sug.simulation.shortfallReduction} mnt
                </Text>
              </View>
              <Text style={[uiTextStyles.titleMedium, { color: colors.ink }]}>
                {shortDateLabel(sug.candidateWindow.date!)}
              </Text>
              <Text
                style={[
                  uiTextStyles.mono,
                  { color: colors.onPrimarySoft, marginTop: 4 },
                ]}
              >
                {timeLabel(sug.candidateWindow.startMinute)} –{' '}
                {timeLabel(sug.candidateWindow.endMinute)} WIB
              </Text>
              <Text
                style={[
                  uiTextStyles.bodySmall,
                  { color: colors.inkSecondary, marginTop: 6 },
                ]}
              >
                {sug.simulation.isFullyResolved
                  ? 'Menutup seluruh kekurangan kapasitas tugas ini.'
                  : `Sisa kekurangan turun dari ${sug.simulation.beforeUnallocatedMinutes} menjadi ${sug.simulation.afterUnallocatedMinutes} mnt.`}
                {sug.harmMinutes > 0
                  ? ` Tugas lain terdampak -${sug.harmMinutes} mnt.`
                  : ' Tidak mengurangi alokasi tugas lain.'}
              </Text>
              <View style={{ marginTop: AppLayout.space12 }}>
                <AppButton
                  label="Simulasikan & simpan slot ini"
                  icon="arrowRight"
                  compact
                  onPress={() =>
                    router.push({
                      pathname: '/schedule/try-add-time',
                      params: {
                        taskId: task.id,
                        shortfall: String(shortfallMinutes),
                        date: sug.candidateWindow.date!,
                        startMinute: String(sug.candidateWindow.startMinute),
                        endMinute: String(sug.candidateWindow.endMinute),
                      },
                    })
                  }
                />
              </View>
            </PaperCard>
          ))}
        </>
      )}
    </PageContent>
  );
}
