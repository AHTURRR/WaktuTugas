import React from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  AppButton,
  PageContent,
  PageHeading,
  PaperCard,
  StatusBadge,
  uiTextStyles,
} from '../../src/components/ui';
import {
  UNALLOCATED_REASONS,
  UNALLOCATED_REASON_LABEL,
  UnallocatedReason,
} from '../../src/planner/models';
import { usePlanner } from '../../src/state/PlannerContext';
import { useAppTheme } from '../../src/theme/ThemeContext';
import { AppLayout } from '../../src/theme/tokens';
import { safeGoBack } from '../../src/utils/navigation';

function explanationFor(reason: UnallocatedReason): string {
  switch (reason) {
    case 'past_deadline':
      return 'Tenggat sudah berlalu pada awal perencanaan. Tidak dibuat sesi melewati tenggat.';
    case 'insufficient_capacity':
      return 'Waktu bersih sebelum tenggat belum cukup untuk seluruh sisa pekerjaan. Tambahkan izin waktu atau tinjau tugas.';
    case 'outside_horizon':
      return 'Belum mendapat alokasi di jendela 14 tanggal. Tinjau lagi pada jendela berikutnya.';
  }
}

export default function ReasonsScreen() {
  const planner = usePlanner();
  const router = useRouter();
  const { colors } = useAppTheme();

  return (
    <PageContent
      actions={
        <AppButton
          label="Kembali ke pratinjau"
          secondary
          onPress={() => safeGoBack(router, '/(tabs)/schedule')}
        />
      }
    >
      <PageHeading
        title="Mengapa masih kurang?"
        subtitle="Kekurangan tidak selalu berarti tugas mustahil diselesaikan."
      />

      {UNALLOCATED_REASONS.map((reason) => {
        const items = (planner.preview?.unallocated ?? []).filter(
          (u) => u.reason === reason,
        );
        return (
          <View key={reason} style={{ marginBottom: AppLayout.section }}>
            <StatusBadge
              label={UNALLOCATED_REASON_LABEL[reason]}
              tone={reason === 'past_deadline' ? 'danger' : 'warning'}
            />
            <View style={{ height: AppLayout.space12 }} />
            {items.map((item) => {
              const task = planner.taskById(item.taskId);
              return (
                <PaperCard
                  key={`${item.taskId}-${reason}`}
                  color={colors.warningBg}
                  borderColor={colors.warningInk}
                >
                  <Text
                    style={[
                      uiTextStyles.bodyMedium,
                      { color: colors.ink, fontWeight: '700' },
                    ]}
                  >
                    {task?.title ?? item.taskId} · kurang {item.minutes} menit
                  </Text>

                  {reason === 'insufficient_capacity' && task ? (
                    <View style={{ gap: 8, marginTop: AppLayout.space12 }}>
                      <AppButton
                        label="Cari saran waktu"
                        icon="calendar"
                        compact
                        onPress={() =>
                          router.push({
                            pathname: '/schedule/suggest-time',
                            params: {
                              taskId: task.id,
                              shortfall: String(item.minutes),
                            },
                          })
                        }
                      />
                      <AppButton
                        label="Coba tambah waktu"
                        icon="plus"
                        secondary
                        compact
                        onPress={() =>
                          router.push({
                            pathname: '/schedule/try-add-time',
                            params: {
                              taskId: task.id,
                              shortfall: String(item.minutes),
                            },
                          })
                        }
                      />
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
                  ) : null}
                </PaperCard>
              );
            })}
            <Text style={[uiTextStyles.bodySmall, { color: colors.inkSecondary }]}>
              {explanationFor(reason)}
            </Text>
          </View>
        );
      })}

      <Text style={[uiTextStyles.bodySmall, { color: colors.inkMuted }]}>
        Aplikasi tidak otomatis menambah waktu atau mengubah tenggat Anda.
      </Text>
    </PageContent>
  );
}
