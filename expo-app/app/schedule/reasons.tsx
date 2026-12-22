import React from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  AppButton,
  EmptyState,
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
      return 'Tenggat sudah lewat.';
    case 'insufficient_capacity':
      return 'Waktu luang sebelum tenggat belum cukup.';
    case 'outside_horizon':
      return 'Di luar rentang 14 hari ke depan.';
  }
}

export default function ReasonsScreen() {
  const planner = usePlanner();
  const router = useRouter();
  const { colors } = useAppTheme();
  const allUnallocated = planner.preview?.unallocated ?? [];
  const activeGroups = UNALLOCATED_REASONS.map((reason) => ({
    reason,
    items: allUnallocated.filter((u) => u.reason === reason),
  })).filter((g) => g.items.length > 0);

  return (
    <PageContent
      actions={
        <AppButton
          label="Kembali"
          secondary
          onPress={() => safeGoBack(router, '/(tabs)/schedule')}
        />
      }
    >
      <PageHeading title="Mengapa masih kurang?" />

      {activeGroups.length === 0 ? (
        <EmptyState
          title="Semua tugas terjadwal"
          message="Tidak ada sisa tugas yang belum mendapat slot."
        />
      ) : (
        activeGroups.map(({ reason, items }) => (
          <View key={reason} style={{ marginBottom: AppLayout.section }}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                marginBottom: AppLayout.space8,
              }}
            >
              <StatusBadge
                label={`${UNALLOCATED_REASON_LABEL[reason]} (${items.length})`}
                tone={reason === 'past_deadline' ? 'danger' : 'warning'}
              />
              <Text style={[uiTextStyles.bodySmall, { color: colors.inkMuted }]}>
                {explanationFor(reason)}
              </Text>
            </View>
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
                    {task?.title ?? item.taskId} · kurang {item.minutes}m
                  </Text>

                  {reason === 'insufficient_capacity' && task ? (
                    <View
                      style={{
                        flexDirection: 'row',
                        flexWrap: 'wrap',
                        gap: 6,
                        marginTop: AppLayout.space8,
                      }}
                    >
                      <AppButton
                        label="Saran waktu"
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
                        label="Tambah waktu"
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
                        label="Prioritaskan"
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
          </View>
        ))
      )}
    </PageContent>
  );
}
