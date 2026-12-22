import React, { useEffect, useRef, useState } from 'react';
import { AppState, Pressable, Text, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import {
  AMBIENT_PRESETS,
  AMBIENT_VOLUME_LEVELS,
  AmbientPresetId,
  AmbientSoundEngine,
  isWebAudioSupported,
} from '../../src/audio/ambientSoundEngine';
import { DesignIcon } from '../../src/components/DesignIcon';
import { SessionPhotoSection } from '../../src/components/SessionPhotoSection';
import { useToast } from '../../src/components/ToastProvider';
import {
  AppButton,
  AppTextButton,
  AppTextField,
  ErrorNotice,
  FocusPanel,
  FormActions,
  Notice,
  PageContent,
  PaperCard,
  SectionHeader,
  SelectChip,
  StatusBadge,
  uiTextStyles,
} from '../../src/components/ui';
import {
  TIMER_RHYTHMS,
  TimerRhythmId,
  computeRhythmPhase,
  formatFocusDuration,
  formatTimerClock,
} from '../../src/data/sessionTimerService';
import { SessionStatus, statusLabel } from '../../src/planner/models';
import {
  clockLabel,
  dateLabel,
  dateTimeLabel,
  minutesBetween,
} from '../../src/planner/time';
import { usePlanner } from '../../src/state/PlannerContext';
import { computeProportionalRemainingMinutes } from '../../src/state/plannerHelpers';
import { useAppTheme } from '../../src/theme/ThemeContext';
import { AppLayout } from '../../src/theme/tokens';
import { safeGoBack } from '../../src/utils/navigation';

export default function SessionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const planner = usePlanner();
  const router = useRouter();
  const { showToast } = useToast();
  const { colors } = useAppTheme();

  const session = id ? planner.sessionById(id) : undefined;
  const task = session ? planner.taskById(session.taskId) : undefined;
  const existingDraft = id ? planner.offlineDraftForSession(id) : undefined;

  const [recording, setRecording] = useState(false);
  const [remainingText, setRemainingText] = useState(
    existingDraft?.remainingAfter != null
      ? String(existingDraft.remainingAfter)
      : task
        ? String(task.remainingMinutes)
        : '0',
  );
  const [handoffNote, setHandoffNote] = useState(
    existingDraft?.handoffNote ?? '',
  );
  const [rhythm, setRhythm] = useState<TimerRhythmId>('pomodoro25_5');
  const [ambientPreset, setAmbientPreset] = useState<AmbientPresetId>('off');
  const [ambientVolumeId, setAmbientVolumeId] = useState<'low' | 'mid' | 'high'>('mid');
  const [chimeEnabled, setChimeEnabled] = useState(true);
  const ambientEngineRef = useRef<AmbientSoundEngine | null>(null);
  const prevBreakRef = useRef<boolean | null>(null);
  const audioSupported = isWebAudioSupported();
  const [recordedSeconds, setRecordedSeconds] = useState<number | null>(
    existingDraft?.measuredFocusMinutes != null
      ? existingDraft.measuredFocusMinutes * 60
      : null,
  );
  const [committedSubtaskIds, setCommittedSubtaskIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [completedSubtaskIds, setCompletedSubtaskIds] = useState<Set<string>>(
    () => new Set(existingDraft?.completedSubtaskIds ?? []),
  );
  const [timerBusy, setTimerBusy] = useState(false);
  const [tick, setTick] = useState(0);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [revision, setRevision] = useState(planner.snapshot.revision);

  const isTimerActive = id ? planner.isTimerActiveForSession(id) : false;
  const isTimerRunning =
    isTimerActive && (planner.activeSessionTimer?.isRunning ?? false);

  // Live 1-second ticker & AppState foreground refresh
  useEffect(() => {
    if (!isTimerRunning) return;
    const interval = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(interval);
  }, [isTimerRunning]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') setTick((t) => t + 1);
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    return () => {
      ambientEngineRef.current?.dispose();
      ambientEngineRef.current = null;
    };
  }, []);

  const ensureAmbientEngine = () => {
    if (!ambientEngineRef.current) {
      ambientEngineRef.current = new AmbientSoundEngine();
    }
    return ambientEngineRef.current;
  };

  const handleSelectAmbient = async (preset: AmbientPresetId) => {
    if (!audioSupported && preset !== 'off') {
      showToast({
        message: 'Suara ambient tersedia di browser web (Web Audio API).',
        tone: 'info',
      });
      return;
    }
    const engine = ensureAmbientEngine();
    const vol =
      AMBIENT_VOLUME_LEVELS.find((v) => v.id === ambientVolumeId)?.gain ?? 0.28;
    const ok = await engine.play(preset, vol);
    if (ok) {
      setAmbientPreset(preset);
    } else {
      showToast({
        message: 'Browser memblokir audio otomatis. Coba ketuk lagi untuk memulai.',
        tone: 'warning',
      });
    }
  };

  const handleSelectVolume = (volId: 'low' | 'mid' | 'high') => {
    setAmbientVolumeId(volId);
    const vol = AMBIENT_VOLUME_LEVELS.find((v) => v.id === volId)?.gain ?? 0.28;
    ambientEngineRef.current?.setVolume(vol);
  };

  if (!session || !id) {
    return (
      <PageContent>
        <Text style={[uiTextStyles.bodyLarge, { color: colors.ink }]}>
          Sesi tidak ditemukan.
        </Text>
      </PageContent>
    );
  }

  const canComplete = session.status === 'planned';
  const canMarkMissed =
    session.status === 'planned' &&
    session.startsAt.getTime() <= planner.now.getTime();
  const canClose = canComplete;
  const offline = planner.isOfflineSnapshot;
  const locked = planner.isPending || offline;
  const dur = minutesBetween(session.startsAt, session.endsAt);

  // Read elapsed seconds (tick ensures re-evaluation every second)
  const elapsedSeconds = tick >= 0 ? planner.sessionTimerElapsedSeconds(id) : 0;
  const rhythmPhase = computeRhythmPhase(elapsedSeconds, rhythm);

  useEffect(() => {
    if (!isTimerRunning || rhythm === 'free') {
      prevBreakRef.current = rhythmPhase.isBreak;
      return;
    }
    if (
      prevBreakRef.current !== null &&
      prevBreakRef.current !== rhythmPhase.isBreak
    ) {
      if (chimeEnabled && audioSupported) {
        void ensureAmbientEngine().playPhaseChime(
          rhythmPhase.isBreak ? 'break' : 'focus',
        );
      }
      showToast({
        message: rhythmPhase.isBreak
          ? 'Waktunya istirahat sejenak! Regangkan badan sebentar.'
          : 'Istirahat selesai — kembali fokus ke tugasmu!',
        tone: rhythmPhase.isBreak ? 'success' : 'info',
      });
    }
    prevBreakRef.current = rhythmPhase.isBreak;
  }, [
    isTimerRunning,
    rhythm,
    rhythmPhase.isBreak,
    chimeEnabled,
    audioSupported,
    showToast,
  ]);
  const lastHandoff = task ? planner.latestHandoffNoteForTask(task.id) : null;
  const hasContext = Boolean(
    task && (task.notes || task.referenceUrl || lastHandoff),
  );
  const openSubtasks = task?.subtasks.filter((s) => !s.isCompleted) ?? [];

  const toggleCommittedSubtask = (subId: string) => {
    setCommittedSubtaskIds((prev) => {
      const next = new Set(prev);
      if (next.has(subId)) next.delete(subId);
      else next.add(subId);
      return next;
    });
  };

  const toggleSubtaskSelection = (subId: string) => {
    setCompletedSubtaskIds((prev) => {
      const next = new Set(prev);
      if (next.has(subId)) next.delete(subId);
      else next.add(subId);
      return next;
    });
  };

  const openCommittedSubtasks = openSubtasks.filter((s) =>
    committedSubtaskIds.has(s.id),
  );
  const reviewSubtasks =
    openCommittedSubtasks.length > 0 ? openCommittedSubtasks : openSubtasks;
  const newlyDoneReviewCount = reviewSubtasks.filter((s) =>
    completedSubtaskIds.has(s.id),
  ).length;
  const proportionalRemainingSuggestion = task
    ? computeProportionalRemainingMinutes({
        remainingMinutes: task.remainingMinutes,
        incompleteCount: openSubtasks.length,
        newlyDoneCount: newlyDoneReviewCount,
      })
    : null;

  const handleRecord = async (status: SessionStatus) => {
    setFieldError(null);
    let parsedRem: number | null = null;
    if (status === 'completed') {
      const n = Number(remainingText.trim());
      if (remainingText.trim().length === 0 || !Number.isInteger(n) || n < 0) {
        setFieldError('Masukkan bilangan bulat nonnegatif.');
        return;
      }
      parsedRem = n;
    }

    const measuredMinutes =
      recordedSeconds !== null ? Math.round(recordedSeconds / 60) : null;
    const trimmedHandoff =
      handoffNote.trim().length === 0 ? null : handoffNote.trim();

    if (offline) {
      const ok = await planner.saveOfflineProgressDraft({
        sessionId: session.id,
        status,
        remainingAfter: status === 'completed' ? parsedRem : null,
        handoffNote: status === 'completed' ? trimmedHandoff : null,
        measuredFocusMinutes: status === 'completed' ? measuredMinutes : null,
        completedSubtaskIds:
          status === 'completed' ? [...completedSubtaskIds] : [],
        savedAtUtc: planner.now,
      });
      if (ok) {
        setRecording(false);
        showToast({
          message: 'Draf progres luring tersimpan. Kirim saat perangkat kembali daring.',
          tone: 'success',
        });
      }
      return;
    }

    let currentRev = planner.getLatestRevision();
    if (status === 'completed' && completedSubtaskIds.size > 0 && task) {
      for (const sub of task.subtasks) {
        if (completedSubtaskIds.has(sub.id) && !sub.isCompleted) {
          const subOk = await planner.saveSubtask({
            taskId: task.id,
            subtaskId: sub.id,
            title: sub.title,
            isCompleted: true,
            expectedRevision: currentRev,
          });
          if (!subOk) return;
          currentRev = planner.getLatestRevision();
          setRevision(currentRev);
        }
      }
    }

    let ok = await planner.recordProgress({
      sessionId: session.id,
      status,
      remainingAfter: parsedRem,
      expectedRevision: currentRev,
      handoffNote: status === 'completed' ? trimmedHandoff : null,
      measuredFocusMinutes: status === 'completed' ? measuredMinutes : null,
    });
    if (!ok) {
      const refreshedRev = planner.getLatestRevision();
      const refreshedSession = planner.sessionById(session.id);
      if (
        refreshedRev !== currentRev &&
        refreshedSession?.status === 'planned'
      ) {
        setRevision(refreshedRev);
        ok = await planner.recordProgress({
          sessionId: session.id,
          status,
          remainingAfter: parsedRem,
          expectedRevision: refreshedRev,
          handoffNote: status === 'completed' ? trimmedHandoff : null,
          measuredFocusMinutes: status === 'completed' ? measuredMinutes : null,
        });
      }
    }
    if (ok) {
      setRevision(planner.getLatestRevision());
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace('/(tabs)/home');
      }
    }
  };

  return (
    <>
      <Stack.Screen
        options={{ title: recording ? 'Catat progres' : 'Detail sesi' }}
      />
      <PageContent
        actions={
          recording && canClose ? (
            <FormActions
              label={
                planner.isPending
                  ? 'Menyimpan…'
                  : offline
                    ? 'Simpan draf luring'
                    : 'Simpan progres'
              }
              saveDisabled={planner.isPending}
              cancelDisabled={planner.isPending}
              loading={planner.isPending}
              onSave={() => void handleRecord('completed')}
              onCancel={() => setRecording(false)}
            />
          ) : session.status === 'planned' ? (
            <View style={{ gap: 10 }}>
              <AppButton
                label={offline ? 'Catat draf luring' : 'Selesai dikerjakan'}
                icon="check"
                disabled={!canClose || planner.isPending}
                onPress={() => setRecording(true)}
              />
              <AppButton
                label="Tandai terlewat"
                icon="skipForward"
                secondary
                disabled={!canMarkMissed || locked}
                onPress={() => void handleRecord('missed')}
              />
            </View>
          ) : undefined
        }
      >
        <ErrorNotice message={planner.error ?? planner.sessionTimerError} />

        {existingDraft && !recording ? (
          <Notice
            title="Draf progres luring tersimpan"
            message={`Status: ${statusLabel(existingDraft.status)}${existingDraft.remainingAfter !== null ? ` · sisa ${existingDraft.remainingAfter} mnt` : ''}.`}
            tone="warning"
            action={
              !offline ? (
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <AppButton
                    label="Kirim draf sekarang"
                    compact
                    disabled={planner.isPending}
                    onPress={async () => {
                      const ok = await planner.submitOfflineProgressDraft(
                        session.id,
                      );
                      if (ok) safeGoBack(router, '/(tabs)/schedule');
                    }}
                  />
                  <AppButton
                    label="Buang"
                    secondary
                    compact
                    onPress={() =>
                      void planner.discardOfflineProgressDraft(session.id)
                    }
                  />
                </View>
              ) : undefined
            }
          />
        ) : null}

        {recording && canClose ? (
          <PaperCard>
            <SectionHeader
              title={task?.title ?? session.taskId}
              subtitle={`${clockLabel(session.startsAt)} – ${clockLabel(session.endsAt)} WIB`}
            />
            {recordedSeconds !== null && recordedSeconds > 0 ? (
              <Notice
                title="Durasi fokus terekam"
                message={`Timer mencatat ${formatFocusDuration(recordedSeconds)} fokus aktual pada sesi ini.`}
                tone="info"
              />
            ) : null}
            <AppTextField
              label="Sisa pengerjaan aktual tugas setelah sesi (menit) *"
              value={remainingText}
              onChangeText={setRemainingText}
              keyboardType="number-pad"
              editable={!planner.isPending}
              helperText="Masukkan 0 jika tugas sudah tuntas."
              errorText={fieldError}
            />
            <AppTextField
              label="Catatan lanjut / Handoff note (opsional)"
              value={handoffNote}
              onChangeText={setHandoffNote}
              multiline
              maxLength={500}
              editable={!planner.isPending}
              placeholder="Contoh: Selesai bagian 2, berikutnya lanjut uji endpoint auth."
            />

            {reviewSubtasks.length > 0 ? (
              <View
                style={{
                  marginTop: AppLayout.space8,
                  backgroundColor: colors.surfaceMuted,
                  borderRadius: 12,
                  padding: 12,
                }}
              >
                <Text
                  style={[
                    uiTextStyles.bodySmall,
                    {
                      color: colors.ink,
                      fontWeight: '700',
                      marginBottom: 8,
                    },
                  ]}
                >
                  {openCommittedSubtasks.length > 0
                    ? 'Konfirmasi target subtugas'
                    : 'Subtugas yang diselesaikan pada sesi ini:'}
                </Text>
                {reviewSubtasks.map((sub) => {
                  const checked = completedSubtaskIds.has(sub.id);
                  return (
                    <Pressable
                      key={sub.id}
                      disabled={planner.isPending}
                      onPress={() => toggleSubtaskSelection(sub.id)}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        paddingVertical: 6,
                      }}
                    >
                      <View
                        style={{
                          width: 20,
                          height: 20,
                          borderRadius: 6,
                          borderWidth: 1.5,
                          borderColor: checked ? colors.primary : colors.outline,
                          backgroundColor: checked
                            ? colors.primary
                            : 'transparent',
                          alignItems: 'center',
                          justifyContent: 'center',
                          marginRight: 10,
                        }}
                      >
                        {checked ? (
                          <DesignIcon
                            name="check"
                            size={13}
                            color={colors.onPrimary}
                          />
                        ) : null}
                      </View>
                      <Text
                        style={[
                          uiTextStyles.bodyMedium,
                          { color: colors.ink, flex: 1 },
                        ]}
                      >
                        {sub.title}
                      </Text>
                    </Pressable>
                  );
                })}
                {proportionalRemainingSuggestion !== null ? (
                  <View style={{ alignItems: 'flex-end', marginTop: 6 }}>
                    <AppTextButton
                      label={`Pakai saran sisa (${proportionalRemainingSuggestion} mnt)`}
                      disabled={planner.isPending}
                      onPress={() =>
                        setRemainingText(String(proportionalRemainingSuggestion))
                      }
                    />
                  </View>
                ) : null}
              </View>
            ) : null}
          </PaperCard>
        ) : (
          <>
            <FocusPanel
              eyebrow="SESI BELAJAR"
              icon="clock"
              title={task?.title ?? session.taskId}
              description={`${dateLabel(session.startsAt)}\n${clockLabel(session.startsAt)} – ${clockLabel(session.endsAt)} WIB (${dur} menit)`}
              footer={
                <StatusBadge
                  label={statusLabel(session.status)}
                  tone={
                    session.status === 'completed'
                      ? 'success'
                      : session.status === 'missed'
                        ? 'danger'
                        : session.status === 'cancelled'
                          ? 'neutral'
                          : 'info'
                  }
                />
              }
            />

            {/* Studio Fokus: Pomodoro + Suara Ambient (F3 & F8) */}
            {session.status === 'planned' ? (
              <PaperCard>
                <SectionHeader
                  title="Studio fokus & Pomodoro"
                  subtitle="Atur irama fokus, suara ambient penenang, dan bel transisi istirahat."
                />
                <View
                  style={{
                    flexDirection: 'row',
                    flexWrap: 'wrap',
                    gap: 8,
                    marginBottom: AppLayout.space12,
                  }}
                >
                  {(
                    ['pomodoro25_5', 'deep50_10', 'free'] as TimerRhythmId[]
                  ).map((rid) => (
                    <SelectChip
                      key={rid}
                      label={TIMER_RHYTHMS[rid].label}
                      selected={rhythm === rid}
                      onPress={() => setRhythm(rid)}
                    />
                  ))}
                </View>

                <View
                  style={{
                    backgroundColor: rhythmPhase.isBreak
                      ? colors.successBg
                      : colors.surfaceMuted,
                    borderRadius: 20,
                    borderWidth: 1.5,
                    borderColor: isTimerRunning
                      ? rhythmPhase.isBreak
                        ? colors.successInk
                        : colors.primary
                      : colors.border,
                    paddingVertical: 20,
                    paddingHorizontal: 16,
                    alignItems: 'center',
                    marginBottom: AppLayout.space12,
                  }}
                >
                  <View style={{ marginBottom: 8 }}>
                    <StatusBadge
                      label={
                        isTimerRunning
                          ? rhythmPhase.isBreak
                            ? 'Sedang istirahat'
                            : 'Sedang fokus'
                          : isTimerActive
                            ? 'Dijeda'
                            : 'Siap mulai'
                      }
                      tone={
                        rhythmPhase.isBreak
                          ? 'success'
                          : isTimerRunning
                            ? 'info'
                            : 'neutral'
                      }
                    />
                  </View>
                  <Text
                    style={[
                      uiTextStyles.mono,
                      {
                        fontSize: 44,
                        lineHeight: 52,
                        color: colors.ink,
                        fontWeight: '800',
                        fontVariant: ['tabular-nums'],
                      },
                    ]}
                  >
                    {formatTimerClock(elapsedSeconds)}
                  </Text>
                  <Text
                    style={[
                      uiTextStyles.bodySmall,
                      {
                        color: rhythmPhase.isBreak
                          ? colors.successInk
                          : colors.inkSecondary,
                        marginTop: 4,
                        fontWeight: '600',
                      },
                    ]}
                  >
                    {rhythmPhase.phaseLabel}
                    {rhythm !== 'free'
                      ? ` · sisa fase ${formatTimerClock(rhythmPhase.remainingSeconds)}`
                      : ''}
                  </Text>
                  {rhythm !== 'free' ? (
                    <View
                      style={{
                        width: '100%',
                        height: 8,
                        borderRadius: 999,
                        backgroundColor: colors.canvas,
                        borderWidth: 1,
                        borderColor: colors.border,
                        overflow: 'hidden',
                        marginTop: 12,
                      }}
                    >
                      <View
                        style={{
                          height: '100%',
                          width: `${Math.round(
                            Math.min(1, Math.max(0, rhythmPhase.phaseProgress)) *
                              100,
                          )}%`,
                          backgroundColor: rhythmPhase.isBreak
                            ? colors.successInk
                            : colors.primary,
                          borderRadius: 999,
                        }}
                      />
                    </View>
                  ) : null}
                </View>

                {/* Suara Ambient */}
                <View
                  style={{
                    backgroundColor: colors.surfaceMuted,
                    borderRadius: AppLayout.miniCardRadius,
                    padding: 12,
                    marginBottom: AppLayout.space12,
                    gap: 10,
                  }}
                >
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: 8,
                    }}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <DesignIcon
                        name="bell"
                        size={16}
                        color={ambientPreset !== 'off' ? colors.primary : colors.inkSecondary}
                      />
                      <Text
                        style={[
                          uiTextStyles.bodySmall,
                          { color: colors.ink, fontWeight: '700' },
                        ]}
                      >
                        Suara ambient belajar
                      </Text>
                    </View>
                    <Pressable
                      onPress={() => setChimeEnabled((v) => !v)}
                      accessibilityRole="switch"
                      accessibilityState={{ checked: chimeEnabled }}
                    >
                      <StatusBadge
                        label={chimeEnabled ? 'Bel fase: Aktif' : 'Bel fase: Mati'}
                        tone={chimeEnabled ? 'success' : 'neutral'}
                      />
                    </Pressable>
                  </View>

                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {AMBIENT_PRESETS.map((preset) => (
                      <SelectChip
                        key={preset.id}
                        label={preset.label}
                        selected={ambientPreset === preset.id}
                        onPress={() => void handleSelectAmbient(preset.id)}
                      />
                    ))}
                  </View>

                  {ambientPreset !== 'off' ? (
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: 8,
                      }}
                    >
                      <Text
                        style={[
                          uiTextStyles.bodySmall,
                          { color: colors.inkSecondary },
                        ]}
                      >
                        {
                          AMBIENT_PRESETS.find((p) => p.id === ambientPreset)
                            ?.shortDesc
                        }
                      </Text>
                      <View style={{ flexDirection: 'row', gap: 6 }}>
                        {AMBIENT_VOLUME_LEVELS.map((lvl) => (
                          <SelectChip
                            key={lvl.id}
                            label={lvl.label}
                            selected={ambientVolumeId === lvl.id}
                            onPress={() => handleSelectVolume(lvl.id)}
                          />
                        ))}
                      </View>
                    </View>
                  ) : null}
                </View>

                {!canClose ? (
                  <Text
                    style={[
                      uiTextStyles.bodySmall,
                      {
                        color: colors.inkMuted,
                        marginBottom: AppLayout.space12,
                      },
                    ]}
                  >
                    Timer dapat dimulai saat sesi sudah masuk waktunya.
                  </Text>
                ) : null}

                {planner.hasOtherActiveTimer(session.id) ? (
                  <Notice
                    title="Timer aktif di sesi lain"
                    message="Hentikan atau selesaikan timer pada sesi lain sebelum memulai timer di sini."
                    tone="warning"
                  />
                ) : (
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    {!isTimerActive ? (
                      <View style={{ flex: 1 }}>
                        <AppButton
                          label="Mulai fokus"
                          icon="play"
                          compact
                          disabled={timerBusy || !canClose}
                          onPress={async () => {
                            setTimerBusy(true);
                            await planner.startSessionTimer(session.id);
                            setTimerBusy(false);
                          }}
                        />
                      </View>
                    ) : isTimerRunning ? (
                      <>
                        <View style={{ flex: 1 }}>
                          <AppButton
                            label="Jeda"
                            icon="pause"
                            secondary
                            compact
                            disabled={timerBusy}
                            onPress={async () => {
                              setTimerBusy(true);
                              await planner.pauseSessionTimer(session.id);
                              setTimerBusy(false);
                            }}
                          />
                        </View>
                        <View style={{ flex: 1 }}>
                          <AppButton
                            label="Selesai fokus"
                            icon="square"
                            compact
                            disabled={timerBusy || !canClose}
                            onPress={async () => {
                              setTimerBusy(true);
                              ambientEngineRef.current?.stop();
                              setAmbientPreset('off');
                              const secs = await planner.finishSessionTimer(
                                session.id,
                              );
                              setRecordedSeconds(secs);
                              setTimerBusy(false);
                              if (canClose) setRecording(true);
                            }}
                          />
                        </View>
                      </>
                    ) : (
                      <>
                        <View style={{ flex: 1 }}>
                          <AppButton
                            label="Lanjut"
                            icon="play"
                            compact
                            disabled={timerBusy}
                            onPress={async () => {
                              setTimerBusy(true);
                              await planner.resumeSessionTimer(session.id);
                              setTimerBusy(false);
                            }}
                          />
                        </View>
                        <View style={{ flex: 1 }}>
                          <AppButton
                            label="Selesai fokus"
                            icon="check"
                            secondary
                            compact
                            disabled={timerBusy || !canClose}
                            onPress={async () => {
                              setTimerBusy(true);
                              ambientEngineRef.current?.stop();
                              setAmbientPreset('off');
                              const secs = await planner.finishSessionTimer(
                                session.id,
                              );
                              setRecordedSeconds(secs);
                              setTimerBusy(false);
                              if (canClose) setRecording(true);
                            }}
                          />
                        </View>
                      </>
                    )}
                  </View>
                )}

                {openSubtasks.length > 0 ? (
                  <View
                    style={{
                      marginTop: AppLayout.space16,
                      paddingTop: AppLayout.space12,
                      borderTopWidth: 1,
                      borderTopColor: colors.border,
                    }}
                  >
                    <Text
                      style={[
                        uiTextStyles.bodySmall,
                        {
                          color: colors.ink,
                          fontWeight: '700',
                          marginBottom: 4,
                        },
                      ]}
                    >
                      Kontrak fokus subtugas (opsional)
                    </Text>
                    <Text
                      style={[
                        uiTextStyles.bodySmall,
                        { color: colors.inkSecondary, marginBottom: 8 },
                      ]}
                    >
                      Pilih subtugas yang ingin Anda targetkan rampung pada sesi
                      ini agar bisa dikonfirmasi saat mencatat progres.
                    </Text>
                    {openSubtasks.map((sub) => {
                      const committed = committedSubtaskIds.has(sub.id);
                      return (
                        <Pressable
                          key={sub.id}
                          onPress={() => toggleCommittedSubtask(sub.id)}
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            paddingVertical: 6,
                          }}
                        >
                          <View
                            style={{
                              width: 20,
                              height: 20,
                              borderRadius: 6,
                              borderWidth: 1.5,
                              borderColor: committed
                                ? colors.primary
                                : colors.outline,
                              backgroundColor: committed
                                ? colors.primary
                                : 'transparent',
                              alignItems: 'center',
                              justifyContent: 'center',
                              marginRight: 10,
                            }}
                          >
                            {committed ? (
                              <DesignIcon
                                name="check"
                                size={13}
                                color={colors.onPrimary}
                              />
                            ) : null}
                          </View>
                          <Text
                            style={[
                              uiTextStyles.bodyMedium,
                              { color: colors.ink, flex: 1 },
                            ]}
                          >
                            {sub.title}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                ) : null}
              </PaperCard>
            ) : null}

            {/* Kartu Pulihkan Rencana untuk Sesi Terlewat */}
            {session.status === 'missed' &&
            task &&
            task.remainingMinutes > 0 ? (
              <PaperCard color={colors.infoBg}>
                <SectionHeader
                  title="Pulihkan rencana"
                  subtitle={`Sesi ${dur} menit ini terlewat. Pilih cara memulihkan sisa ${task.remainingMinutes} menit sebelum tenggat.`}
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
                            taskId: task.id,
                            shortfall: String(dur),
                          },
                        })
                      }
                    />
                  </View>
                </View>
              </PaperCard>
            ) : null}

            {/* Kartu Konteks & Titik Lanjut (F1) */}
            {hasContext && task ? (
              <PaperCard color={colors.infoBg}>
                <SectionHeader title="Konteks & titik lanjut" />
                {lastHandoff ? (
                  <View style={{ marginBottom: 8 }}>
                    <Text
                      style={[
                        uiTextStyles.bodySmall,
                        { color: colors.infoInk, fontWeight: '700' },
                      ]}
                    >
                      Catatan sesi terakhir:
                    </Text>
                    <Text
                      style={[
                        uiTextStyles.bodyMedium,
                        { color: colors.ink, marginTop: 2 },
                      ]}
                    >
                      {lastHandoff}
                    </Text>
                  </View>
                ) : null}
                {task.notes ? (
                  <View style={{ marginBottom: 8 }}>
                    <Text
                      style={[
                        uiTextStyles.bodySmall,
                        { color: colors.infoInk, fontWeight: '700' },
                      ]}
                    >
                      Catatan tugas:
                    </Text>
                    <Text
                      style={[
                        uiTextStyles.bodyMedium,
                        { color: colors.ink, marginTop: 2 },
                      ]}
                    >
                      {task.notes}
                    </Text>
                  </View>
                ) : null}
                {task.referenceUrl ? (
                  <AppTextButton
                    label={`Salin tautan: ${task.referenceUrl}`}
                    icon="copy"
                    onPress={async () => {
                      await Clipboard.setStringAsync(task.referenceUrl!);
                      showToast({
                        message: 'Tautan referensi berhasil disalin.',
                        tone: 'success',
                      });
                    }}
                  />
                ) : null}
              </PaperCard>
            ) : null}

            {session.status === 'planned' && !canClose ? (
              <Notice
                title="Sesi belum dimulai"
                message="Progres baru dapat dicatat setelah jam mulai sesi tercapai (WIB)."
                tone="info"
              />
            ) : null}

            {task ? (
              <PaperCard>
                <SectionHeader title="Informasi tugas" />
                <Text style={[uiTextStyles.bodyMedium, { color: colors.ink }]}>
                  {task.course ? `${task.course} · ` : ''}Sisa saat ini:{' '}
                  {task.remainingMinutes} menit
                </Text>
                <Text
                  style={[
                    uiTextStyles.bodySmall,
                    { color: colors.inkSecondary, marginTop: AppLayout.space4 },
                  ]}
                >
                  Tenggat: {dateTimeLabel(task.deadlineAt)}
                </Text>
              </PaperCard>
            ) : null}

            <SessionPhotoSection
              sessionId={session.id}
              taskId={task?.id ?? session.taskId}
              taskTitle={task?.title ?? session.taskId}
              sessionStartsAt={session.startsAt}
              isDemoMode={planner.isDemoMode}
              disabled={offline}
            />

            {session.closedAt ? (
              <PaperCard>
                <SectionHeader title="Catatan penutupan" />
                <Text style={[uiTextStyles.bodyMedium, { color: colors.ink }]}>
                  Ditutup pada: {dateTimeLabel(session.closedAt)}
                </Text>
                {session.remainingAfter !== null ? (
                  <Text
                    style={[
                      uiTextStyles.bodySmall,
                      { color: colors.inkSecondary, marginTop: 4 },
                    ]}
                  >
                    Sisa tugas tercatat: {session.remainingAfter} menit
                  </Text>
                ) : null}
                {session.measuredFocusMinutes !== null ? (
                  <Text
                    style={[
                      uiTextStyles.bodySmall,
                      { color: colors.inkSecondary, marginTop: 4 },
                    ]}
                  >
                    Durasi fokus terukur: {session.measuredFocusMinutes} menit
                  </Text>
                ) : null}
                {session.handoffNote ? (
                  <Text
                    style={[
                      uiTextStyles.bodySmall,
                      { color: colors.ink, marginTop: 6 },
                    ]}
                  >
                    Catatan lanjut: {session.handoffNote}
                  </Text>
                ) : null}
              </PaperCard>
            ) : null}
          </>
        )}
      </PageContent>
    </>
  );
}
