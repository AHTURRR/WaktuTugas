import React, { useMemo, useState } from 'react';
import { Platform, Pressable, RefreshControl, Text, View, ViewStyle } from 'react-native';
import { useRouter } from 'expo-router';
import { DesignIcon } from '../../src/components/DesignIcon';
import { OfflineBanner } from '../../src/components/OfflineBanner';
import { KpiSkeleton, ListCardSkeleton } from '../../src/components/SkeletonLoader';
import { useToast } from '../../src/components/ToastProvider';
import {
  AppButton,
  AppTextButton,
  ConfirmModal,
  Divider,
  EmptyState,
  ErrorNotice,
  FocusPanel,
  KpiStrip,
  Notice,
  PageContent,
  PageHeading,
  PaperCard,
  ResponsiveColumns,
  SectionHeader,
  SessionListRow,
  StatusBadge,
  uiTextStyles,
  useIsDesktopWeb,
} from '../../src/components/ui';
import { statusLabel } from '../../src/planner/models';
import {
  clockLabel,
  dateLabel,
  dateTimeLabel,
  formatMinutesDuration,
  minutesBetween,
  toWibParts,
} from '../../src/planner/time';
import {
  ZERO_GUILT_REST_LABEL,
  simulateZeroGuiltShift,
} from '../../src/planner/zeroGuiltReschedule';
import { useAuth } from '../../src/state/AuthContext';
import { usePlanner } from '../../src/state/PlannerContext';
import { computeRelativeDeadlineBadge } from '../../src/state/plannerHelpers';
import { useAppTheme } from '../../src/theme/ThemeContext';
import { AppFonts, AppLayout } from '../../src/theme/tokens';

