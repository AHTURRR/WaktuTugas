import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ScheduleVisualizerCard } from '../../src/components/ScheduleVisualizerCard';
import { useToast } from '../../src/components/ToastProvider';
import {
  AppButton,
  AppTextButton,
  Divider,
  EmptyState,
  ErrorNotice,
  Notice,
  PageContent,
  PaperCard,
  SessionListRow,
  StatusBadge,
  uiTextStyles,
} from '../../src/components/ui';
import { UNALLOCATED_REASON_LABEL } from '../../src/planner/models';
import {
  clockLabel,
  dateLabel,
  formatMinutesDuration,
  horizonEnd,
  minutesBetween,
} from '../../src/planner/time';
import { usePlanner } from '../../src/state/PlannerContext';
import { useAppTheme } from '../../src/theme/ThemeContext';
import { AppLayout } from '../../src/theme/tokens';

export default function PreviewScreen() {
  const planner = usePlanner();
  const router = useRouter();
  const { showToast } = useToast();
  const { colors } = useAppTheme();
  const [previewTab, setPreviewTab] = useState<'list' | 'calendar' | 'alloc'>(
    'list',
  );

  const p = planner.preview;
  if (!p) {
    return (
      <PageContent>
        <Notice
          title="Pratinjau belum tersedia"
          message="Hitung pratinjau terlebih dahulu dari tab Jadwal."
          tone="warning"
        />
        <AppButton
          label="Kembali ke jadwal"
          secondary
          onPress={() => router.replace('/(tabs)/schedule')}
        />
      </PageContent>
    );
  }

  const stale =
    p.inputRevision !== planner.snapshot.revision ||
    p.windowEnd.getTime() !== horizonEnd(planner.now).getTime() ||
    p.sessions.some((s) => s.startsAt.getTime() <= planner.now.getTime());
  const locked = planner.isPending || planner.isOfflineSnapshot;
  const totalMinutes = p.sessions.reduce(
    (sum, s) => sum + minutesBetween(s.startsAt, s.endsAt),
    0,
  );
  const activeTasks = planner.snapshot.tasks.filter(
    (t) => t.remainingMinutes > 0,
  );

  return (
    <PageContent
      actions={
        p.sessions.length === 0 ? (
          <AppButton
            label="Kembali ke Jadwal"
            secondary
            onPress={() => router.replace('/(tabs)/schedule')}
          />
        ) : (
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1 }}>
              <AppButton
                label={stale ? 'Hitung ulang' : 'Batal'}
                secondary
                compact
                disabled={locked}
                onPress={() => {
                  if (stale) {
                    void planner.generatePreview();
                  } else {
                    router.replace('/(tabs)/schedule');
                  }
                }}
              />
            </View>
            <View style={{ flex: 1.8 }}>
              <AppButton
                label={planner.isPending ? 'Menyimpan…' : 'Konfirmasi jadwal'}
                icon="check"
                highlighted
                compact
                loading={planner.isPending}
                disabled={locked || stale || planner.hasStartedPlanned}
                onPress={async () => {
                  const ok = await planner.confirmSchedule();
                  if (ok) {
                    showToast({
                      message: 'Jadwal 14 hari berhasil dikonfirmasi',
                      tone: 'success',
                    });
                    router.replace('/(tabs)/schedule');
                  }
                }}
              />
            </View>
          </View>
        )
      }
    >
      {/* Compact Cobalt Summary Strip */}
      <View
        style={{
          backgroundColor: colors.primary,
          borderRadius: 20,
          paddingHorizontal: 14,
          paddingVertical: 12,
          marginBottom: AppLayout.space12,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
        }}
      >
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ fontSize: 16, fontWeight: '800', color: '#FFFFFF' }}>
            {p.sessions.length} sesi usulan · {formatMinutesDuration(totalMinutes)}
          </Text>
          <Text
            numberOfLines={1}
            style={[
              uiTextStyles.bodySmall,
              { color: 'rgba(255,255,255,0.82)', marginTop: 1 },
            ]}
          >
            Belum tersimpan · ketuk Konfirmasi untuk menerapkan
          </Text>
        </View>
        <StatusBadge
          label={
            stale
              ? 'Kedaluwarsa'
              : p.unallocated.length > 0
                ? 'Kurang slot'
                : 'Siap simpan'
          }
          tone={stale || p.unallocated.length > 0 ? 'warning' : 'success'}
        />
      </View>

      {stale ? (
        <Notice
          title="Pratinjau kedaluwarsa"
          message="Data berubah atau waktu sesi sudah lewat. Ketuk Hitung ulang."
          tone="warning"
        />
      ) : null}

      {planner.hasStartedPlanned ? (
        <Notice
          title="Catat progres dahulu"
          message="Tutup progres sesi yang sudah mulai sebelum mengonfirmasi jadwal baru."
          tone="warning"
        />
      ) : null}

      <ErrorNotice message={planner.error} />

      {/* Midnight Pill 3-Tab Switcher */}
      <View
        style={{
          flexDirection: 'row',
          backgroundColor: colors.panel,
          borderRadius: 999,
          padding: 4,
          gap: 4,
          marginBottom: AppLayout.space12,
        }}
      >
        {(
          [
            { id: 'list', label: `Sesi (${p.sessions.length})` },
            { id: 'calendar', label: 'Kalender' },
            { id: 'alloc', label: `Alokasi (${activeTasks.length})` },
          ] as const
        ).map((tab) => {
          const selected = previewTab === tab.id;
          return (
            <Pressable
              key={tab.id}
              onPress={() => setPreviewTab(tab.id)}
              style={{
                flex: 1,
                paddingVertical: 8,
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

      {p.unallocated.length > 0 && previewTab !== 'calendar' ? (
        <PaperCard color={colors.warningBg} borderColor={colors.warningInk}>
          <Text
            style={[
              uiTextStyles.titleMedium,
              { color: colors.ink, marginBottom: 6 },
            ]}
          >
            Belum tertampung ({p.unallocated.length})
          </Text>
          {p.unallocated.map((u) => (
            <View key={`${u.taskId}-${u.reason}`} style={{ marginBottom: 6 }}>
              <Text
                style={[
                  uiTextStyles.bodyMedium,
                  { fontWeight: '700', color: colors.ink },
                ]}
              >
                {planner.taskById(u.taskId)?.title ?? u.taskId}
              </Text>
              <Text
                style={[
                  uiTextStyles.bodySmall,
                  { fontWeight: '700', color: colors.warningInk },
                ]}
              >
                {u.minutes} mnt · {UNALLOCATED_REASON_LABEL[u.reason]}
              </Text>
            </View>
          ))}
          <View style={{ alignItems: 'flex-start', marginTop: 2 }}>
            <AppTextButton
              label="Mengapa masih kurang?"
              icon="arrowRight"
              onPress={() => router.push('/schedule/reasons')}
            />
          </View>
        </PaperCard>
      ) : null}

      {previewTab === 'calendar' ? (
        <ScheduleVisualizerCard usePreview />
      ) : previewTab === 'alloc' ? (
        activeTasks.length === 0 ? (
          <EmptyState
            title="Tidak ada tugas aktif"
            message="Semua tugas sudah tuntas."
          />
        ) : (
          <PaperCard style={{ paddingVertical: 8, paddingHorizontal: 14 }}>
            {activeTasks.map((task, idx) => {
              const allocated = p.sessions
                .filter((s) => s.taskId === task.id)
                .reduce(
                  (sum, s) => sum + minutesBetween(s.startsAt, s.endsAt),
                  0,
                );
              const deficit = Math.max(0, task.remainingMinutes - allocated);
              return (
                <View key={task.id}>
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      paddingVertical: 10,
                      gap: 10,
                    }}
                  >
                    <View style={{ flex: 1 }}>
                      <Text
                        numberOfLines={1}
                        style={[
                          uiTextStyles.bodyMedium,
                          { fontWeight: '700', color: colors.ink },
                        ]}
                      >
                        {task.title}
                      </Text>
                      <Text
                        style={[
                          uiTextStyles.bodySmall,
                          { color: colors.inkSecondary, marginTop: 2 },
                        ]}
                      >
                        Terjadwal {allocated} / {task.remainingMinutes} mnt
                      </Text>
                    </View>
                    <StatusBadge
                      label={deficit > 0 ? `Kurang ${deficit}m` : 'Penuh'}
                      tone={deficit > 0 ? 'warning' : 'success'}
                    />
                  </View>
                  {idx < activeTasks.length - 1 ? <Divider /> : null}
                </View>
              );
            })}
          </PaperCard>
        )
      ) : p.sessions.length === 0 ? (
        <EmptyState
          title="Tidak ada sesi usulan"
          message="Periksa tugas aktif, tenggat, serta waktu luang yang diizinkan."
        />
      ) : (
        <PaperCard style={{ paddingVertical: 8, paddingHorizontal: 8 }}>
          {p.sessions.map((s, idx) => {
            const curDate = dateLabel(s.startsAt);
            const prevDate =
              idx > 0 ? dateLabel(p.sessions[idx - 1].startsAt) : null;
            const dur = minutesBetween(s.startsAt, s.endsAt);
            const task = planner.taskById(s.taskId);
            return (
              <View key={`${s.taskId}-${s.startsAt.toISOString()}`}>
                {curDate !== prevDate ? (
                  <Text
                    style={[
                      uiTextStyles.bodySmall,
                      {
                        color: colors.inkMuted,
                        fontWeight: '800',
                        letterSpacing: 0.4,
                        paddingHorizontal: 8,
                        marginTop: idx === 0 ? 2 : 12,
                        marginBottom: 4,
                      },
                    ]}
                  >
                    {curDate.toUpperCase()}
                  </Text>
                ) : null}
                <SessionListRow
                  startClock={clockLabel(s.startsAt)}
                  durationLabel={`${dur} mnt`}
                  title={task?.title ?? s.taskId}
                  subtitle={`${clockLabel(s.startsAt)}–${clockLabel(s.endsAt)} WIB${task?.course ? ` · ${task.course}` : ''}`}
                  statusText="Usulan"
                  statusTone="info"
                  onPress={() => {}}
                />
                {idx < p.sessions.length - 1 ? <Divider /> : null}
              </View>
            );
          })}
        </PaperCard>
      )}
    </PageContent>
  );
}
