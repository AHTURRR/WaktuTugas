import React, { useCallback, useMemo, useState } from 'react';
import { Image, Modal, Platform, Pressable, ScrollView, Text, View, ViewStyle } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Href, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { DesignIcon } from '../../src/components/DesignIcon';
import { OfflineBanner } from '../../src/components/OfflineBanner';
import { PhotoLightboxModal } from '../../src/components/PhotoLightboxModal';
import { ScheduleVisualizerCard } from '../../src/components/ScheduleVisualizerCard';
import { useToast } from '../../src/components/ToastProvider';
import { WeeklySummaryCard } from '../../src/components/WeeklySummaryCard';
import {
  AppButton,
  Divider,
  EmptyState,
  ErrorNotice,
  FocusPanel,
  Notice,
  PageContent,
  PageHeading,
  PaperCard,
  ResponsiveColumns,
  SectionHeader,
  SelectChip,
  SessionListRow,
  StatusBadge,
  uiTextStyles,
  useIsDesktopWeb,
} from '../../src/components/ui';
import {
  GoogleCalendarSyncError,
  activitySignature,
  fetchGoogleCalendarActivities,
  isGoogleCalendarImportedActivity,
} from '../../src/data/googleCalendarSync';
import { downloadIcsOnWeb, shareIcsFile } from '../../src/data/icsFileIo';
import { pickDocumentationPhoto } from '../../src/data/photoPicker';
import {
  SessionPhoto,
  deleteSessionPhoto,
  listSessionPhotos,
  updateSessionPhotoCaption,
  uploadSessionPhoto,
} from '../../src/data/sessionDocumentationApi';
import {
  PredictedFreeSlot,
  predictTrulyFreeSlots,
  predictedSlotToTimeWindow,
} from '../../src/planner/freeSlotPredictor';
import { createActivity, createTimeWindow, statusLabel } from '../../src/planner/models';
import {
  PACING_BALANCED_60_10,
  PACING_DEEP_90_15,
  buildPreview,
  expandWindows,
} from '../../src/planner/schedule';
import {
  clockLabel,
  dateLabel,
  dateTimeLabel,
  formatMinutesDuration,
  minutesBetween,
  wibDateKey,
} from '../../src/planner/time';
import { useAuth } from '../../src/state/AuthContext';
import { usePlanner } from '../../src/state/PlannerContext';
import { useAppTheme } from '../../src/theme/ThemeContext';
import { AppLayout } from '../../src/theme/tokens';