export default function HomeScreen() {
  const auth = useAuth();
  const planner = usePlanner();
  const router = useRouter();
  const { colors } = useAppTheme();
  const { showToast } = useToast();
  const isDesktop = useIsDesktopWeb();
  const [refreshing, setRefreshing] = useState(false);
  const [zeroGuiltModalOpen, setZeroGuiltModalOpen] = useState(false);
  const [shiftingToday, setShiftingToday] = useState(false);
  const [mobileSection, setMobileSection] = useState<
    'agenda' | 'tenggat' | 'ringkasan'
  >('agenda');

  const firstName =
    auth.userName?.trim().split(/\s+/)[0] ||
    auth.email?.split('@')[0] ||
    null;

  const handleRefresh = async () => {
    setRefreshing(true);
    await planner.fetchSnapshot();
    setRefreshing(false);
    showToast({ message: 'Ringkasan diperbarui', tone: 'success' });
  };

  const tasks = planner.snapshot.tasks;
  const active = useMemo(
    () =>
      tasks
        .filter((t) => t.remainingMinutes > 0)
        .sort((a, b) => a.deadlineAt.getTime() - b.deadlineAt.getTime()),
    [tasks],
  );
  const totalRemaining = useMemo(
    () => active.reduce((sum, t) => sum + t.remainingMinutes, 0),
    [active],
  );

  const overdue = useMemo(
    () => active.filter((t) => t.deadlineAt.getTime() <= planner.now.getTime()),
    [active, planner.now],
  );
  const upcomingActive = useMemo(
    () => active.filter((t) => t.deadlineAt.getTime() > planner.now.getTime()),
    [active, planner.now],
  );

  const plannedSessions = useMemo(
    () =>
      planner.snapshot.sessions
        .filter((s) => s.status === 'planned')
        .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime()),
    [planner.snapshot.sessions],
  );
  const nextSession = plannedSessions[0] ?? null;
  const nextTask = nextSession ? planner.taskById(nextSession.taskId) : undefined;
  const started =
    nextSession !== null &&
    nextSession.startsAt.getTime() <= planner.now.getTime();

  const todayLabel = dateLabel(planner.now);
  const todaySessions = useMemo(
    () =>
      planner.snapshot.sessions
        .filter(
          (s) => s.status !== 'cancelled' && dateLabel(s.startsAt) === todayLabel,
        )
        .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime()),
    [planner.snapshot.sessions, todayLabel],
  );

  const todayUpcomingPlannedCount = useMemo(
    () =>
      todaySessions.filter(
        (s) =>
          s.status === 'planned' && s.startsAt.getTime() > planner.now.getTime(),
      ).length,
    [todaySessions, planner.now],
  );

  const zeroGuiltSim = useMemo(() => {
    if (!zeroGuiltModalOpen) return null;
    try {
      return simulateZeroGuiltShift({
        snapshot: planner.snapshot,
        now: planner.now,
        pacing: planner.pacingConfig,
      });
    } catch {
      return null;
    }
  }, [zeroGuiltModalOpen, planner.snapshot, planner.now, planner.pacingConfig]);

  const handleConfirmZeroGuiltShift = async () => {
    if (shiftingToday || locked || planner.hasStartedPlanned) return;
    setShiftingToday(true);
    try {
      const sim =
        zeroGuiltSim ??
        simulateZeroGuiltShift({
          snapshot: planner.snapshot,
          now: planner.now,
          pacing: planner.pacingConfig,
        });
      const restOk = await planner.activateRestDay({
        dateIso: sim.todayDateKey,
        startMinute: sim.restStartMinute,
        label: ZERO_GUILT_REST_LABEL,
      });
      if (!restOk) return;
      const previewOk = await planner.generatePreview();
      if (previewOk) {
        await planner.confirmSchedule();
      }
      setZeroGuiltModalOpen(false);
      showToast({
        message:
          'Sisa jadwal hari ini sudah digeser ke hari berikutnya. Selamat beristirahat!',
        tone: 'success',
      });
    } finally {
      setShiftingToday(false);
    }
  };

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

  const wibHour = toWibParts(planner.now).hour;
  const greetingPrefix =
    wibHour < 11
      ? 'SELAMAT PAGI'
      : wibHour < 15
        ? 'SELAMAT SIANG'
        : wibHour < 18
          ? 'SELAMAT SORE'
          : 'SELAMAT MALAM';

  const heroAndKpi = (
    <>
      <FocusPanel
        useBrandLogo
        eyebrow={
          nextSession
            ? started
              ? 'TIMER FOKUS · SEDANG BERLANGSUNG'
              : 'SESI BERIKUTNYA'
            : auth.isDemo
              ? 'MODE DEMO LOKAL'
              : firstName
                ? `${greetingPrefix}, ${firstName.toUpperCase()}`
                : greetingPrefix
        }
        icon={nextSession ? 'clock' : 'calendar'}
        title={
          nextSession
            ? (nextTask?.title ?? nextSession.taskId)
            : active.length === 0
              ? !auth.isDemo && tasks.length === 0 && firstName
                ? `Selamat datang, ${firstName}.`
                : 'Semua tugas terkendali.'
              : `${active.length} tugas aktif`
        }
        description={
          nextSession
            ? `${dateLabel(nextSession.startsAt)} · ${clockLabel(nextSession.startsAt)}–${clockLabel(nextSession.endsAt)} WIB (${minutesBetween(nextSession.startsAt, nextSession.endsAt)} mnt)`
            : active.length === 0
              ? !auth.isDemo && tasks.length === 0
                ? 'Akun siap digunakan. Mulai cepat untuk menyusun jadwal 14 hari.'
                : 'Tambahkan tugas atau atur jam kosong untuk menyusun jadwal.'
              : `Total ${formatMinutesDuration(totalRemaining)} sisa pengerjaan. Hitung jadwal di tab Jadwal.`
        }
        footer={
          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              gap: 8,
              alignSelf: isDesktop ? 'flex-start' : 'stretch',
            }}
          >
            {nextSession ? (
              <View style={{ flex: isDesktop ? undefined : 1 }}>
                <AppButton
                  label={started ? 'Catat progres' : 'Mulai belajar'}
                  icon="play"
                  compact={!isDesktop}
                  highlighted
                  onPress={() => router.push(`/session/${nextSession.id}`)}
                />
              </View>
            ) : (
              <View style={{ flex: isDesktop ? undefined : 1 }}>
                <AppButton
                  label={
                    active.length === 0
                      ? 'Tambah tugas'
                      : 'Susun jadwal'
                  }
                  icon={active.length === 0 ? 'plus' : 'calendar'}
                  compact={!isDesktop}
                  highlighted
                  disabled={active.length === 0 && locked}
                  onPress={() =>
                    active.length === 0
                      ? router.push('/task/new')
                      : router.push('/(tabs)/schedule')
                  }
                />
              </View>
            )}
            {todayUpcomingPlannedCount > 0 && !planner.hasStartedPlanned ? (
              <AppButton
                label="Geser hari ini"
                icon="skipForward"
                secondary
                compact={!isDesktop}
                disabled={locked || shiftingToday}
                onPress={() => setZeroGuiltModalOpen(true)}
              />
            ) : null}
          </View>
        }
      />

      {isDesktop ? (
      <KpiStrip
        items={[
          {
            label: 'Tugas aktif',
            value: String(active.length),
            hint:
              overdue.length > 0
                ? `${overdue.length} terlambat`
                : 'Tepat waktu',
            tone: overdue.length > 0 ? 'danger' : 'neutral',
            icon: 'tasks',
          },
          {
            label: 'Sisa beban',
            value:
              totalRemaining >= 60
                ? `${Math.floor(totalRemaining / 60)}j${totalRemaining % 60 > 0 ? ` ${totalRemaining % 60}m` : ''}`
                : `${totalRemaining}m`,
            hint: formatMinutesDuration(totalRemaining),
            tone: totalRemaining > 600 ? 'warning' : 'neutral',
            icon: 'clock',
          },
          {
            label: 'Sesi hari ini',
            value: String(todaySessions.length),
            hint: 'Jadwal WIB',
            tone: todaySessions.length > 0 ? 'success' : 'neutral',
            icon: 'calendar',
          },
        ]}
      />
      ) : null}

      {tasks.length > 0 ? (
        (() => {
          const doneCount = tasks.filter((t) => t.remainingMinutes === 0).length;
          const urgentCount = overdue.length + todaySessions.length;
          const totalMix = Math.max(1, doneCount + urgentCount + upcomingActive.length);
          const donePct = Math.round((doneCount / totalMix) * 100);
          const urgentPct = Math.round((urgentCount / totalMix) * 100);
          const restPct = Math.max(0, 100 - donePct - urgentPct);
          return (
            <View
              style={{
                flexDirection: 'row',
                gap: 4,
                marginBottom: AppLayout.space12,
              }}
            >
              <View
                style={{
                  flex: Math.max(1, donePct || 18),
                  backgroundColor: colors.primary,
                  borderTopLeftRadius: 22,
                  borderBottomLeftRadius: 22,
                  borderTopRightRadius: 8,
                  borderBottomRightRadius: 8,
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                  overflow: 'hidden',
                }}
              >
                <View
                  pointerEvents="none"
                  style={{
                    position: 'absolute',
                    top: -12,
                    right: -12,
                    width: 34,
                    height: 34,
                    borderRadius: 17,
                    backgroundColor: 'rgba(255,255,255,0.14)',
                  }}
                />
                <Text
                  style={{
                    fontFamily: AppFonts.mono,
                    fontSize: 16,
                    fontWeight: '800',
                    color: '#FFFFFF',
                    fontVariant: ['tabular-nums'],
                  }}
                >
                  {donePct}%
                </Text>
                <Text
                  numberOfLines={1}
                  style={{
                    fontFamily: AppFonts.sans,
                    fontSize: 11,
                    fontWeight: '700',
                    color: 'rgba(255,255,255,0.85)',
                    marginTop: 2,
                  }}
                >
                  Selesai
                </Text>
              </View>
              <View
                style={{
                  flex: Math.max(1, urgentPct || 18),
                  backgroundColor: '#FFD6EC',
                  borderRadius: 8,
                  paddingHorizontal: 10,
                  paddingVertical: 10,
                  overflow: 'hidden',
                }}
              >
                <View
                  pointerEvents="none"
                  style={{
                    position: 'absolute',
                    bottom: -14,
                    right: -10,
                    width: 34,
                    height: 34,
                    borderRadius: 12,
                    backgroundColor: 'rgba(184, 20, 80, 0.08)',
                    transform: [{ rotate: '20deg' }],
                  }}
                />
                <Text
                  style={{
                    fontFamily: AppFonts.mono,
                    fontSize: 16,
                    fontWeight: '800',
                    color: '#131229',
                    fontVariant: ['tabular-nums'],
                  }}
                >
                  {urgentPct}%
                </Text>
                <Text
                  numberOfLines={1}
                  style={{
                    fontFamily: AppFonts.sans,
                    fontSize: 11,
                    fontWeight: '700',
                    color: '#4B2440',
                    marginTop: 2,
                  }}
                >
                  Hari ini
                </Text>
              </View>
              <View
                style={{
                  flex: Math.max(1, restPct || 18),
                  backgroundColor: colors.panel,
                  borderTopRightRadius: 22,
                  borderBottomRightRadius: 22,
                  borderTopLeftRadius: 8,
                  borderBottomLeftRadius: 8,
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                  overflow: 'hidden',
                }}
              >
                <View
                  pointerEvents="none"
                  style={{
                    position: 'absolute',
                    top: -10,
                    right: -10,
                    width: 34,
                    height: 34,
                    borderRadius: 17,
                    backgroundColor: 'rgba(255, 212, 38, 0.16)',
                  }}
                />
                <Text
                  style={{
                    fontFamily: AppFonts.mono,
                    fontSize: 16,
                    fontWeight: '800',
                    color: '#FFFFFF',
                    fontVariant: ['tabular-nums'],
                  }}
                >
                  {restPct}%
                </Text>
                <Text
                  numberOfLines={1}
                  style={{
                    fontFamily: AppFonts.sans,
                    fontSize: 11,
                    fontWeight: '700',
                    color: 'rgba(255,255,255,0.78)',
                    marginTop: 2,
                  }}
                >
                  Mendatang
                </Text>
              </View>
            </View>
          );
        })()
      ) : null}
    </>
  );

  const primaryColumn = (
    <>
      {heroAndKpi}

      {planner.shouldShowOnboardingGuide ? (
        <PaperCard color={colors.primarySoft} borderColor={`${colors.primary}33`}>
          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 8,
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
                  { color: colors.onPrimarySoft, opacity: 0.85, marginTop: 2 },
                ]}
              >
                {onboardingCompletedSteps} dari 3 langkah selesai
              </Text>
            </View>
            <AppTextButton
              label="Tutup"
              color={colors.onPrimarySoft}
              onPress={() => void planner.dismissOnboarding()}
            />
          </View>
          <View style={{ marginBottom: 10 }}>
            <AppButton
              label="Mulai cepat 30 detik"
              icon="arrowRight"
              compact
              onPress={() => router.push('/setup')}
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

      {allTasksCompleted ? (
        <PaperCard color={colors.successBg} borderColor={`${colors.successInk}33`}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <DesignIcon
              name="checkCircle"
              size={24}
              color={colors.successInk}
              filled
            />
            <View style={{ flex: 1 }}>
              <Text
                style={[
                  uiTextStyles.titleMedium,
                  { color: colors.successInk, fontWeight: '700' },
                ]}
              >
                Semua target tugas tuntas
              </Text>
              <Text
                style={[
                  uiTextStyles.bodySmall,
                  { color: colors.inkSecondary, marginTop: 2 },
                ]}
              >
                {tasks.length} tugas tercatat sudah selesai. Nikmati waktu
                istirahat atau tambah target baru.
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

      {planner.pendingOfflineDrafts.length > 0 ? (
        <PaperCard color={colors.warningBg} borderColor={`${colors.warningInk}44`}>
          <SectionHeader
            title={`Draf progres luring (${planner.pendingOfflineDrafts.length})`}
            subtitle={
              planner.isOfflineSnapshot
                ? 'Menunggu koneksi kembali untuk dikirim ke server.'
                : 'Perangkat daring. Kirim draf progres yang tersimpan saat luring.'
            }
          />
          {!planner.isOfflineSnapshot &&
          planner.pendingOfflineDrafts.length > 1 ? (
            <View style={{ marginBottom: AppLayout.space12 }}>
              <AppButton
                label={`Kirim semua draf (${planner.pendingOfflineDrafts.length})`}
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
                  padding: 12,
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
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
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

      <SectionHeader
        title="Agenda hari ini"
        subtitle={todayLabel}
        trailing={
          <AppTextButton
            label="Lihat jadwal"
            icon="arrowRight"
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
        <PaperCard style={{ paddingVertical: 8, paddingHorizontal: 8 }}>
          {todaySessions.map((s, idx) => {
            const task = planner.taskById(s.taskId);
            const dur = minutesBetween(s.startsAt, s.endsAt);
            return (
              <View key={s.id}>
                <SessionListRow
                  startClock={clockLabel(s.startsAt)}
                  durationLabel={`${dur} mnt`}
                  title={task?.title ?? s.taskId}
                  subtitle={`${clockLabel(s.startsAt)}–${clockLabel(s.endsAt)} WIB${task?.course ? ` · ${task.course}` : ''}`}
                  statusText={statusLabel(s.status)}
                  statusTone={
                    s.status === 'completed'
                      ? 'success'
                      : s.status === 'missed'
                        ? 'danger'
                        : 'info'
                  }
                  onPress={() => router.push(`/session/${s.id}`)}
                />
                {idx < todaySessions.length - 1 ? (
                  <View
                    style={{
                      height: 1,
                      backgroundColor: colors.border,
                      marginHorizontal: 8,
                    }}
                  />
                ) : null}
              </View>
            );
          })}
        </PaperCard>
      )}
    </>
  );

  const secondaryColumn = (
    <>
      <Pressable
        onPress={() => router.push('/insights')}
        style={({ pressed }) => [
          pressed && { opacity: 0.88 },
          Platform.OS === 'web' ? ({ cursor: 'pointer' } as ViewStyle) : null,
        ]}
      >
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
                  width: 42,
                  height: 42,
                  borderRadius: 12,
                  backgroundColor: colors.primarySoft,
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginRight: 12,
                }}
              >
                <DesignIcon
                  name="barChart"
                  size={20}
                  color={colors.primary}
                  filled
                />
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
                    ? 'Lihat konsistensi & kalibrasi estimasi.'
                    : `${formatMinutesDuration(insights.totalCompletedMinutes)} · ${insights.activeDaysLast14} hari aktif (14 hr)`}
                </Text>
              </View>
            </View>
            <DesignIcon name="chevronRight" size={18} color={colors.inkMuted} />
          </View>
        </PaperCard>
      </Pressable>

      {overdue.length > 0 ? (
        <View style={{ marginTop: 8 }}>
          <SectionHeader
            title="Tenggat terlewat"
            subtitle={`${overdue.length} tugas perlu ditinjau segera`}
          />
          {overdue.map((t) => (
            <Pressable
              key={t.id}
              onPress={() => router.push(`/task/${t.id}`)}
              style={Platform.OS === 'web' ? ({ cursor: 'pointer' } as ViewStyle) : null}
            >
              <PaperCard borderColor={`${colors.dangerInk}55`}>
                <View
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <Text
                    numberOfLines={1}
                    style={[
                      uiTextStyles.titleMedium,
                      { color: colors.ink, flex: 1 },
                    ]}
                  >
                    {t.title}
                  </Text>
                  <StatusBadge label="Terlambat" tone="danger" />
                </View>
                <Text
                  style={[
                    uiTextStyles.bodySmall,
                    {
                      color: colors.dangerInk,
                      marginTop: 6,
                      fontFamily: AppFonts.mono,
                    },
                  ]}
                >
                  {dateTimeLabel(t.deadlineAt)} · {t.remainingMinutes} mnt
                </Text>
              </PaperCard>
            </Pressable>
          ))}
        </View>
      ) : null}

      <View style={{ marginTop: 8 }}>
        <SectionHeader
          title="Tenggat terdekat"
          subtitle={`${upcomingActive.length} tugas mendatang`}
          trailing={
            <AppTextButton
              label="Semua"
              icon="arrowRight"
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
          <PaperCard style={{ paddingVertical: 6, paddingHorizontal: 10 }}>
            {upcomingActive.slice(0, 5).map((t, idx) => {
              const relBadge = computeRelativeDeadlineBadge(
                t.deadlineAt,
                planner.now,
              );
              const dotColor =
                relBadge.tone === 'warning'
                  ? colors.warningInk
                  : relBadge.tone === 'info'
                    ? colors.infoInk
                    : colors.primary;
              return (
                <View key={t.id}>
                  <Pressable
                    onPress={() => router.push(`/task/${t.id}`)}
                    style={({ pressed }) => [
                      {
                        flexDirection: 'row',
                        alignItems: 'center',
                        paddingVertical: 11,
                        paddingHorizontal: 6,
                        borderRadius: 12,
                        backgroundColor: pressed
                          ? colors.surfaceMuted
                          : 'transparent',
                        gap: 10,
                      },
                      Platform.OS === 'web'
                        ? ({ cursor: 'pointer' } as ViewStyle)
                        : null,
                    ]}
                  >
                    <View
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: 4,
                        backgroundColor: dotColor,
                        flexShrink: 0,
                      }}
                    />
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text
                        numberOfLines={1}
                        style={[uiTextStyles.bodyMedium, { color: colors.ink, fontWeight: '700' }]}
                      >
                        {t.title}
                      </Text>
                      <Text
                        numberOfLines={1}
                        style={[
                          uiTextStyles.bodySmall,
                          { color: colors.inkSecondary, marginTop: 2 },
                        ]}
                      >
                        {t.course ? `${t.course} · ` : ''}
                        {relBadge.label}
                      </Text>
                    </View>
                    <Text
                      style={[
                        uiTextStyles.mono,
                        {
                          color: colors.inkSecondary,
                          fontSize: 12,
                          fontVariant: ['tabular-nums'],
                        },
                      ]}
                    >
                      {formatMinutesDuration(t.remainingMinutes)}
                    </Text>
                  </Pressable>
                  {idx < Math.min(upcomingActive.length, 5) - 1 ? (
                    <Divider />
                  ) : null}
                </View>
              );
            })}
          </PaperCard>
        )}
      </View>
    </>
  );

  return (
    <PageContent
      wide
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => void handleRefresh()}
          tintColor={colors.primary}
        />
      }
    >
      <OfflineBanner />
      {isDesktop ? (
        <PageHeading
          title={
            !auth.isDemo && firstName ? `Ringkasan · ${firstName}` : 'Ringkasan'
          }
          subtitle={
            auth.isDemo
              ? `${todayLabel} · Data Demo Lokal`
              : `${todayLabel} · ${auth.email ?? 'Akun terhubung (WIB)'}`
          }
        />
      ) : null}
      {planner.isPending && tasks.length === 0 ? (
        <>
          <KpiSkeleton />
          <ListCardSkeleton rows={3} />
        </>
      ) : isDesktop ? (
        <ResponsiveColumns primary={primaryColumn} secondary={secondaryColumn} />
      ) : tasks.length === 0 ? (
        /* Reference Bottom-Right Butter Yellow Plan Card for New Mobile Users */
        <View
          style={{
            backgroundColor: '#FFD426',
            borderRadius: 28,
            padding: 20,
            gap: 14,
            shadowColor: '#131229',
            shadowOffset: { width: 0, height: 8 },
            shadowOpacity: 0.1,
            shadowRadius: 18,
            elevation: 4,
          }}
        >
          <View>
            <Text
              style={{
                fontFamily: AppFonts.sans,
                fontSize: 28,
                lineHeight: 33,
                fontWeight: '800',
                letterSpacing: -0.6,
                color: '#131229',
              }}
            >
              {firstName ? `Rencana\n${firstName}.` : 'Rencana\npertamamu.'}
            </Text>
            <Text
              style={{
                fontFamily: AppFonts.sans,
                fontSize: 13.5,
                lineHeight: 20,
                color: '#3E3300',
                marginTop: 6,
              }}
            >
              3 langkah cepat untuk langsung punya jadwal belajar 14 hari tanpa bentrok.
            </Text>
          </View>

          {/* Reference 3-Block Proportion Preview Strip */}
          <View style={{ flexDirection: 'row', gap: 5 }}>
            <View
              style={{
                flex: 40,
                backgroundColor: '#3B49FF',
                borderRadius: 16,
                paddingHorizontal: 10,
                paddingVertical: 10,
              }}
            >
              <Text
                style={{
                  fontFamily: AppFonts.mono,
                  fontSize: 16,
                  fontWeight: '800',
                  color: '#FFFFFF',
                }}
              >
                30 dtk
              </Text>
              <Text
                style={{
                  fontFamily: AppFonts.sans,
                  fontSize: 11,
                  fontWeight: '700',
                  color: 'rgba(255,255,255,0.86)',
                  marginTop: 2,
                }}
              >
                Setup cepat
              </Text>
            </View>
            <View
              style={{
                flex: 35,
                backgroundColor: '#FFD6EC',
                borderRadius: 16,
                paddingHorizontal: 10,
                paddingVertical: 10,
              }}
            >
              <Text
                style={{
                  fontFamily: AppFonts.mono,
                  fontSize: 16,
                  fontWeight: '800',
                  color: '#131229',
                }}
              >
                25/5
              </Text>
              <Text
                style={{
                  fontFamily: AppFonts.sans,
                  fontSize: 11,
                  fontWeight: '700',
                  color: '#4B2440',
                  marginTop: 2,
                }}
              >
                Timer fokus
              </Text>
            </View>
            <View
              style={{
                flex: 25,
                backgroundColor: '#131229',
                borderRadius: 16,
                paddingHorizontal: 10,
                paddingVertical: 10,
              }}
            >
              <Text
                style={{
                  fontFamily: AppFonts.mono,
                  fontSize: 16,
                  fontWeight: '800',
                  color: '#FFFFFF',
                }}
              >
                07.00
              </Text>
              <Text
                style={{
                  fontFamily: AppFonts.sans,
                  fontSize: 11,
                  fontWeight: '700',
                  color: 'rgba(255,255,255,0.8)',
                  marginTop: 2,
                }}
              >
                Pengingat
              </Text>
            </View>
          </View>

          {/* Numbered White Cards (Exact Reference Style) */}
          <View style={{ gap: 8 }}>
            {(
              [
                {
                  num: '1',
                  title: 'Tambah tugas pertama',
                  sub: 'Catat judul, mata kuliah, dan deadline',
                  onPress: () => router.push('/task/new'),
                },
                {
                  num: '2',
                  title: 'Impor tugas sekelas',
                  sub: 'Tempel tautan dari grup WA kelas',
                  onPress: () => router.push('/(tabs)/tasks'),
                },
                {
                  num: '3',
                  title: 'Atur jam kosong & kalender',
                  sub: 'Pilih jam luang atau tarik Google Calendar',
                  onPress: () => router.push('/(tabs)/time'),
                },
              ] as const
            ).map((step) => (
              <Pressable
                key={step.num}
                onPress={step.onPress}
                style={({ pressed }) => ({
                  flexDirection: 'row',
                  alignItems: 'center',
                  backgroundColor: '#FFFFFF',
                  borderRadius: 16,
                  padding: 12,
                  gap: 12,
                  opacity: pressed ? 0.85 : 1,
                })}
              >
                <View
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 9,
                    backgroundColor: '#FFD426',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text
                    style={{
                      fontFamily: AppFonts.mono,
                      fontSize: 14,
                      fontWeight: '800',
                      color: '#131229',
                    }}
                  >
                    {step.num}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text
                    style={{
                      fontFamily: AppFonts.sans,
                      fontSize: 14,
                      fontWeight: '800',
                      color: '#131229',
                    }}
                  >
                    {step.title}
                  </Text>
                  <Text
                    style={{
                      fontFamily: AppFonts.sans,
                      fontSize: 12,
                      color: '#4B4A68',
                    }}
                  >
                    {step.sub}
                  </Text>
                </View>
                <DesignIcon name="chevronRight" size={17} color="#727190" />
              </Pressable>
            ))}
          </View>

          {/* Full-Width Midnight Pill CTA (Exact Reference Bottom-Right Button) */}
          <Pressable
            onPress={() => router.push('/setup')}
            style={({ pressed }) => ({
              height: 50,
              borderRadius: 999,
              backgroundColor: '#131229',
              alignItems: 'center',
              justifyContent: 'center',
              transform: [{ scale: pressed ? 0.98 : 1 }],
            })}
          >
            <Text
              style={{
                fontFamily: AppFonts.sans,
                fontSize: 15,
                fontWeight: '800',
                color: '#FFFFFF',
              }}
            >
              Mulai Cepat 30 Detik →
            </Text>
          </Pressable>
        </View>
      ) : (
        <>
          {heroAndKpi}

          {/* Mobile Compact Segmented Switcher — Midnight Pill + Butter Yellow active (reference style) */}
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
                { id: 'agenda', label: `Agenda (${todaySessions.length})` },
                { id: 'tenggat', label: `Tenggat (${active.length})` },
                { id: 'ringkasan', label: 'Lainnya' },
              ] as const
            ).map((tab) => {
              const selected = mobileSection === tab.id;
              return (
                <Pressable
                  key={tab.id}
                  onPress={() => setMobileSection(tab.id)}
                  style={{
                    flex: 1,
                    paddingVertical: 8,
                    borderRadius: 999,
                    alignItems: 'center',
                    backgroundColor: selected ? colors.accent : 'transparent',
                  }}
                >
                  <Text
                    style={{
                      fontFamily: AppFonts.sans,
                      fontSize: 12.5,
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

          <ErrorNotice message={planner.error} />

          {mobileSection === 'agenda' ? (
            <>
              {planner.needsReschedule ? (
                <Notice
                  title="Jadwal perlu diperbarui"
                  message="Data tugas atau jam kosong berubah. Perbarui jadwal di tab Jadwal."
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

              {crunch.hasWarning && peak ? (
                <Notice
                  title={
                    crunch.level === 'deficit'
                      ? `Waktu kurang (${peak.densityPercent}%)`
                      : `Jadwal mulai padat (${peak.densityPercent}%)`
                  }
                  message={`${peak.tasksUpToDeadline.length} tugas sebelum ${dateLabel(peak.deadlineAt)} butuh ${peak.cumulativeDemandMinutes} mnt dari ${peak.cumulativeAvailableMinutes} mnt tersedia.`}
                  tone={crunch.level === 'deficit' ? 'danger' : 'warning'}
                />
              ) : null}

              {todaySessions.length === 0 ? (
                <EmptyState
                  title="Belum ada jadwal hari ini"
                  message="Buka tab Jadwal untuk menyusun sesi belajar otomatis."
                  action={
                    <AppTextButton
                      label="Susun jadwal"
                      icon="arrowRight"
                      onPress={() => router.push('/(tabs)/schedule')}
                    />
                  }
                />
              ) : (
                <PaperCard style={{ paddingVertical: 6, paddingHorizontal: 8 }}>
                  {todaySessions.map((s, idx) => {
                    const task = planner.taskById(s.taskId);
                    const dur = minutesBetween(s.startsAt, s.endsAt);
                    return (
                      <View key={s.id}>
                        <SessionListRow
                          startClock={clockLabel(s.startsAt)}
                          durationLabel={`${dur} mnt`}
                          title={task?.title ?? s.taskId}
                          subtitle={`${clockLabel(s.startsAt)}–${clockLabel(s.endsAt)} WIB${task?.course ? ` · ${task.course}` : ''}`}
                          statusText={statusLabel(s.status)}
                          statusTone={
                            s.status === 'completed'
                              ? 'success'
                              : s.status === 'missed'
                                ? 'danger'
                                : 'info'
                          }
                          onPress={() => router.push(`/session/${s.id}`)}
                        />
                        {idx < todaySessions.length - 1 ? (
                          <View
                            style={{
                              height: 1,
                              backgroundColor: colors.border,
                              marginHorizontal: 8,
                            }}
                          />
                        ) : null}
                      </View>
                    );
                  })}
                </PaperCard>
              )}
            </>
          ) : mobileSection === 'tenggat' ? (
            <>
              {overdue.length > 0 ? (
                <PaperCard
                  borderColor={`${colors.dangerInk}55`}
                  style={{ paddingVertical: 8, paddingHorizontal: 12 }}
                >
                  <Text
                    style={[
                      uiTextStyles.bodySmall,
                      {
                        color: colors.dangerInk,
                        fontWeight: '800',
                        marginBottom: 6,
                      },
                    ]}
                  >
                    TERLAMBAT ({overdue.length})
                  </Text>
                  {overdue.map((t, idx) => (
                    <View key={t.id}>
                      <Pressable
                        onPress={() => router.push(`/task/${t.id}`)}
                        style={{
                          flexDirection: 'row',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          paddingVertical: 8,
                          gap: 8,
                        }}
                      >
                        <Text
                          numberOfLines={1}
                          style={[
                            uiTextStyles.bodyMedium,
                            { color: colors.ink, fontWeight: '700', flex: 1 },
                          ]}
                        >
                          {t.title}
                        </Text>
                        <Text
                          style={[
                            uiTextStyles.mono,
                            { color: colors.dangerInk, fontSize: 12 },
                          ]}
                        >
                          {t.remainingMinutes} mnt
                        </Text>
                      </Pressable>
                      {idx < overdue.length - 1 ? <Divider /> : null}
                    </View>
                  ))}
                </PaperCard>
              ) : null}

              {upcomingActive.length === 0 ? (
                <EmptyState
                  title="Belum ada tugas mendatang"
                  message="Tambah tugas kuliah pertamamu sekarang."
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
                <PaperCard style={{ paddingVertical: 6, paddingHorizontal: 10 }}>
                  {upcomingActive.slice(0, 6).map((t, idx) => {
                    const relBadge = computeRelativeDeadlineBadge(
                      t.deadlineAt,
                      planner.now,
                    );
                    const dotColor =
                      relBadge.tone === 'warning'
                        ? colors.warningInk
                        : relBadge.tone === 'info'
                          ? colors.infoInk
                          : colors.primary;
                    return (
                      <View key={t.id}>
                        <Pressable
                          onPress={() => router.push(`/task/${t.id}`)}
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            paddingVertical: 9,
                            paddingHorizontal: 4,
                            gap: 10,
                          }}
                        >
                          <View
                            style={{
                              width: 8,
                              height: 8,
                              borderRadius: 4,
                              backgroundColor: dotColor,
                            }}
                          />
                          <View style={{ flex: 1, minWidth: 0 }}>
                            <Text
                              numberOfLines={1}
                              style={[
                                uiTextStyles.bodyMedium,
                                { color: colors.ink, fontWeight: '700' },
                              ]}
                            >
                              {t.title}
                            </Text>
                            <Text
                              numberOfLines={1}
                              style={[
                                uiTextStyles.bodySmall,
                                { color: colors.inkSecondary },
                              ]}
                            >
                              {t.course ? `${t.course} · ` : ''}
                              {relBadge.label}
                            </Text>
                          </View>
                          <Text
                            style={[
                              uiTextStyles.mono,
                              {
                                color: colors.inkSecondary,
                                fontSize: 12,
                                fontVariant: ['tabular-nums'],
                              },
                            ]}
                          >
                            {formatMinutesDuration(t.remainingMinutes)}
                          </Text>
                        </Pressable>
                        {idx < Math.min(upcomingActive.length, 6) - 1 ? (
                          <Divider />
                        ) : null}
                      </View>
                    );
                  })}
                </PaperCard>
              )}
            </>
          ) : (
            <>
              <Pressable onPress={() => router.push('/insights')}>
                <PaperCard>
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                    }}
                  >
                    <View
                      style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}
                    >
                      <View
                        style={{
                          width: 38,
                          height: 38,
                          borderRadius: 11,
                          backgroundColor: colors.primarySoft,
                          alignItems: 'center',
                          justifyContent: 'center',
                          marginRight: 12,
                        }}
                      >
                        <DesignIcon
                          name="barChart"
                          size={19}
                          color={colors.primary}
                          filled
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text
                          style={[
                            uiTextStyles.titleMedium,
                            { color: colors.ink },
                          ]}
                        >
                          Wawasan belajar
                        </Text>
                        <Text
                          style={[
                            uiTextStyles.bodySmall,
                            { color: colors.inkSecondary, marginTop: 1 },
                          ]}
                        >
                          {insights.isEmpty
                            ? 'Lihat progres & konsistensi belajarmu.'
                            : `${formatMinutesDuration(insights.totalCompletedMinutes)} · ${insights.activeDaysLast14} hari aktif`}
                        </Text>
                      </View>
                    </View>
                    <DesignIcon
                      name="chevronRight"
                      size={18}
                      color={colors.inkMuted}
                    />
                  </View>
                </PaperCard>
              </Pressable>

              {planner.shouldShowOnboardingGuide ? (
                <PaperCard
                  color={colors.primarySoft}
                  borderColor={`${colors.primary}33`}
                >
                  <View
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: 8,
                    }}
                  >
                    <Text
                      style={[
                        uiTextStyles.titleMedium,
                        { color: colors.onPrimarySoft, fontWeight: '700' },
                      ]}
                    >
                      Panduan mulai ({onboardingCompletedSteps}/3)
                    </Text>
                    <AppTextButton
                      label="Tutup"
                      color={colors.onPrimarySoft}
                      onPress={() => void planner.dismissOnboarding()}
                    />
                  </View>
                  <AppButton
                    label="Mulai cepat 30 detik"
                    icon="arrowRight"
                    compact
                    onPress={() => router.push('/setup')}
                  />
                </PaperCard>
              ) : null}

              {planner.pendingOfflineDrafts.length > 0 ? (
                <Notice
                  title={`${planner.pendingOfflineDrafts.length} draf luring menunggu dikirim`}
                  message="Kirim draf progres saat koneksi kembali normal."
                  tone="warning"
                  action={
                    !planner.isOfflineSnapshot ? (
                      <AppTextButton
                        label="Kirim semua"
                        onPress={() =>
                          void planner.submitAllPendingOfflineDrafts()
                        }
                      />
                    ) : undefined
                  }
                />
              ) : null}
            </>
          )}
        </>
      )}
      <View style={{ height: AppLayout.space8 }} />
      <ConfirmModal
        visible={zeroGuiltModalOpen}
        title="Tidak apa-apa, istirahat dulu"
        message={
          zeroGuiltSim
            ? zeroGuiltSim.shortfallMinutes > 0
              ? `Sisa sesi hari ini akan digeser otomatis (${zeroGuiltSim.nextScheduledSessions} sesi terjadwal). Catatan jujur: ada ${zeroGuiltSim.affectedShortfallTasks} tugas yang berpotensi kurang ${formatMinutesDuration(zeroGuiltSim.shortfallMinutes)} — Anda tetap bisa istirahat hari ini dan atur prioritas besok.`
              : `Sisa sesi hari ini akan digeser otomatis ke hari luang berikutnya (${zeroGuiltSim.nextScheduledSessions} sesi tetap aman sebelum tenggat)${zeroGuiltSim.nextStartAt ? `. Sesi berikutnya mulai ${dateTimeLabel(zeroGuiltSim.nextStartAt)} WIB.` : '.'}`
            : 'Sisa jadwal hari ini akan ditutup sebagai waktu istirahat dan sesi belajar otomatis digeser ke hari berikutnya.'
        }
        confirmLabel={shiftingToday ? 'Menggeser…' : 'Geser & Istirahat'}
        onCancel={() => setZeroGuiltModalOpen(false)}
        onConfirm={() => void handleConfirmZeroGuiltShift()}
      />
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
      style={({ pressed }) => [
        {
          flexDirection: 'row',
          alignItems: 'center',
          paddingVertical: 7,
          opacity: pressed ? 0.72 : 1,
        },
        Platform.OS === 'web' ? ({ cursor: 'pointer' } as ViewStyle) : null,
      ]}
    >
      <DesignIcon
        name={done ? 'checkCircle' : 'arrowRight'}
        size={17}
        color={done ? colors.primary : colors.onPrimarySoft}
        filled={done}
      />
      <Text
        style={[
          uiTextStyles.bodySmall,
          {
            color: colors.onPrimarySoft,
            marginLeft: 10,
            flex: 1,
            textDecorationLine: done ? 'line-through' : 'none',
            opacity: done ? 0.7 : 1,
          },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}
