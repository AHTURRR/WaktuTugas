import React from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ScheduleVisualizerCard } from '../../src/components/ScheduleVisualizerCard';
import { useToast } from '../../src/components/ToastProvider';
import {
  AppButton,
  AppTextButton,
  Divider,
  EmptyState,
  ErrorNotice,
  FocusPanel,
  Notice,
  PageContent,
  PaperCard,
  SectionHeader,
  StatusBadge,
  uiTextStyles,
} from '../../src/components/ui';
import { UNALLOCATED_REASON_LABEL } from '../../src/planner/models';
import {
  clockLabel,
  dateLabel,
  dateTimeLabel,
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
          <View style={{ gap: 8 }}>
            <Text style={[uiTextStyles.bodySmall, { color: colors.inkSecondary }]}>
              Mengganti sesi rencana mendatang. Riwayat tetap tersimpan.
            </Text>
            <AppButton
              label={planner.isPending ? 'Menyimpan…' : 'Konfirmasi jadwal'}
              icon="check"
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
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <AppButton
                  label="Hitung ulang"
                  secondary
                  compact
                  disabled={locked}
                  onPress={() => void planner.generatePreview()}
                />
              </View>
              <View style={{ flex: 1 }}>
                <AppButton
                  label="Batal"
                  secondary
                  compact
                  disabled={planner.isPending}
                  onPress={() => router.replace('/(tabs)/schedule')}
                />
              </View>
            </View>
          </View>
        )
      }
    >
      <SectionHeader
        title={
          p.sessions.length === 0 ? 'Belum ada kandidat' : 'Periksa rencana Anda'
        }
        subtitle="Usulan ini belum menjadi jadwal tersimpan."
      />

      {stale ? (
        <Notice
          title="Pratinjau kedaluwarsa · belum tersimpan"
          message="Data berubah atau waktu sesi sudah lewat. Hitung ulang sebelum konfirmasi."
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

      <FocusPanel
        eyebrow="USULAN / 14 TANGGAL"
        icon="calendar"
        title={`${p.sessions.length} sesi usulan`}
        description={`${dateTimeLabel(p.windowStart)}\n${dateTimeLabel(p.windowEnd)}`}
        footer={
          <Text style={[uiTextStyles.bodySmall, { color: colors.onPanel }]}>
            Dibuat {dateTimeLabel(p.generatedAt)} · revisi {p.inputRevision}
          </Text>
        }
      />

      {p.unallocated.length > 0 ? (
        <PaperCard color={colors.warningBg} borderColor={colors.warningInk}>
          <Text
            style={[
              uiTextStyles.titleMedium,
              { color: colors.ink, marginBottom: 8 },
            ]}
          >
            Pekerjaan belum tertampung
          </Text>
          {p.unallocated.map((u) => (
            <View key={`${u.taskId}-${u.reason}`} style={{ marginBottom: 8 }}>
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
                {u.minutes} menit belum tertampung ·{' '}
                {UNALLOCATED_REASON_LABEL[u.reason]}
              </Text>
            </View>
          ))}
          <View style={{ alignItems: 'flex-start', marginTop: 4 }}>
            <AppTextButton
              label="Mengapa masih kurang?"
              icon="arrowRight"
              onPress={() => router.push('/schedule/reasons')}
            />
          </View>
        </PaperCard>
      ) : (
        <Notice
          title="Kapasitas mencukupi"
          message="Seluruh sisa pekerjaan tertampung dalam jendela ini."
          tone="success"
        />
      )}

      <ScheduleVisualizerCard usePreview />

      {p.sessions.length === 0 ? (
        <EmptyState
          title="Tidak ada sesi usulan"
          message="Periksa tugas aktif, tenggat, serta waktu bersih yang diizinkan. Jadwal tersimpan tidak berubah."
        />
      ) : (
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
              Sesi usulan
            </Text>
            <StatusBadge label={`${totalMinutes} menit`} tone="info" />
          </View>

          {p.sessions.map((s, idx) => {
            const curDate = dateLabel(s.startsAt);
            const prevDate =
              idx > 0 ? dateLabel(p.sessions[idx - 1].startsAt) : null;
            const dur = minutesBetween(s.startsAt, s.endsAt);
            return (
              <View key={`${s.taskId}-${s.startsAt.toISOString()}`}>
                {curDate !== prevDate ? (
                  <Text
                    style={[
                      uiTextStyles.titleMedium,
                      {
                        color: colors.ink,
                        marginTop: idx === 0 ? 0 : 12,
                        marginBottom: 6,
                      },
                    ]}
                  >
                    {curDate}
                  </Text>
                ) : null}
                <View style={{ paddingVertical: 8 }}>
                  <Text
                    style={[uiTextStyles.mono, { color: colors.onPrimarySoft }]}
                  >
                    {clockLabel(s.startsAt)} – {clockLabel(s.endsAt)} WIB
                  </Text>
                  <Text
                    style={[
                      uiTextStyles.titleMedium,
                      { color: colors.ink, marginTop: 4 },
                    ]}
                  >
                    {planner.taskById(s.taskId)?.title ?? s.taskId}
                  </Text>
                  <Text
                    style={[
                      uiTextStyles.bodySmall,
                      { color: colors.inkSecondary, marginTop: 2 },
                    ]}
                  >
                    {s.taskId} · {dur} menit · Usulan
                  </Text>
                </View>
                {idx < p.sessions.length - 1 ? <Divider /> : null}
              </View>
            );
          })}
          <Text
            style={[
              uiTextStyles.bodySmall,
              { color: colors.inkMuted, marginTop: AppLayout.space8 },
            ]}
          >
            Semua jam WIB · usulan, bukan agenda tersimpan
          </Text>
        </PaperCard>
      )}

      {/* Ringkasan Alokasi / Sisa Kebutuhan per Tugas Aktif */}
      {planner.snapshot.tasks.some((t) => t.remainingMinutes > 0) ? (
        <PaperCard>
          <SectionHeader title="Alokasi / sisa kebutuhan" />
          {planner.snapshot.tasks
            .filter((t) => t.remainingMinutes > 0)
            .map((task) => {
              const allocated = p.sessions
                .filter((s) => s.taskId === task.id)
                .reduce(
                  (sum, s) => sum + minutesBetween(s.startsAt, s.endsAt),
                  0,
                );
              const deficit = Math.max(0, task.remainingMinutes - allocated);
              return (
                <View key={task.id} style={{ marginBottom: 10 }}>
                  <Text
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
                    Terjadwal {allocated} dari {task.remainingMinutes} menit ·
                    kurang {deficit}
                  </Text>
                </View>
              );
            })}
        </PaperCard>
      ) : null}

      <Text
        style={[
          uiTextStyles.bodySmall,
          { color: colors.inkMuted, marginBottom: AppLayout.space12 },
        ]}
      >
        Kandidat valid boleh dikonfirmasi meski ada kekurangan. Konfirmasi
        mengganti sesi mendatang; riwayat tetap ada.
      </Text>
    </PageContent>
  );
}
