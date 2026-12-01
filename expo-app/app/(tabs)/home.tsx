import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { DesignIcon } from '../../src/components/DesignIcon';
import { OfflineBanner } from '../../src/components/OfflineBanner';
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
import { statusLabel } from '../../src/planner/models';
import {
  clockLabel,
  dateLabel,
  dateTimeLabel,
  formatMinutesDuration,
  minutesBetween,
} from '../../src/planner/time';
import { usePlanner } from '../../src/state/PlannerContext';
import { computeRelativeDeadlineBadge } from '../../src/state/plannerHelpers';
import { useAppTheme } from '../../src/theme/ThemeContext';
import { AppLayout } from '../../src/theme/tokens';

export default function HomeScreen() {
  const planner = usePlanner();
  const router = useRouter();
  const { colors } = useAppTheme();

  const tasks = planner.snapshot.tasks;
  const active = tasks
    .filter((t) => t.remainingMinutes > 0)
    .sort((a, b) => a.deadlineAt.getTime() - b.deadlineAt.getTime());
  const totalRemaining = active.reduce((sum, t) => sum + t.remainingMinutes, 0);

  const overdue = active.filter(
    (t) => t.deadlineAt.getTime() <= planner.now.getTime(),
  );
  const upcomingActive = active.filter(
    (t) => t.deadlineAt.getTime() > planner.now.getTime(),
  );

  const plannedSessions = planner.snapshot.sessions
    .filter((s) => s.status === 'planned')
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  const nextSession = plannedSessions[0] ?? null;
  const nextTask = nextSession ? planner.taskById(nextSession.taskId) : undefined;
  const started =
    nextSession !== null &&
    nextSession.startsAt.getTime() <= planner.now.getTime();

  const todayLabel = dateLabel(planner.now);
  const todaySessions = planner.snapshot.sessions
    .filter(
      (s) => s.status !== 'cancelled' && dateLabel(s.startsAt) === todayLabel,
    )
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());

  const locked = planner.isPending || planner.isOfflineSnapshot;
  const crunch = planner.deadlineCrunch;
  const peak = crunch.peak;
  const insights = planner.studyInsights;

  const hasTasks = tasks.length > 0;
  const hasWindows = planner.snapshot.timeWindows.length > 0;
  const hasSessions = planner.snapshot.sessions.length > 0;
  const onboardingCompletedSteps =
    (hasTasks ? 1 : 0) + (hasWindows ? 1 : 0) + (hasSessions ? 1 : 0);
  const allTasksCompleted = tasks.length > 0 && active.length === 0;

  return (
    <PageContent>
      <OfflineBanner />

      <FocusPanel
        eyebrow={
          nextSession
            ? started
              ? 'SESI SEDANG BERLANGSUNG'
              : 'SESI BERIKUTNYA'
            : 'RINGKASAN FOKUS'
        }
        icon={nextSession ? 'clock' : 'calendar'}
        title={
          nextSession
            ? (nextTask?.title ?? nextSession.taskId)
            : active.length === 0
              ? 'Semua tugas\nterkendali.'
              : `${active.length} tugas aktif`
        }
        description={
          nextSession
            ? `${dateLabel(nextSession.startsAt)} · ${clockLabel(nextSession.startsAt)}–${clockLabel(nextSession.endsAt)} WIB (${minutesBetween(nextSession.startsAt, nextSession.endsAt)} menit)`
            : active.length === 0
              ? 'Tambahkan tugas atau atur rentang belajar untuk menyusun jadwal 14 hari.'
              : `Total ${totalRemaining} menit sisa pengerjaan. Hitung pratinjau di tab Jadwal untuk menyusun sesi belajar.`
        }
        footer={
          nextSession ? (
            <AppButton
              label={started ? 'Catat progres sesi' : 'Buka detail sesi'}
              icon="arrowRight"
              highlighted
              onPress={() => router.push(`/session/${nextSession.id}`)}
            />
          ) : (
            <AppButton
              label={active.length === 0 ? 'Tambah tugas pertama' : 'Buka tab Jadwal'}
              icon={active.length === 0 ? 'plus' : 'calendar'}
              highlighted
              disabled={active.length === 0 && locked}
              onPress={() =>
                active.length === 0
                  ? router.push('/task/new')
                  : router.push('/(tabs)/schedule')
              }
            />
          )
        }
      />

      {/* Panduan Awal 3 Langkah */}
      {planner.shouldShowOnboardingGuide ? (
        <PaperCard color={colors.primarySoft} borderColor={colors.primary}>
          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 4,
            }}
          >
            <View style={{ flex: 1 }}>
              <Text
                style={[
                  uiTextStyles.titleMedium,
                  { color: colors.onPrimarySoft, fontWeight: '700' },
                ]}
              >
                Panduan mulai 3 langkah
              </Text>
              <Text
                style={[
                  uiTextStyles.bodySmall,
                  { color: colors.onPrimarySoft, marginTop: 2 },
                ]}
              >
                {onboardingCompletedSteps} dari 3 langkah selesai
              </Text>
            </View>
            <AppTextButton
              label="Tutup"
              onPress={() => void planner.dismissOnboarding()}
            />
          </View>
          <OnboardingStep
            done={hasTasks}
            label="1. Catat tugas kuliah beserta tenggat & estimasi menit"
            onPress={() => router.push('/task/new')}
          />
          <OnboardingStep
            done={hasWindows}
            label="2. Tentukan jam belajar yang benar-benar diizinkan"
            onPress={() =>
              router.push({
                pathname: '/time/form',
                params: { activity: '0' },
              })
            }
          />
          <OnboardingStep
            done={hasSessions}
            label="3. Hitung pratinjau & konfirmasi jadwal 14 hari"
            onPress={async () => {
              if (hasTasks && hasWindows && !locked && !planner.hasStartedPlanned) {
                const ok = await planner.generatePreview();
                if (ok) {
                  router.push('/schedule/preview');
                  return;
                }
              }
              router.push('/(tabs)/schedule');
            }}
          />
        </PaperCard>
      ) : null}

      {/* Kartu Perayaan Semua Tugas Selesai */}
      {allTasksCompleted ? (
        <PaperCard color={colors.successBg} borderColor={colors.successInk}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <DesignIcon
              name="checkCircle"
              size={22}
              color={colors.successInk}
            />
            <View style={{ flex: 1 }}>
              <Text
                style={[
                  uiTextStyles.titleMedium,
                  { color: colors.successInk, fontWeight: '700' },
                ]}
              >
                Semua target tugas tuntas!
              </Text>
              <Text
                style={[
                  uiTextStyles.bodySmall,
                  { color: colors.inkSecondary, marginTop: 2 },
                ]}
              >
                {tasks.length} tugas tercatat sudah selesai semua. Nikmati
                waktu istirahat Anda atau tambahkan tugas baru bila diperlukan.
              </Text>
            </View>
          </View>
        </PaperCard>
      ) : null}

      {planner.needsReschedule ? (
        <Notice
          title="Jadwal perlu diperbarui"
          message="Data tugas atau rentang waktu berubah. Perbarui jadwal agar sesi belajar tetap konsisten."
          tone="warning"
          action={
            <View style={{ alignItems: 'flex-end' }}>
              <AppTextButton
                label="Buka jadwal"
                icon="arrowRight"
                onPress={() => router.push('/(tabs)/schedule')}
              />
            </View>
          }
        />
      ) : null}

      {/* Peringatan Dini Indeks Beban Tenggat (CrunchIndex) */}
      {crunch.hasWarning && peak ? (
        <Notice
          title={
            crunch.level === 'deficit'
              ? `Peringatan dini: defisit kapasitas (${peak.densityPercent}%)`
              : `Peringatan dini: beban tenggat padat (${peak.densityPercent}%)`
          }
          message={
            crunch.level === 'deficit'
              ? `${peak.tasksUpToDeadline.length} tugas sebelum ${dateLabel(peak.deadlineAt)} membutuhkan ${peak.cumulativeDemandMinutes} mnt, sedangkan waktu bersih hanya ${peak.cumulativeAvailableMinutes} mnt (kurang ${peak.deficitMinutes} mnt).`
              : `${peak.tasksUpToDeadline.length} tugas sebelum ${dateLabel(peak.deadlineAt)} memakan ${peak.densityPercent}% dari waktu bersih (${peak.cumulativeDemandMinutes}/${peak.cumulativeAvailableMinutes} mnt). Cicil lebih awal agar tidak menumpuk.`
          }
          tone={crunch.level === 'deficit' ? 'danger' : 'warning'}
          action={
            <View style={{ alignItems: 'flex-end' }}>
              <AppTextButton
                label="Tinjau kapasitas"
                icon="arrowRight"
                onPress={() => router.push('/(tabs)/schedule')}
              />
            </View>
          }
        />
      ) : null}

      {planner.preview && planner.preview.unallocated.length > 0 ? (
        <Notice
          title="Sebagian tugas belum tertampung kapasitas"
          message={planner.preview.unallocated
            .map(
              (u) =>
                `• ${planner.taskById(u.taskId)?.title ?? u.taskId}: ${u.minutes} menit belum terjadwal`,
            )
            .join('\n')}
          tone="warning"
          action={
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
              <AppTextButton
                label="Tambah waktu"
                onPress={() => router.push('/(tabs)/time')}
              />
              <AppTextButton
                label="Tinjau jadwal"
                onPress={() => router.push('/(tabs)/schedule')}
              />
            </View>
          }
        />
      ) : null}

      <ErrorNotice message={planner.error} />

      {/* Draf Progres Luring (F8) */}
      {planner.pendingOfflineDrafts.length > 0 ? (
        <PaperCard color={colors.warningBg} borderColor={colors.warningInk}>
          <SectionHeader
            title={`Draf progres luring (${planner.pendingOfflineDrafts.length})`}
            subtitle={
              planner.isOfflineSnapshot
                ? 'Menunggu koneksi kembali untuk dikirim ke server.'
                : 'Perangkat daring! Kirim draf progres yang tersimpan saat luring.'
            }
          />
          {!planner.isOfflineSnapshot &&
          planner.pendingOfflineDrafts.length > 1 ? (
            <View style={{ marginBottom: AppLayout.space12 }}>
              <AppButton
                label={`Kirim semua draf progres (${planner.pendingOfflineDrafts.length})`}
                icon="check"
                compact
                disabled={locked}
                onPress={() => void planner.submitAllPendingOfflineDrafts()}
              />
            </View>
          ) : null}
          {planner.pendingOfflineDrafts.map((draft) => {
            const sess = planner.sessionById(draft.sessionId);
            const t = sess ? planner.taskById(sess.taskId) : undefined;
            return (
              <View
                key={draft.sessionId}
                style={{
                  backgroundColor: colors.surface,
                  borderRadius: 12,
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
                  {t?.title ?? draft.sessionId}
                </Text>
                <Text
                  style={[
                    uiTextStyles.bodySmall,
                    { color: colors.inkSecondary, marginTop: 2 },
                  ]}
                >
                  Status: {statusLabel(draft.status)}
                  {draft.remainingAfter !== null
                    ? ` · sisa ${draft.remainingAfter} mnt`
                    : ''}
                  {draft.measuredFocusMinutes
                    ? ` · fokus ${draft.measuredFocusMinutes} mnt`
                    : ''}
                </Text>
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                  <View style={{ flex: 1 }}>
                    <AppButton
                      label="Kirim sekarang"
                      compact
                      disabled={locked}
                      onPress={() =>
                        void planner.submitOfflineProgressDraft(draft.sessionId)
                      }
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <AppButton
                      label="Buang draf"
                      secondary
                      compact
                      disabled={planner.isPending}
                      onPress={() =>
                        void planner.discardOfflineProgressDraft(draft.sessionId)
                      }
                    />
                  </View>
                </View>
              </View>
            );
          })}
        </PaperCard>
      ) : null}

      {/* Akses cepat Wawasan Belajar (F7) */}
      <Pressable onPress={() => router.push('/insights')}>
        <PaperCard>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 12,
                  backgroundColor: colors.infoBg,
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginRight: 12,
                }}
              >
                <DesignIcon name="barChart" size={20} color={colors.infoInk} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[uiTextStyles.titleMedium, { color: colors.ink }]}>
                  Wawasan belajar
                </Text>
                <Text
                  style={[
                    uiTextStyles.bodySmall,
                    { color: colors.inkSecondary, marginTop: 2 },
                  ]}
                >
                  {insights.isEmpty
                    ? 'Lihat konsistensi & kalibrasi estimasi Anda.'
                    : `${formatMinutesDuration(insights.totalCompletedMinutes)} · ${insights.activeDaysLast14} hari aktif (14 hr)`}
                </Text>
              </View>
            </View>
            <DesignIcon name="arrowRight" size={18} color={colors.inkMuted} />
          </View>
        </PaperCard>
      </Pressable>

      {overdue.length > 0 ? (
        <>
          <SectionHeader
            title="Tenggat terlewat"
            subtitle={`${overdue.length} tugas perlu ditinjau segera.`}
          />
          {overdue.map((t) => (
            <Pressable key={t.id} onPress={() => router.push(`/task/${t.id}`)}>
              <PaperCard borderColor={colors.dangerInk}>
                <View
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <Text
                    style={[
                      uiTextStyles.titleMedium,
                      { color: colors.ink, flex: 1, marginRight: 8 },
                    ]}
                  >
                    {t.title}
                  </Text>
                  <StatusBadge label="Terlambat" tone="danger" />
                </View>
                <Text
                  style={[
                    uiTextStyles.bodySmall,
                    { color: colors.dangerInk, marginTop: 6 },
                  ]}
                >
                  Tenggat {dateTimeLabel(t.deadlineAt)} · sisa {t.remainingMinutes}{' '}
                  mnt
                </Text>
              </PaperCard>
            </Pressable>
          ))}
        </>
      ) : null}

      <SectionHeader
        title="Agenda hari ini"
        subtitle={todayLabel}
        trailing={
          <AppTextButton
            label="Lihat jadwal"
            onPress={() => router.push('/(tabs)/schedule')}
          />
        }
      />
      {todaySessions.length === 0 ? (
        <EmptyState
          title="Belum ada sesi hari ini"
          message="Hitung pratinjau dan konfirmasi jadwal agar sesi belajar muncul di agenda."
        />
      ) : (
        <PaperCard>
          {todaySessions.map((s, idx) => {
            const task = planner.taskById(s.taskId);
            return (
              <View key={s.id}>
                <Pressable
                  onPress={() => router.push(`/session/${s.id}`)}
                  style={{ paddingVertical: 8 }}
                >
                  <View
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <Text
                      style={[uiTextStyles.mono, { color: colors.onPrimarySoft }]}
                    >
                      {clockLabel(s.startsAt)}–{clockLabel(s.endsAt)} WIB
                    </Text>
                    <StatusBadge
                      label={statusLabel(s.status)}
                      tone={
                        s.status === 'completed'
                          ? 'success'
                          : s.status === 'missed'
                            ? 'danger'
                            : 'info'
                      }
                    />
                  </View>
                  <Text
                    style={[
                      uiTextStyles.titleMedium,
                      { color: colors.ink, marginTop: 4 },
                    ]}
                  >
                    {task?.title ?? s.taskId}
                  </Text>
                </Pressable>
                {idx < todaySessions.length - 1 ? <Divider /> : null}
              </View>
            );
          })}
        </PaperCard>
      )}

      <SectionHeader
        title="Tenggat terdekat"
        subtitle={`${upcomingActive.length} tugas mendatang`}
        trailing={
          <AppTextButton
            label="Semua tugas"
            onPress={() => router.push('/(tabs)/tasks')}
          />
        }
      />
      {upcomingActive.length === 0 ? (
        <EmptyState
          title="Belum ada tugas mendatang"
          message="Catat tugas kuliah beserta estimasi durasi pengerjaannya."
          action={
            <AppButton
              label="Tambah tugas"
              icon="plus"
              compact
              disabled={locked}
              onPress={() => router.push('/task/new')}
            />
          }
        />
      ) : (
        <PaperCard>
          {upcomingActive.slice(0, 5).map((t, idx) => {
            const relBadge = computeRelativeDeadlineBadge(
              t.deadlineAt,
              planner.now,
            );
            return (
              <View key={t.id}>
                <Pressable
                  onPress={() => router.push(`/task/${t.id}`)}
                  style={{ paddingVertical: 8 }}
                >
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                    }}
                  >
                    <View style={{ flex: 1, marginRight: 8 }}>
                      <Text
                        style={[uiTextStyles.titleMedium, { color: colors.ink }]}
                      >
                        {t.title}
                      </Text>
                      <Text
                        style={[
                          uiTextStyles.bodySmall,
                          { color: colors.inkSecondary, marginTop: 2 },
                        ]}
                      >
                        {t.course ? `${t.course} · ` : ''}
                        {dateTimeLabel(t.deadlineAt)}
                      </Text>
                      <View
                        style={{
                          flexDirection: 'row',
                          flexWrap: 'wrap',
                          gap: 6,
                          marginTop: 6,
                        }}
                      >
                        <StatusBadge
                          label={relBadge.label}
                          tone={relBadge.tone}
                          icon={relBadge.icon}
                        />
                        <StatusBadge
                          label={`${t.remainingMinutes} mnt`}
                          tone="info"
                        />
                      </View>
                    </View>
                    <DesignIcon
                      name="arrowRight"
                      size={16}
                      color={colors.inkMuted}
                    />
                  </View>
                </Pressable>
                {idx < Math.min(upcomingActive.length, 5) - 1 ? <Divider /> : null}
              </View>
            );
          })}
        </PaperCard>
      )}

      <View style={{ height: AppLayout.space8 }} />
    </PageContent>
  );
}

function OnboardingStep({
  done,
  label,
  onPress,
}: {
  done: boolean;
  label: string;
  onPress: () => void;
}) {
  const { colors } = useAppTheme();
  return (
    <Pressable
      onPress={onPress}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 6,
      }}
    >
      <DesignIcon
        name={done ? 'checkCircle' : 'arrowRight'}
        size={16}
        color={done ? colors.successInk : colors.primary}
      />
      <Text
        style={[
          uiTextStyles.bodySmall,
          {
            color: done ? colors.inkSecondary : colors.onPrimarySoft,
            textDecorationLine: done ? 'line-through' : 'none',
            marginLeft: 8,
            flex: 1,
          },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}