export default function ScheduleScreen() {
  const { missing } = useLocalSearchParams<{ missing?: string }>();
  const auth = useAuth();
  const planner = usePlanner();
  const router = useRouter();
  const { showToast } = useToast();
  const { colors } = useAppTheme();
  const isDesktop = useIsDesktopWeb();

  const [icsFallback, setIcsFallback] = useState<{
    content: string;
    count: number;
  } | null>(null);
  const [syncingGoogleCalendar, setSyncingGoogleCalendar] = useState(false);
  const [cancelingGoogleCalendar, setCancelingGoogleCalendar] = useState(false);
  const [quickApplying, setQuickApplying] = useState(false);
  const [mobileSchedTab, setMobileSchedTab] = useState<'calendar' | 'sessions' | 'tools'>('calendar');
  const [sessionPhotos, setSessionPhotos] = useState<SessionPhoto[]>([]);
  const [uploadingPhotoTarget, setUploadingPhotoTarget] = useState<string | null>(null);
  const [selectedPhoto, setSelectedPhoto] = useState<SessionPhoto | null>(null);

  const loadSessionPhotos = useCallback(async () => {
    try {
      const data = await listSessionPhotos({ isDemoMode: planner.isDemoMode });
      setSessionPhotos(data);
    } catch {
      // Keep existing photos if background refresh fails
    }
  }, [planner.isDemoMode]);

  useFocusEffect(
    useCallback(() => {
      void loadSessionPhotos();
    }, [loadSessionPhotos]),
  );

  const photosBySessionId = useMemo(() => {
    const map = new Map<string, SessionPhoto[]>();
    for (const p of sessionPhotos) {
      const list = map.get(p.sessionId);
      if (list) list.push(p);
      else map.set(p.sessionId, [p]);
    }
    return map;
  }, [sessionPhotos]);

  const handleQuickUploadPhoto = async (target: {
    sessionId: string;
    taskId: string | null;
    taskTitle: string;
    sessionStartsAt: Date;
  }) => {
    if (uploadingPhotoTarget || planner.isOfflineSnapshot) return;
    setUploadingPhotoTarget(target.sessionId);
    try {
      const picked = await pickDocumentationPhoto();
      if (!picked) return;
      const created = await uploadSessionPhoto({
        sessionId: target.sessionId,
        taskId: target.taskId,
        taskTitle: target.taskTitle,
        sessionStartsAt: target.sessionStartsAt,
        caption: '',
        photo: picked,
        isDemoMode: planner.isDemoMode,
      });
      setSessionPhotos((prev) => [created, ...prev]);
      showToast({
        message: 'Foto dokumentasi tertempel di jadwal & galeri!',
        tone: 'success',
      });
    } catch (err) {
      showToast({
        message:
          err instanceof Error
            ? err.message
            : 'Gagal mengunggah foto dokumentasi.',
        tone: 'danger',
      });
    } finally {
      setUploadingPhotoTarget(null);
    }
  };

  const handleAddPhotoForSession = (sessionId: string) => {
    const sess = planner.sessionById(sessionId);
    if (!sess) return;
    const task = planner.taskById(sess.taskId);
    void handleQuickUploadPhoto({
      sessionId: sess.id,
      taskId: task?.id ?? sess.taskId,
      taskTitle: task?.title ?? sess.taskId,
      sessionStartsAt: sess.startsAt,
    });
  };

  const handleAddPhotoForDate = (dateUtc: Date) => {
    const key = wibDateKey(dateUtc);
    const matchingSession = planner.snapshot.sessions.find(
      (s) => wibDateKey(s.startsAt) === key,
    );
    if (matchingSession) {
      handleAddPhotoForSession(matchingSession.id);
      return;
    }
    void handleQuickUploadPhoto({
      sessionId: `cal-${key}`,
      taskId: null,
      taskTitle: `Dokumentasi ${dateLabel(dateUtc)}`,
      sessionStartsAt: dateUtc,
    });
  };

  const handleSavePhotoCaption = async (
    photo: SessionPhoto,
    nextCaption: string,
  ) => {
    const clean = await updateSessionPhotoCaption({
      id: photo.id,
      caption: nextCaption,
      isDemoMode: planner.isDemoMode,
    });
    setSessionPhotos((prev) =>
      prev.map((p) => (p.id === photo.id ? { ...p, caption: clean } : p)),
    );
    setSelectedPhoto((prev) =>
      prev && prev.id === photo.id ? { ...prev, caption: clean } : prev,
    );
    showToast({ message: 'Catatan foto diperbarui.', tone: 'success' });
  };

  const handleDeletePhoto = async (photo: SessionPhoto) => {
    await deleteSessionPhoto({ photo, isDemoMode: planner.isDemoMode });
    setSessionPhotos((prev) => prev.filter((p) => p.id !== photo.id));
    showToast({ message: 'Foto dokumentasi dihapus.', tone: 'info' });
  };

  const handleQuickApplyRecommendation = async () => {
    if (quickApplying || locked || planner.hasStartedPlanned) return;
    setQuickApplying(true);
    try {
      const previewOk = await planner.generatePreview();
      if (!previewOk) return;
      const confirmOk = await planner.confirmSchedule();
      if (confirmOk) {
        showToast({
          message: 'Jadwal rekomendasi berhasil diterapkan!',
          tone: 'success',
        });
      }
    } finally {
      setQuickApplying(false);
    }
  };

  const handleSeedDefaultFreeWindows = async () => {
    if (quickApplying || locked) return;
    setQuickApplying(true);
    try {
      const slotsToUse =
        predictedFreeSlots.length > 0 ? predictedFreeSlots.slice(0, 4) : [];
      let added = 0;
      if (slotsToUse.length > 0) {
        for (let i = 0; i < slotsToUse.length; i++) {
          const rev = planner.getLatestRevision();
          const win = predictedSlotToTimeWindow(
            slotsToUse[i],
            `pred-tw-${rev + 1}-${i}`,
          );
          const ok = await planner.saveWindow(win, { expectedRevision: rev });
          if (ok) added += 1;
        }
      } else {
        for (let day = 1; day <= 7; day++) {
          const rev = planner.getLatestRevision();
          const win = createTimeWindow({
            id: `default-tw-${rev + 1}-${day}`,
            weekday: day,
            startMinute: 19 * 60,
            endMinute: 22 * 60,
          });
          const ok = await planner.saveWindow(win, { expectedRevision: rev });
          if (ok) added += 1;
        }
      }
      if (added > 0) {
        if (!planner.hasStartedPlanned) {
          const pOk = await planner.generatePreview();
          if (pOk) await planner.confirmSchedule();
        }
        showToast({
          message:
            slotsToUse.length > 0
              ? `${added} slot waktu benar-benar kosong dipakai & jadwal disusun!`
              : 'Jam luang 19.00–22.00 WIB ditambahkan untuk semua hari!',
          tone: 'success',
        });
      }
    } finally {
      setQuickApplying(false);
    }
  };

  const handleUseSinglePredictedSlot = async (slot: PredictedFreeSlot) => {
    if (quickApplying || locked) return;
    setQuickApplying(true);
    try {
      const rev = planner.getLatestRevision();
      const win = predictedSlotToTimeWindow(slot, `pred-tw-${rev + 1}`);
      const ok = await planner.saveWindow(win, { expectedRevision: rev });
      if (ok) {
        if (!planner.hasStartedPlanned) {
          const pOk = await planner.generatePreview();
          if (pOk) await planner.confirmSchedule();
        }
        showToast({
          message: `Slot ${dateLabel(slot.startsAt)} ${clockLabel(slot.startsAt)}–${clockLabel(slot.endsAt)} WIB ditambahkan!`,
          tone: 'success',
        });
      }
    } finally {
      setQuickApplying(false);
    }
  };

  const sessions = [...planner.snapshot.sessions].sort(
    (a, b) => a.startsAt.getTime() - b.startsAt.getTime(),
  );
  const invalidIds = new Set(planner.invalidPlannedIds);
  const locked = planner.isPending || planner.isOfflineSnapshot;

  const missedSessions = sessions.filter((s) => s.status === 'missed');
  const latestMissed = missedSessions[missedSessions.length - 1] ?? null;
  const latestMissedTask = latestMissed
    ? planner.taskById(latestMissed.taskId)
    : undefined;
  const showMissedRecovery =
    planner.needsReschedule &&
    latestMissed !== null &&
    latestMissedTask !== undefined &&
    latestMissedTask.remainingMinutes > 0;

  const activeTasks = useMemo(
    () => planner.snapshot.tasks.filter((t) => t.remainingMinutes > 0),
    [planner.snapshot.tasks],
  );
  const availableSlots = useMemo(
    () => expandWindows(planner.snapshot, planner.now),
    [planner.snapshot, planner.now],
  );
  const availableMinutesTotal = useMemo(
    () => availableSlots.reduce((sum, s) => sum + s.minutes, 0),
    [availableSlots],
  );
  const liveRecommendation = useMemo(() => {
    if (
      planner.hasStartedPlanned ||
      activeTasks.length === 0 ||
      availableSlots.length === 0
    ) {
      return null;
    }
    try {
      return buildPreview(planner.snapshot, planner.now, {
        pacing: planner.pacingConfig,
      });
    } catch {
      return null;
    }
  }, [
    planner.hasStartedPlanned,
    planner.snapshot,
    planner.now,
    planner.pacingConfig,
    activeTasks.length,
    availableSlots.length,
  ]);
  const liveRecommendedMinutes = useMemo(
    () =>
      liveRecommendation
        ? liveRecommendation.sessions.reduce(
            (sum, s) => sum + minutesBetween(s.startsAt, s.endsAt),
            0,
          )
        : 0,
    [liveRecommendation],
  );
  const predictedFreeSlots = useMemo(
    () =>
      predictTrulyFreeSlots({
        snapshot: planner.snapshot,
        now: planner.now,
        quietHours: {
          enabled: planner.localReminderPrefs.quietHoursEnabled,
          startMinute: planner.localReminderPrefs.quietStartMinute,
          endMinute: planner.localReminderPrefs.quietEndMinute,
        },
        horizonDays: 7,
        maxResults: 4,
      }),
    [
      planner.snapshot,
      planner.now,
      planner.localReminderPrefs.quietHoursEnabled,
      planner.localReminderPrefs.quietStartMinute,
      planner.localReminderPrefs.quietEndMinute,
    ],
  );

  const handleExportIcs = async () => {
    const result = planner.exportConfirmedScheduleToIcs();
    if (result.exportedCount === 0) {
      showToast({
        message: 'Belum ada sesi mendatang yang terkonfirmasi untuk diekspor.',
        tone: 'warning',
      });
      return;
    }
    const shared = await shareIcsFile(result.content);
    if (!shared) {
      setIcsFallback({ content: result.content, count: result.exportedCount });
    }
  };

  const importedGcalActivities = planner.snapshot.activities.filter(
    isGoogleCalendarImportedActivity,
  );

  const handleSyncGoogleCalendar = async () => {
    if (syncingGoogleCalendar || cancelingGoogleCalendar) return;
    if (!auth.googleCalendarToken) {
      const ok = await auth.connectGoogleCalendar();
      if (!ok && auth.error) {
        showToast({ message: auth.error, tone: 'warning' });
      }
      return;
    }

    setSyncingGoogleCalendar(true);
    try {
      const incoming = await fetchGoogleCalendarActivities({
        accessToken: auth.googleCalendarToken,
        now: planner.now,
        horizonDays: 30,
      });

      const incomingBySig = new Map(
        incoming.map((item) => [activitySignature(item), item]),
      );
      const existing = planner.snapshot.activities.filter(
        isGoogleCalendarImportedActivity,
      );
      const existingSigs = new Set<string>();

      let removed = 0;
      let added = 0;
      let failed = 0;

      for (const act of existing) {
        const sig = activitySignature(act);
        if (!incomingBySig.has(sig) || existingSigs.has(sig)) {
          const ok = await planner.deleteWindow(act.id, {
            activity: true,
            expectedRevision: planner.getLatestRevision(),
          });
          if (ok) removed += 1;
          else failed += 1;
        } else {
          existingSigs.add(sig);
        }
      }

      let idx = 0;
      for (const [sig, cand] of incomingBySig.entries()) {
        if (existingSigs.has(sig)) continue;
        idx += 1;
        const rev = planner.getLatestRevision();
        const act = createActivity({
          id: `gcal-${rev + 1}-${idx}`,
          kind: 'event',
          label: cand.label,
          date: cand.date,
          startMinute: cand.startMinute,
          endMinute: cand.endMinute,
        });
        const ok = await planner.saveActivity(act, { expectedRevision: rev });
        if (ok) added += 1;
        else failed += 1;
      }

      const parts: string[] = [];
      if (added > 0) parts.push(`${added} acara ditambahkan`);
      if (removed > 0) parts.push(`${removed} acara lama dihapus`);
      if (failed > 0) parts.push(`${failed} gagal`);

      showToast({
        message:
          parts.length > 0
            ? `Sinkron Google Calendar selesai (${parts.join(', ')})`
            : incoming.length === 0
              ? 'Tidak ada acara di Google Calendar Anda untuk 30 hari ke depan.'
              : `Semua ${incoming.length} acara Google Calendar sudah sinkron di WaktuTugas.`,
        tone: failed > 0 ? 'warning' : 'success',
      });
    } catch (err) {
      if (err instanceof GoogleCalendarSyncError) {
        if (err.code === 'auth_expired' || err.code === 'insufficient_scope') {
          await auth.clearGoogleCalendarToken();
        }
        showToast({ message: err.message, tone: 'warning' });
      } else {
        showToast({
          message: 'Gagal mengambil jadwal dari Google Calendar. Coba lagi.',
          tone: 'warning',
        });
      }
    } finally {
      setSyncingGoogleCalendar(false);
    }
  };

  const handleCancelGoogleCalendarSync = async () => {
    if (syncingGoogleCalendar || cancelingGoogleCalendar) return;
    setCancelingGoogleCalendar(true);
    try {
      const existing = planner.snapshot.activities.filter(
        isGoogleCalendarImportedActivity,
      );
      let removedCount = 0;
      for (const act of existing) {
        const ok = await planner.deleteWindow(act.id, {
          activity: true,
          expectedRevision: planner.getLatestRevision(),
        });
        if (ok) removedCount += 1;
      }
      await auth.clearGoogleCalendarToken();
      showToast({
        message:
          removedCount > 0
            ? `Sinkronisasi dibatalkan (${removedCount} acara Google Calendar dihapus dari WaktuTugas)`
            : 'Sinkronisasi Google Calendar dibatalkan',
        tone: 'success',
      });
    } finally {
      setCancelingGoogleCalendar(false);
    }
  };

  return (
    <>
      <PageContent wide>
        <OfflineBanner />
        {isDesktop ? (
          <PageHeading
            title="Jadwal 14 hari"
            subtitle={`${sessions.length} sesi tercatat · semua jam dalam WIB`}
          />
        ) : null}

        <ResponsiveColumns
          primary={
            <>
              {isDesktop ? (
              <FocusPanel
                eyebrow="AGENDA FOKUS"
                icon="calendar"
                title="Rencana Anda."
                description="Rencana yang realistis dimulai dari waktu yang benar-benar tersedia."
                footer={
                  <View style={{ gap: AppLayout.space12 }}>
                    <View
                      style={{
                        flexDirection: 'row',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: 8,
                      }}
                    >
                      <StatusBadge
                        label={
                          sessions.length === 0
                            ? 'Belum ada jadwal'
                            : planner.needsReschedule
                              ? 'Perlu ditinjau'
                              : 'Terkonfirmasi'
                        }
                        tone={
                          sessions.length === 0 || planner.needsReschedule
                            ? 'warning'
                            : 'success'
                        }
                        icon={
                          sessions.length === 0
                            ? 'clock'
                            : planner.needsReschedule
                              ? 'alertCircle'
                              : 'checkCircle'
                        }
                      />
                      <Text
                        style={[
                          uiTextStyles.bodySmall,
                          { color: colors.onPanel, fontWeight: '600', opacity: 0.8 },
                        ]}
                      >
                        Semua jam WIB
                      </Text>
                    </View>

                    <View
                      style={{
                        flexDirection: 'row',
                        flexWrap: 'wrap',
                        gap: 8,
                        alignSelf: isDesktop ? 'flex-start' : undefined,
                      }}
                    >
                      <AppButton
                        label={planner.isPending ? 'Menghitung…' : 'Hitung pratinjau'}
                        icon="refresh"
                        highlighted
                        disabled={locked || planner.hasStartedPlanned}
                        onPress={async () => {
                          const ok = await planner.generatePreview();
                          if (ok) {
                            router.push('/schedule/preview');
                          }
                        }}
                      />
                      <AppButton
                        label={
                          uploadingPhotoTarget
                            ? 'Mengunggah…'
                            : 'Tambah foto'
                        }
                        icon="camera"
                        secondary
                        loading={Boolean(uploadingPhotoTarget)}
                        disabled={Boolean(uploadingPhotoTarget) || planner.isOfflineSnapshot}
                        onPress={() => handleAddPhotoForDate(planner.now)}
                      />
                      <AppButton
                        label={
                          sessionPhotos.length > 0
                            ? `Galeri (${sessionPhotos.length})`
                            : 'Galeri'
                        }
                        icon="image"
                        secondary
                        onPress={() => router.push('/gallery' as Href)}
                      />
                    </View>
                  </View>
                }
              />
              ) : (
                /* Compact 1-Row Mobile Cobalt Command Strip */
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
                    <Text
                      style={{
                        fontSize: 15,
                        fontWeight: '800',
                        color: '#FFFFFF',
                      }}
                    >
                      Jadwal · {sessions.length} sesi
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={[
                        uiTextStyles.bodySmall,
                        { color: 'rgba(255,255,255,0.82)', marginTop: 1 },
                      ]}
                    >
                      {sessions.length === 0
                        ? 'Belum ada jadwal · WIB'
                        : planner.needsReschedule
                          ? 'Perlu disusun ulang · WIB'
                          : 'Terkonfirmasi · WIB'}
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Pressable
                      onPress={() => handleAddPhotoForDate(planner.now)}
                      disabled={
                        Boolean(uploadingPhotoTarget) ||
                        planner.isOfflineSnapshot
                      }
                      accessibilityRole="button"
                      accessibilityLabel="Tambah foto dokumentasi"
                      style={({ pressed }) => [
                        {
                          width: 36,
                          height: 36,
                          borderRadius: 18,
                          backgroundColor: 'rgba(19, 18, 41, 0.28)',
                          alignItems: 'center',
                          justifyContent: 'center',
                          opacity:
                            Boolean(uploadingPhotoTarget) ||
                            planner.isOfflineSnapshot
                              ? 0.5
                              : 1,
                          transform: [{ scale: pressed ? 0.93 : 1 }],
                        },
                      ]}
                    >
                      <DesignIcon name="camera" size={17} color="#FFFFFF" />
                    </Pressable>
                    <Pressable
                      onPress={() => router.push('/gallery' as Href)}
                      accessibilityRole="button"
                      accessibilityLabel="Buka galeri dokumentasi"
                      style={({ pressed }) => [
                        {
                          width: 36,
                          height: 36,
                          borderRadius: 18,
                          backgroundColor: 'rgba(19, 18, 41, 0.28)',
                          alignItems: 'center',
                          justifyContent: 'center',
                          transform: [{ scale: pressed ? 0.93 : 1 }],
                        },
                      ]}
                    >
                      <DesignIcon name="image" size={17} color="#FFFFFF" />
                    </Pressable>
                    <AppButton
                      label={planner.isPending ? '…' : 'Susun'}
                      icon="refresh"
                      highlighted
                      compact
                      disabled={locked || planner.hasStartedPlanned}
                      onPress={async () => {
                        const ok = await planner.generatePreview();
                        if (ok) {
                          router.push('/schedule/preview');
                        }
                      }}
                    />
                  </View>
                </View>
              )}

              {missing === '1' ? (
                <ErrorNotice message="Hitung pratinjau terlebih dahulu." />
              ) : null}

              {planner.hasStartedPlanned ? (
                <Notice
                  title="Catat progres dahulu"
                  message="Tutup progres sesi yang sudah mulai sebelum menyusun ulang."
                  tone="warning"
                />
              ) : null}

              {planner.needsReschedule ? (
                <Notice
                  title="Jadwal perlu ditinjau"
                  message={`Data berubah. ${planner.invalidPlannedIds.length} sesi mendatang tidak sesuai data terbaru.`}
                  tone="warning"
                />
              ) : null}

              {activeTasks.length > 0 && availableSlots.length === 0 ? (
                <PaperCard color={colors.warningBg}>
                  <SectionHeader
                    title="Prediksi waktu benar-benar kosong"
                    subtitle={
                      predictedFreeSlots.length > 0
                        ? `Slot belajar masih 0 mnt. Sistem mendeteksi ${predictedFreeSlots.length} celah waktu bebas bentrok (di luar kuliah, acara Google Calendar, dan jam tenang):`
                        : `Anda memiliki ${activeTasks.length} tugas aktif dan ${planner.snapshot.activities.length} kegiatan, tetapi slot bersih 14 hari masih 0 menit.`
                    }
                  />
                  {predictedFreeSlots.length > 0 ? (
                    <View style={{ gap: 8, marginBottom: 12 }}>
                      {predictedFreeSlots.slice(0, 3).map((slot) => (
                        <View
                          key={`${slot.dateKey}-${slot.startMinute}`}
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            backgroundColor: colors.surface,
                            borderRadius: 10,
                            paddingHorizontal: 12,
                            paddingVertical: 8,
                            gap: 8,
                          }}
                        >
                          <View style={{ flex: 1 }}>
                            <Text
                              style={[
                                uiTextStyles.bodySmall,
                                { color: colors.ink, fontWeight: '700' },
                              ]}
                            >
                              {dateLabel(slot.startsAt)} · {clockLabel(slot.startsAt)}–{clockLabel(slot.endsAt)} WIB
                            </Text>
                            <Text
                              style={[
                                uiTextStyles.bodySmall,
                                { color: colors.inkSecondary },
                              ]}
                            >
                              Kosong penuh ({formatMinutesDuration(slot.minutes)})
                            </Text>
                          </View>
                          <AppButton
                            label="Pakai"
                            compact
                            secondary
                            disabled={locked || quickApplying}
                            onPress={() => void handleUseSinglePredictedSlot(slot)}
                          />
                        </View>
                      ))}
                    </View>
                  ) : null}
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    <View style={{ flex: 1, minWidth: 160 }}>
                      <AppButton
                        label={
                          quickApplying
                            ? 'Menyusun…'
                            : predictedFreeSlots.length > 0
                              ? 'Pakai prediksi & susun jadwal'
                              : 'Pakai jam luang 19.00–22.00'
                        }
                        icon="clock"
                        compact
                        loading={quickApplying}
                        disabled={locked || quickApplying}
                        onPress={() => void handleSeedDefaultFreeWindows()}
                      />
                    </View>
                    <View style={{ flex: 1, minWidth: 130 }}>
                      <AppButton
                        label="Atur manual"
                        secondary
                        compact
                        onPress={() => router.push('/(tabs)/time')}
                      />
                    </View>
                  </View>
                </PaperCard>
              ) : liveRecommendation &&
                liveRecommendation.sessions.length > 0 &&
                (sessions.length === 0 || planner.needsReschedule) ? (
                <PaperCard color={colors.infoBg}>
                  <SectionHeader
                    title={`Rekomendasi siap: ${liveRecommendation.sessions.length} sesi (${formatMinutesDuration(liveRecommendedMinutes)})`}
                    subtitle={`Dihitung dari ${activeTasks.length} tugas aktif, ${availableSlots.length} slot bersih (${formatMinutesDuration(availableMinutesTotal)}), dan otomatis menghindari ${planner.snapshot.activities.length} kegiatan Anda.`}
                  />
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    <View style={{ flex: 1, minWidth: 150 }}>
                      <AppButton
                        label={
                          quickApplying
                            ? 'Menerapkan…'
                            : 'Terapkan langsung'
                        }
                        icon="checkCircle"
                        compact
                        loading={quickApplying}
                        disabled={
                          locked || planner.hasStartedPlanned || quickApplying
                        }
                        onPress={() => void handleQuickApplyRecommendation()}
                      />
                    </View>
                    <View style={{ flex: 1, minWidth: 130 }}>
                      <AppButton
                        label="Lihat pratinjau"
                        secondary
                        compact
                        disabled={
                          locked || planner.hasStartedPlanned || quickApplying
                        }
                        onPress={async () => {
                          const ok = await planner.generatePreview();
                          if (ok) router.push('/schedule/preview');
                        }}
                      />
                    </View>
                  </View>
                </PaperCard>
              ) : null}

              {showMissedRecovery && latestMissed && latestMissedTask ? (
                <PaperCard color={colors.infoBg}>
                  <SectionHeader
                    title="Pulihkan rencana sesi terlewat"
                    subtitle={`Sesi ${latestMissedTask.title} (${minutesBetween(latestMissed.startsAt, latestMissed.endsAt)} mnt) terlewat. Pilih cara memulihkan sisa ${latestMissedTask.remainingMinutes} menit sebelum tenggat.`}
                  />
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    <View style={{ flex: 1, minWidth: 140 }}>
                      <AppButton
                        label="Sebar ke slot tersisa"
                        icon="calendar"
                        secondary
                        compact
                        disabled={locked || planner.hasStartedPlanned}
                        onPress={async () => {
                          const ok = await planner.generatePreview();
                          if (ok) router.push('/schedule/preview');
                        }}
                      />
                    </View>
                    <View style={{ flex: 1, minWidth: 140 }}>
                      <AppButton
                        label="Cari slot pengganti"
                        icon="clock"
                        secondary
                        compact
                        disabled={locked}
                        onPress={() =>
                          router.push({
                            pathname: '/schedule/suggest-time',
                            params: {
                              taskId: latestMissedTask.id,
                              shortfall: String(
                                minutesBetween(
                                  latestMissed.startsAt,
                                  latestMissed.endsAt,
                                ),
                              ),
                            },
                          })
                        }
                      />
                    </View>
                  </View>
                </PaperCard>
              ) : null}

              {!isDesktop ? (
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
                      { id: 'calendar', label: 'Kalender' },
                      { id: 'sessions', label: `Sesi (${sessions.length})` },
                      { id: 'tools', label: 'Alat & Sync' },
                    ] as const
                  ).map((tab) => {
                    const selected = mobileSchedTab === tab.id;
                    return (
                      <Pressable
                        key={tab.id}
                        onPress={() => setMobileSchedTab(tab.id)}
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
                            color: selected
                              ? colors.onAccent
                              : 'rgba(255,255,255,0.78)',
                          }}
                        >
                          {tab.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}

              <ErrorNotice message={planner.error} />

              {isDesktop || mobileSchedTab === 'calendar' ? (
                <ScheduleVisualizerCard
                  photos={sessionPhotos}
                  onAddPhotoForSession={handleAddPhotoForSession}
                  onAddPhotoForDate={handleAddPhotoForDate}
                  onSelectPhoto={setSelectedPhoto}
                />
              ) : null}

              {isDesktop || mobileSchedTab === 'sessions' ? (
                <>
                  <SectionHeader
                    title="Sesi terjadwal"
                    subtitle={`${sessions.length} total sesi · ${sessionPhotos.length} foto dokumentasi`}
                    trailing={
                      <View style={{ flexDirection: 'row', gap: 6 }}>
                        <AppButton
                          label="Tambah foto"
                          icon="camera"
                          compact
                          loading={Boolean(uploadingPhotoTarget)}
                          disabled={
                            Boolean(uploadingPhotoTarget) ||
                            planner.isOfflineSnapshot
                          }
                          onPress={() => handleAddPhotoForDate(planner.now)}
                        />
                        <AppButton
                          label={
                            sessionPhotos.length > 0
                              ? `Galeri (${sessionPhotos.length})`
                              : 'Galeri'
                          }
                          icon="image"
                          secondary
                          compact
                          onPress={() => router.push('/gallery' as Href)}
                        />
                      </View>
                    }
                  />

                  {sessions.length === 0 ? (
                    <EmptyState
                      title="Belum ada jadwal terkonfirmasi"
                      message="Tekan Hitung pratinjau untuk melihat usulan sesi belajar selama 14 hari ke depan."
                    />
                  ) : (
                    <PaperCard style={{ paddingVertical: 10, paddingHorizontal: 10 }}>
                      {sessions.map((s, idx) => {
                        const curDate = dateLabel(s.startsAt);
                        const prevDate =
                          idx > 0 ? dateLabel(sessions[idx - 1].startsAt) : null;
                        const task = planner.taskById(s.taskId);
                        const isInvalid = invalidIds.has(s.id);
                        const dur = minutesBetween(s.startsAt, s.endsAt);
                        const rowPhotos = photosBySessionId.get(s.id) ?? [];
                        const isUploadingThis = uploadingPhotoTarget === s.id;

                        return (
                          <View key={s.id}>
                            {curDate !== prevDate ? (
                              <Text
                                style={[
                                  uiTextStyles.bodySmall,
                                  {
                                    color: colors.inkMuted,
                                    fontWeight: '700',
                                    letterSpacing: 0.4,
                                    textTransform: 'uppercase',
                                    paddingHorizontal: 8,
                                    marginTop: idx === 0 ? 4 : 16,
                                    marginBottom: 6,
                                  },
                                ]}
                              >
                                {curDate}
                              </Text>
                            ) : null}
                            <SessionListRow
                              startClock={clockLabel(s.startsAt)}
                              durationLabel={`${dur} mnt`}
                              title={task?.title ?? s.taskId}
                              subtitle={`${clockLabel(s.startsAt)}–${clockLabel(s.endsAt)} WIB${s.remainingAfter !== null ? ` · sisa ${s.remainingAfter} mnt` : ''}`}
                              statusText={
                                isInvalid
                                  ? 'Perlu diperbarui'
                                  : statusLabel(s.status)
                              }
                              statusTone={
                                isInvalid
                                  ? 'warning'
                                  : s.status === 'completed'
                                    ? 'success'
                                    : s.status === 'missed'
                                      ? 'danger'
                                      : s.status === 'cancelled'
                                        ? 'neutral'
                                        : 'info'
                              }
                              onPress={() => router.push(`/session/${s.id}`)}
                            />
                            {/* Inline Documentation Strip per Schedule Session */}
                            <View
                              style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: 8,
                                paddingHorizontal: 10,
                                paddingBottom: 10,
                              }}
                            >
                              <ScrollView
                                horizontal
                                showsHorizontalScrollIndicator={false}
                                contentContainerStyle={{
                                  flexDirection: 'row',
                                  alignItems: 'center',
                                  gap: 6,
                                }}
                              >
                                {rowPhotos.map((p) => (
                                  <Pressable
                                    key={p.id}
                                    onPress={() => setSelectedPhoto(p)}
                                    accessibilityRole="button"
                                    accessibilityLabel={`Lihat foto dokumentasi ${task?.title ?? s.taskId}`}
                                    style={({ pressed }) => [
                                      {
                                        width: 34,
                                        height: 34,
                                        borderRadius: 8,
                                        overflow: 'hidden',
                                        backgroundColor: colors.surfaceMuted,
                                        transform: [{ scale: pressed ? 0.94 : 1 }],
                                      },
                                      Platform.OS === 'web'
                                        ? ({ cursor: 'pointer' } as ViewStyle)
                                        : null,
                                    ]}
                                  >
                                    <Image
                                      source={{ uri: p.imageUrl }}
                                      resizeMode="cover"
                                      style={{ width: '100%', height: '100%' }}
                                    />
                                  </Pressable>
                                ))}
                                {rowPhotos.length === 0 ? (
                                  <Text
                                    style={[
                                      uiTextStyles.bodySmall,
                                      { color: colors.inkMuted, fontSize: 11 },
                                    ]}
                                  >
                                    Belum ada foto dokumentasi
                                  </Text>
                                ) : null}
                              </ScrollView>

                              <Pressable
                                onPress={() => handleAddPhotoForSession(s.id)}
                                disabled={
                                  Boolean(uploadingPhotoTarget) ||
                                  planner.isOfflineSnapshot
                                }
                                accessibilityRole="button"
                                accessibilityLabel={`Tambah foto dokumentasi untuk ${task?.title ?? s.taskId}`}
                                style={({ pressed }) => [
                                  {
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    gap: 5,
                                    paddingHorizontal: 10,
                                    paddingVertical: 6,
                                    borderRadius: 999,
                                    backgroundColor: colors.primarySoft,
                                    opacity:
                                      Boolean(uploadingPhotoTarget) ||
                                      planner.isOfflineSnapshot
                                        ? 0.5
                                        : 1,
                                    transform: [{ scale: pressed ? 0.95 : 1 }],
                                  },
                                  Platform.OS === 'web'
                                    ? ({ cursor: 'pointer' } as ViewStyle)
                                    : null,
                                ]}
                              >
                                <DesignIcon
                                  name="camera"
                                  size={13}
                                  color={colors.primary}
                                />
                                <Text
                                  style={{
                                    fontSize: 11,
                                    fontWeight: '700',
                                    color: colors.primary,
                                  }}
                                >
                                  {isUploadingThis
                                    ? 'Mengunggah…'
                                    : '+ Tambah foto'}
                                </Text>
                              </Pressable>
                            </View>
                            {idx < sessions.length - 1 ? <Divider /> : null}
                          </View>
                        );
                      })}
                    </PaperCard>
                  )}
                </>
              ) : null}
            </>
          }
          secondary={
            isDesktop || mobileSchedTab === 'tools' ? (
            <>
              <WeeklySummaryCard />

              <PaperCard>
                <SectionHeader
                  title="Jeda istirahat sehat"
                  subtitle="Pecah sesi panjang dengan jeda rehat otomatis saat menghitung pratinjau."
                />
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  <SelectChip
                    label="Tanpa jeda otomatis"
                    selected={planner.pacingConfig === null}
                    disabled={planner.isPending}
                    onPress={() => void planner.setPacingConfig(null)}
                  />
                  <SelectChip
                    label={PACING_BALANCED_60_10.label}
                    selected={planner.pacingConfig?.id === '60_10'}
                    disabled={planner.isPending}
                    onPress={() =>
                      void planner.setPacingConfig(PACING_BALANCED_60_10)
                    }
                  />
                  <SelectChip
                    label={PACING_DEEP_90_15.label}
                    selected={planner.pacingConfig?.id === '90_15'}
                    disabled={planner.isPending}
                    onPress={() => void planner.setPacingConfig(PACING_DEEP_90_15)}
                  />
                </View>
              </PaperCard>

              {!planner.isDemoMode && auth.isCloud ? (
                <PaperCard style={{ marginBottom: AppLayout.space12 }}>
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      marginBottom: 6,
                    }}
                  >
                    <Text style={[uiTextStyles.titleMedium, { color: colors.ink }]}>
                      Google Calendar
                    </Text>
                    <StatusBadge
                      label={auth.googleCalendarToken ? 'Terhubung' : 'Belum terhubung'}
                      tone={auth.googleCalendarToken ? 'success' : 'neutral'}
                      icon={auth.googleCalendarToken ? 'checkCircle' : 'calendar'}
                    />
                  </View>
                  <Text
                    style={[
                      uiTextStyles.bodySmall,
                      { color: colors.inkSecondary, marginBottom: 12 },
                    ]}
                  >
                    {auth.googleCalendarToken
                      ? importedGcalActivities.length > 0
                        ? `${importedGcalActivities.length} acara dari Google Calendar (${auth.email ?? 'akun Google'}) sedang ditampilkan di kalender WaktuTugas.`
                        : `Tarik acara dari Google Calendar (${auth.email ?? 'akun Google'}) 30 hari ke depan agar tampil di kalender & jadwal WaktuTugas.`
                      : 'Hubungkan akun Google Anda untuk menampilkan jadwal dari Google Calendar langsung di WaktuTugas.'}
                  </Text>
                  {auth.googleCalendarToken ? (
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                      <View style={{ flex: 1, minWidth: 130 }}>
                        <AppButton
                          label={
                            syncingGoogleCalendar
                              ? 'Menyinkronkan…'
                              : 'Sinkron ulang'
                          }
                          icon="refresh"
                          compact
                          loading={syncingGoogleCalendar}
                          disabled={
                            locked ||
                            syncingGoogleCalendar ||
                            cancelingGoogleCalendar
                          }
                          onPress={() => void handleSyncGoogleCalendar()}
                        />
                      </View>
                      <View style={{ flex: 1, minWidth: 130 }}>
                        <AppButton
                          label={
                            cancelingGoogleCalendar
                              ? 'Membatalkan…'
                              : 'Batalkan sinkronisasi'
                          }
                          icon="x"
                          secondary
                          compact
                          loading={cancelingGoogleCalendar}
                          disabled={
                            locked ||
                            syncingGoogleCalendar ||
                            cancelingGoogleCalendar
                          }
                          onPress={() => void handleCancelGoogleCalendarSync()}
                        />
                      </View>
                    </View>
                  ) : (
                    <AppButton
                      label="Hubungkan Google Calendar"
                      icon="calendar"
                      secondary
                      compact
                      loading={syncingGoogleCalendar}
                      disabled={locked || syncingGoogleCalendar}
                      onPress={() => void handleSyncGoogleCalendar()}
                    />
                  )}
                </PaperCard>
              ) : null}

              <View
                style={{
                  flexDirection: 'row',
                  flexWrap: 'wrap',
                  gap: 8,
                  marginBottom: AppLayout.space12,
                }}
              >
                <View style={{ flex: 1, minWidth: 110 }}>
                  <AppButton
                    label="Galeri foto"
                    icon="image"
                    secondary
                    compact
                    onPress={() => router.push('/gallery' as Href)}
                  />
                </View>
                <View style={{ flex: 1, minWidth: 110 }}>
                  <AppButton
                    label="Ekspor .ics"
                    icon="download"
                    secondary
                    compact
                    onPress={() => void handleExportIcs()}
                  />
                </View>
                <View style={{ flex: 1, minWidth: 110 }}>
                  <AppButton
                    label="Wawasan"
                    icon="barChart"
                    secondary
                    compact
                    onPress={() => router.push('/insights')}
                  />
                </View>
              </View>

              {planner.isDemoMode ? (
                <PaperCard color={colors.surfaceMuted}>
                  <Text
                    style={[
                      uiTextStyles.bodySmall,
                      { color: colors.inkSecondary, marginBottom: 10 },
                    ]}
                  >
                    Jam demo saat ini: {dateTimeLabel(planner.now)}
                  </Text>
                  <AppButton
                    label="Majukan jam demo"
                    icon="skipForward"
                    secondary
                    compact
                    disabled={planner.isPending}
                    onPress={planner.advanceDemoClock}
                  />
                </PaperCard>
              ) : null}
            </>
            ) : null
          }
        />
      </PageContent>

      {/* Modal Lightbox Foto Dokumentasi */}
      <PhotoLightboxModal
        photo={selectedPhoto}
        onClose={() => setSelectedPhoto(null)}
        onSaveCaption={handleSavePhotoCaption}
        onDelete={handleDeletePhoto}
        onOpenSession={(sessionId) => {
          if (!sessionId.startsWith('cal-')) {
            router.push(`/session/${sessionId}`);
          }
        }}
      />

      {/* Modal Salin .ics fallback */}
      <Modal
        visible={icsFallback !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setIcsFallback(null)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: 'rgba(16,24,38,0.54)',
            justifyContent: 'center',
            padding: AppLayout.page,
          }}
        >
          <View
            style={{
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderWidth: 1,
              borderRadius: AppLayout.navigationRadius,
              padding: AppLayout.section,
              maxHeight: '80%',
            }}
          >
            <Text style={[uiTextStyles.titleLarge, { color: colors.ink }]}>
              Ekspor .ics ({icsFallback?.count ?? 0} sesi)
            </Text>
            <Text
              style={[
                uiTextStyles.bodySmall,
                { color: colors.inkSecondary, marginTop: 6, marginBottom: 12 },
              ]}
            >
              Unduh langsung file iCalendar (.ics) atau salin isinya untuk
              diimpor ke Google Calendar maupun kalender perangkat.
            </Text>
            <ScrollView
              style={{
                maxHeight: 220,
                backgroundColor: colors.surfaceMuted,
                borderRadius: 10,
                padding: 10,
              }}
            >
              <Text selectable style={[uiTextStyles.mono, { fontSize: 11, color: colors.ink }]}>
                {icsFallback?.content ?? ''}
              </Text>
            </ScrollView>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
              <View style={{ flex: 1, minWidth: 96 }}>
                <AppButton
                  label="Tutup"
                  secondary
                  compact
                  onPress={() => setIcsFallback(null)}
                />
              </View>
              <View style={{ flex: 1, minWidth: 112 }}>
                <AppButton
                  label="Salin isi .ics"
                  icon="copy"
                  secondary={Platform.OS === 'web'}
                  compact
                  onPress={async () => {
                    if (icsFallback) {
                      await Clipboard.setStringAsync(icsFallback.content);
                    }
                    setIcsFallback(null);
                    showToast({
                      message: 'Isi file .ics berhasil disalin.',
                      tone: 'success',
                    });
                  }}
                />
              </View>
              {Platform.OS === 'web' ? (
                <View style={{ flex: 1, minWidth: 120 }}>
                  <AppButton
                    label="Unduh .ics"
                    icon="download"
                    compact
                    onPress={() => {
                      if (icsFallback) {
                        downloadIcsOnWeb(icsFallback.content);
                      }
                      setIcsFallback(null);
                    }}
                  />
                </View>
              ) : null}
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}
