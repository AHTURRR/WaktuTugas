import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import NetInfo from '@react-native-community/netinfo';
import { router } from 'expo-router';
import { LocalCache } from '../data/cache';
import {
  DEFAULT_LOCAL_REMINDER_PREFS,
  LocalReminderPrefs,
  LocalSessionReminderService,
} from '../data/localReminderService';
import {
  OfflineProgressDraft,
  UserPreferencesStore,
} from '../data/offlineProgressDraftStorage';
import { getPlatformLocalCache } from '../data/platformCache';
import { ExpoNotificationGateway } from '../data/platformNotifications';
import { getPlatformSecureStorage } from '../data/platformStorage';
import { PlannerApi, PlannerApiException } from '../data/plannerApi';
import {
  SecureSessionTimerStorage,
  SessionTimerService,
  SessionTimerState,
} from '../data/sessionTimerService';
import { WhatsAppApi } from '../data/whatsappApi';
import {
  DeadlineCrunchReport,
  analyzeDeadlineCrunch,
} from '../planner/crunchIndex';
import {
  EstimationCalibration,
  FocusHistoryRecord,
  calibrateEstimation,
} from '../planner/estimationCalibration';
import { DEMO_NOW, demoSnapshot } from '../planner/fixtures';
import { IcsExportResult, exportSessionsToIcs } from '../planner/icsExport';
import {
  Activity,
  FocusMode,
  PlannerSession,
  PlannerSnapshot,
  SchedulePreview,
  SessionStatus,
  Task,
  TimeWindow,
  ValidationFormatError,
  createActivity,
  createPlannerSession,
  createPlannerSnapshot,
  createSubtask,
  createTask,
  createTimeWindow,
  emptySnapshot,
  requireCondition,
} from '../planner/models';
import {
  PacingConfig,
  buildPreview,
  findInvalidPlannedSessionIds,
} from '../planner/schedule';
import {
  StudyInsightsReport,
  computeStudyInsights,
} from '../planner/studyInsights';
import { horizonEnd, minutesBetween } from '../planner/time';
import { useAuth } from './AuthContext';
import { resolveNotificationRoute } from './plannerHelpers';

export interface PlannerContextValue {
  readonly snapshot: PlannerSnapshot;
  readonly preview: SchedulePreview | null;
  readonly isPending: boolean;
  readonly error: string | null;
  readonly errorCode: string | null;
  readonly needsReschedule: boolean;
  readonly isOfflineSnapshot: boolean;
  readonly fetchedAt: Date | null;
  readonly isApiBacked: boolean;
  readonly isDemoMode: boolean;
  readonly now: Date;
  readonly hasStartedPlanned: boolean;
  readonly invalidPlannedIds: readonly string[];
  readonly shouldShowOnboardingGuide: boolean;
  readonly isOnboardingFinished: boolean;
  readonly localReminderEnabled: boolean;
  readonly localReminderPrefs: LocalReminderPrefs;
  readonly localReminderError: string | null;
  readonly activeSessionTimer: SessionTimerState | null;
  readonly sessionTimerError: string | null;
  readonly focusHistory: readonly FocusHistoryRecord[];
  readonly pacingConfig: PacingConfig | null;
  readonly offlineDrafts: readonly OfflineProgressDraft[];
  readonly pendingOfflineDrafts: readonly OfflineProgressDraft[];
  readonly deadlineCrunch: DeadlineCrunchReport;
  readonly studyInsights: StudyInsightsReport;
  readonly whatsappApi: WhatsAppApi | null;

  taskById: (id: string) => Task | undefined;
  sessionById: (id: string) => PlannerSession | undefined;
  getLatestRevision: () => number;
  getLatestError: () => string | null;
  isOfflineNow: () => boolean;
  latestHandoffNoteForTask: (taskId: string) => string | null;
  estimationCalibration: (course?: string | null) => EstimationCalibration | null;
  exportConfirmedScheduleToIcs: () => IcsExportResult;
  offlineDraftForSession: (sessionId: string) => OfflineProgressDraft | undefined;

  fetchSnapshot: (options?: {
    userId?: string | null;
    preserveRescheduleFlag?: boolean;
  }) => Promise<boolean>;
  advanceDemoClock: () => void;
  clearError: () => void;

  saveTask: (params: {
    id?: string | null;
    title: string;
    course?: string | null;
    deadline: Date;
    remaining: number;
    focusMode?: FocusMode;
    notes?: string | null;
    referenceUrl?: string | null;
    expectedRevision?: number;
  }) => Promise<boolean>;
  duplicateTask: (source: Task, deadlineShiftDays?: number) => Promise<boolean>;
  deleteTask: (
    id: string,
    options: { confirmed: boolean; expectedRevision?: number },
  ) => Promise<boolean>;

  saveSubtask: (params: {
    taskId: string;
    subtaskId?: string | null;
    title: string;
    isCompleted: boolean;
    expectedRevision?: number;
  }) => Promise<boolean>;
  deleteSubtask: (params: {
    taskId: string;
    subtaskId: string;
    expectedRevision?: number;
  }) => Promise<boolean>;

  saveWindow: (
    window: TimeWindow,
    options?: { expectedRevision?: number },
  ) => Promise<boolean>;
  copyWeeklyWindows: (
    fromWeekday: number,
    toWeekdays: readonly number[],
  ) => Promise<number>;
  saveActivity: (
    activity: Activity,
    options?: { expectedRevision?: number },
  ) => Promise<boolean>;
  activateRestDay: (params: {
    dateIso: string;
    startMinute?: number;
    endMinute?: number;
    label?: string;
  }) => Promise<boolean>;
  deleteWindow: (
    id: string,
    options: { activity: boolean; expectedRevision?: number },
  ) => Promise<boolean>;

  generatePreview: () => Promise<boolean>;
  confirmSchedule: () => Promise<boolean>;
  recordProgress: (params: {
    sessionId: string;
    status: SessionStatus;
    remainingAfter?: number | null;
    expectedRevision?: number;
    handoffNote?: string | null;
    measuredFocusMinutes?: number | null;
  }) => Promise<boolean>;

  dismissOnboarding: () => Promise<void>;
  completeOnboarding: () => Promise<void>;
  setPacingConfig: (config: PacingConfig | null) => Promise<void>;
  setLocalReminderEnabled: (enabled: boolean) => Promise<boolean>;
  updateLocalReminderPrefs: (prefs: LocalReminderPrefs) => Promise<void>;

  sessionTimerElapsedSeconds: (sessionId: string) => number;
  isTimerActiveForSession: (sessionId: string) => boolean;
  hasOtherActiveTimer: (sessionId: string) => boolean;
  startSessionTimer: (sessionId: string) => Promise<boolean>;
  pauseSessionTimer: (sessionId: string) => Promise<boolean>;
  resumeSessionTimer: (sessionId: string) => Promise<boolean>;
  finishSessionTimer: (sessionId: string) => Promise<number>;

  saveOfflineProgressDraft: (draft: OfflineProgressDraft) => Promise<boolean>;
  discardOfflineProgressDraft: (sessionId: string) => Promise<void>;
  submitOfflineProgressDraft: (sessionId: string) => Promise<boolean>;
  submitAllPendingOfflineDrafts: () => Promise<number>;
}

const PlannerContext = createContext<PlannerContextValue | null>(null);

export function PlannerProvider({ children }: { children: React.ReactNode }) {
  const auth = useAuth();
  const secureStorage = useMemo(() => getPlatformSecureStorage(), []);
  const prefsStore = useMemo(
    () => new UserPreferencesStore(secureStorage),
    [secureStorage],
  );
  const api = useMemo(
    () => (auth.client ? new PlannerApi(auth.client) : null),
    [auth.client],
  );
  const whatsappApi = useMemo(
    () => (auth.client ? new WhatsAppApi(auth.client) : null),
    [auth.client],
  );

  const notificationGatewayRef = useRef<ExpoNotificationGateway | null>(null);
  const reminderServiceRef = useRef<LocalSessionReminderService | null>(null);
  const timerServiceRef = useRef<SessionTimerService | null>(null);
  const cacheRef = useRef<LocalCache | null>(null);

  const [snapshot, setSnapshot] = useState<PlannerSnapshot>(() =>
    emptySnapshot(),
  );
  const snapshotRef = useRef<PlannerSnapshot>(snapshot);
  snapshotRef.current = snapshot;

  const [preview, setPreview] = useState<SchedulePreview | null>(null);
  const previewRef = useRef<SchedulePreview | null>(preview);
  previewRef.current = preview;

  const [isPending, setIsPending] = useState<boolean>(false);
  const pendingRef = useRef<boolean>(false);
  const setPendingState = useCallback((v: boolean) => {
    pendingRef.current = v;
    setIsPending(v);
  }, []);

  const [error, setErrorRaw] = useState<string | null>(null);
  const errorRef = useRef<string | null>(null);
  const setError = useCallback((next: string | null) => {
    errorRef.current = next;
    setErrorRaw(next);
  }, []);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [needsReschedule, setNeedsReschedule] = useState<boolean>(false);
  const [isOfflineSnapshot, setIsOfflineSnapshotRaw] = useState<boolean>(false);
  const isOfflineRef = useRef<boolean>(false);
  const setIsOfflineSnapshot = useCallback((next: boolean) => {
    isOfflineRef.current = next;
    setIsOfflineSnapshotRaw(next);
  }, []);
  const [pendingNotificationSessionId, setPendingNotificationSessionId] =
    useState<string | null>(null);

  const [fetchedAt, setFetchedAt] = useState<Date | null>(null);
  const [demoTime, setDemoTime] = useState<Date>(DEMO_NOW);
  const demoTimeRef = useRef<Date>(demoTime);
  demoTimeRef.current = demoTime;

  const [onboardingFinished, setOnboardingFinished] = useState<boolean>(false);
  const [focusHistory, setFocusHistory] = useState<FocusHistoryRecord[]>([]);
  const focusHistoryRef = useRef<FocusHistoryRecord[]>(focusHistory);
  focusHistoryRef.current = focusHistory;

  const [offlineDrafts, setOfflineDrafts] = useState<OfflineProgressDraft[]>(
    [],
  );
  const offlineDraftsRef = useRef<OfflineProgressDraft[]>(offlineDrafts);
  offlineDraftsRef.current = offlineDrafts;

  const [pacingConfig, setPacingConfigState] = useState<PacingConfig | null>(
    null,
  );
  const pacingConfigRef = useRef<PacingConfig | null>(pacingConfig);
  pacingConfigRef.current = pacingConfig;

  const [reminderPrefs, setReminderPrefs] = useState<LocalReminderPrefs>(
    DEFAULT_LOCAL_REMINDER_PREFS,
  );
  const [reminderError, setReminderError] = useState<string | null>(null);
  const [timerTickVersion, setTimerTickVersion] = useState<number>(0);

  const authEpochRef = useRef<number>(0);
  const boundKeyRef = useRef<string | null>(null);
  const isDemoRef = useRef<boolean>(auth.isDemo);
  isDemoRef.current = auth.isDemo;

  const isDemoMode = auth.isDemo;
  const isApiBacked = api !== null && !auth.isDemo && auth.signedIn;
  const userKey = !auth.isDemo && auth.userId ? auth.userId : 'demo';
  const userKeyRef = useRef<string>(userKey);
  userKeyRef.current = userKey;
  const prevUserKeyRef = useRef<string>(userKey);
  const [clockNow, setClockNow] = useState<Date>(() => new Date());

  useEffect(() => {
    if (auth.isDemo) return;
    setClockNow(new Date());
    const id = setInterval(() => setClockNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, [auth.isDemo]);

  const getNow = useCallback((): Date => {
    return isDemoRef.current ? demoTimeRef.current : new Date();
  }, []);

  // Lazy-init singletons
  if (!notificationGatewayRef.current) {
    notificationGatewayRef.current = new ExpoNotificationGateway();
  }
  if (!reminderServiceRef.current) {
    reminderServiceRef.current = new LocalSessionReminderService({
      storage: secureStorage,
      gateway: notificationGatewayRef.current,
      clock: () => getNow(),
    });
  }
  if (!timerServiceRef.current) {
    timerServiceRef.current = new SessionTimerService(
      new SecureSessionTimerStorage(secureStorage),
      () => getNow(),
    );
  }

  useEffect(() => {
    void getPlatformLocalCache().then((c) => {
      cacheRef.current = c;
    });
    const reminder = reminderServiceRef.current;
    void reminder?.initialize((sessionId) => {
      setPendingNotificationSessionId(sessionId);
    });
    return () => {
      notificationGatewayRef.current?.dispose();
    };
  }, []);

  useEffect(() => {
    if (!pendingNotificationSessionId) return;
    const hasSession = snapshot.sessions.some(
      (s) => s.id === pendingNotificationSessionId,
    );
    const snapshotReady =
      auth.isDemo || (!isPending && (fetchedAt !== null || error !== null));
    const decision = resolveNotificationRoute({
      pendingSessionId: pendingNotificationSessionId,
      restoring: auth.restoring,
      signedIn: auth.signedIn,
      snapshotReady,
      hasSession,
    });
    if (decision.kind === 'navigate') {
      setPendingNotificationSessionId(null);
      router.push(`/session/${decision.sessionId}`);
    } else if (decision.kind === 'drop') {
      setPendingNotificationSessionId(null);
    }
  }, [
    auth.isDemo,
    auth.restoring,
    auth.signedIn,
    error,
    fetchedAt,
    isPending,
    pendingNotificationSessionId,
    snapshot,
  ]);

  const taskTitleLookup = useCallback(
    (taskId: string) =>
      snapshotRef.current.tasks.find((t) => t.id === taskId)?.title ??
      'Sesi belajar',
    [],
  );

  const loadAuxForUser = useCallback(
    async (key: string, snap: PlannerSnapshot, epoch: number) => {
      const [ob, fh, drafts, pacing] = await Promise.all([
        prefsStore.isOnboardingFinished(key),
        prefsStore.readFocusHistory(key),
        prefsStore.readOfflineDrafts(key),
        prefsStore.readPacingConfig(key),
      ]);
      if (authEpochRef.current !== epoch) return;
      setOnboardingFinished(ob || snap.sessions.length > 0);
      setFocusHistory(fh);
      setOfflineDrafts(drafts);
      setPacingConfigState(pacing);

      const reminder = reminderServiceRef.current;
      if (reminder) {
        await reminder.loadForUser(key);
        if (authEpochRef.current !== epoch) return;
        await reminder.syncSessions(snap, taskTitleLookup);
        setReminderPrefs(reminder.prefs);
        setReminderError(reminder.lastError);
      }

      const timer = timerServiceRef.current;
      if (timer) {
        await timer.loadForUser(key, snap);
        if (authEpochRef.current !== epoch) return;
        setTimerTickVersion((v) => v + 1);
      }
    },
    [prefsStore, taskTitleLookup],
  );

  const fetchSnapshotInternal = useCallback(
    async (options?: {
      userId?: string | null;
      allowPending?: boolean;
      preserveRescheduleFlag?: boolean;
    }): Promise<boolean> => {
      if (!api || auth.isDemo) return false;
      if (pendingRef.current && !options?.allowPending) return false;

      const reqEpoch = authEpochRef.current;
      const resolvedUserId = options?.userId ?? auth.userId;

      setPendingState(true);
      setError(null);
      setErrorCode(null);

      try {
        const fetched = await api.fetchSnapshot();
        if (authEpochRef.current !== reqEpoch) return false;

        const nowUtc = new Date();
        snapshotRef.current = fetched;
        setSnapshot(fetched);
        setPreview(null);
        setIsOfflineSnapshot(false);
        setFetchedAt(nowUtc);
        if (!options?.preserveRescheduleFlag) {
          setNeedsReschedule(false);
        }

        const cache = cacheRef.current ?? (await getPlatformLocalCache());
        cacheRef.current = cache;
        if (resolvedUserId) {
          await cache.writeCachedSnapshot(resolvedUserId, fetched, nowUtc);
        }

        if (fetched.sessions.length > 0) {
          await prefsStore.markOnboardingFinished(resolvedUserId ?? 'demo');
        }
        await loadAuxForUser(resolvedUserId ?? 'demo', fetched, reqEpoch);
        return true;
      } catch (e) {
        if (authEpochRef.current !== reqEpoch) return false;
        const apiErr =
          e instanceof PlannerApiException
            ? e
            : new PlannerApiException({
                code: 'UNKNOWN_ERROR',
                message: 'Tidak dapat terhubung ke layanan. Periksa jaringan Anda.',
              });

        if (apiErr.code === 'UNAUTHENTICATED') {
          setErrorCode(apiErr.code);
          setError(apiErr.message);
          auth.handleUnauthenticated();
          return false;
        }

        if (resolvedUserId && !options?.allowPending) {
          const cache = cacheRef.current ?? (await getPlatformLocalCache());
          cacheRef.current = cache;
          const cached = await cache.readCachedSnapshot(resolvedUserId);
          if (authEpochRef.current !== reqEpoch) return false;
          if (cached) {
            snapshotRef.current = cached.snapshot;
            setSnapshot(cached.snapshot);
            setPreview(null);
            setIsOfflineSnapshot(true);
            setFetchedAt(cached.fetchedAt);
            setNeedsReschedule(false);
            await loadAuxForUser(resolvedUserId, cached.snapshot, reqEpoch);
            return true;
          }
        }
        setErrorCode(apiErr.code);
        setError(apiErr.message);
        return false;
      } finally {
        if (authEpochRef.current === reqEpoch) {
          setPendingState(false);
        }
      }
    },
    [api, auth, loadAuxForUser, prefsStore, setPendingState],
  );

  // Sync auth changes -> demo or cloud snapshot
  useEffect(() => {
    const nextBound = !auth.signedIn
      ? 'signed-out'
      : auth.isDemo
        ? 'demo'
        : `cloud:${auth.userId ?? ''}`;
    if (boundKeyRef.current === nextBound) return;
    const prevKey = prevUserKeyRef.current;
    prevUserKeyRef.current = userKey;
    boundKeyRef.current = nextBound;
    authEpochRef.current += 1;
    const epoch = authEpochRef.current;

    setPreview(null);
    setError(null);
    setErrorCode(null);
    setNeedsReschedule(false);
    setIsOfflineSnapshot(false);
    setFetchedAt(null);
    setPendingState(false);

    if (!auth.signedIn) {
      setPendingNotificationSessionId(null);
      const empty = emptySnapshot();
      snapshotRef.current = empty;
      setSnapshot(empty);
      setOnboardingFinished(false);
      setFocusHistory([]);
      setOfflineDrafts([]);
      setPacingConfigState(null);
      timerServiceRef.current?.resetMemoryOnSignOut();
      void reminderServiceRef.current
        ?.onSignedOutOrSwitched()
        .then(() => {
          if (authEpochRef.current !== epoch) return;
          setReminderPrefs(DEFAULT_LOCAL_REMINDER_PREFS);
          setReminderError(null);
        })
        .catch(() => {});
      if (prevKey) {
        void prefsStore.clearOfflineDrafts(prevKey).catch(() => {});
      }
      return;
    }

    if (auth.isDemo) {
      const demo = demoSnapshot();
      snapshotRef.current = demo;
      setSnapshot(demo);
      setDemoTime(DEMO_NOW);
      demoTimeRef.current = DEMO_NOW;
      timerServiceRef.current?.resetMemoryOnSignOut();
      void reminderServiceRef.current
        ?.onSignedOutOrSwitched()
        .then(() => {
          if (authEpochRef.current !== epoch) return;
          return loadAuxForUser('demo', demo, epoch);
        })
        .catch(() => {});
      return;
    }

    if (auth.userId && api) {
      const targetUserId = auth.userId;
      const empty = emptySnapshot();
      snapshotRef.current = empty;
      setSnapshot(empty);
      timerServiceRef.current?.resetMemoryOnSignOut();
      void reminderServiceRef.current
        ?.onSignedOutOrSwitched()
        .then(() => {
          if (authEpochRef.current !== epoch) return;
          return fetchSnapshotInternal({ userId: targetUserId });
        })
        .catch(() => {});
    }
  }, [
    auth.signedIn,
    auth.isDemo,
    auth.userId,
    api,
    fetchSnapshotInternal,
    loadAuxForUser,
    prefsStore,
    setPendingState,
  ]);

  // Auto-reconnect refresh when offline snapshot sees connectivity return
  useEffect(() => {
    if (!isApiBacked || !auth.userId) return;
    const unsub = NetInfo.addEventListener((state) => {
      const online = Boolean(state.isConnected) && state.isInternetReachable !== false;
      if (online && isOfflineRef.current && !pendingRef.current && auth.userId) {
        void fetchSnapshotInternal({ userId: auth.userId });
      }
    });
    return () => unsub();
  }, [isApiBacked, auth.userId, fetchSnapshotInternal]);

  const replaceLocalSnapshot = useCallback(
    (next: {
      tasks?: readonly Task[];
      windows?: readonly TimeWindow[];
      activities?: readonly Activity[];
      sessions?: readonly PlannerSession[];
      markReschedule?: boolean;
    }) => {
      const cur = snapshotRef.current;
      const updated = createPlannerSnapshot({
        revision: cur.revision + 1,
        tasks: next.tasks ?? cur.tasks,
        timeWindows: next.windows ?? cur.timeWindows,
        activities: next.activities ?? cur.activities,
        sessions: next.sessions ?? cur.sessions,
      });
      snapshotRef.current = updated;
      setSnapshot(updated);
      if (next.markReschedule !== false) {
        setNeedsReschedule(true);
      }
      void reminderServiceRef.current?.syncSessions(updated, taskTitleLookup);
      void timerServiceRef.current?.reconcileWithSnapshot(updated).then(() => {
        setTimerTickVersion((v) => v + 1);
      });
    },
    [taskTitleLookup],
  );

  const runLocalMutation = useCallback(
    async (action: () => void): Promise<boolean> => {
      if (pendingRef.current) return false;
      if (isOfflineRef.current) {
        setError('Mode luring hanya mendukung pembacaan jadwal tersimpan.');
        setErrorCode('OFFLINE');
        return false;
      }
      setPendingState(true);
      setError(null);
      setErrorCode(null);
      try {
        action();
        return true;
      } catch (e) {
        if (e instanceof ValidationFormatError || e instanceof Error) {
          setError(e.message);
        } else {
          setError('Operasi gagal dijalankan.');
        }
        return false;
      } finally {
        setPendingState(false);
      }
    },
    [setPendingState],
  );

  const reloadAfterStaleOrTimeout = useCallback(
    async (reqEpoch: number, reqUserId: string | null) => {
      if (!api) return;
      try {
        const fetched = await api.fetchSnapshot();
        if (authEpochRef.current !== reqEpoch) return;
        const nowUtc = new Date();
        snapshotRef.current = fetched;
        setSnapshot(fetched);
        setIsOfflineSnapshot(false);
        setFetchedAt(nowUtc);
        const cache = cacheRef.current ?? (await getPlatformLocalCache());
        if (reqUserId) {
          await cache.writeCachedSnapshot(reqUserId, fetched, nowUtc);
        }
      } catch {}
    },
    [api],
  );

  const runApiMutation = useCallback(
    async (
      action: (revision: number) => Promise<number>,
      options?: { marksReschedule?: boolean },
    ): Promise<boolean> => {
      if (!api || auth.isDemo || pendingRef.current) return false;
      if (isOfflineRef.current) {
        setError('Mode luring hanya mendukung pembacaan jadwal tersimpan.');
        setErrorCode('OFFLINE');
        return false;
      }
      const reqEpoch = authEpochRef.current;
      const reqUserId = auth.userId;
      const marksReschedule = options?.marksReschedule !== false;

      setPendingState(true);
      setError(null);
      setErrorCode(null);

      try {
        await action(snapshotRef.current.revision);
        if (authEpochRef.current !== reqEpoch) return false;
        const ok = await fetchSnapshotInternal({
          userId: reqUserId,
          allowPending: true,
          preserveRescheduleFlag: marksReschedule,
        });
        if (ok && marksReschedule) {
          setNeedsReschedule(true);
        }
        return ok;
      } catch (e) {
        if (authEpochRef.current !== reqEpoch) return false;
        const apiErr =
          e instanceof PlannerApiException
            ? e
            : new PlannerApiException({
                code: 'UNKNOWN_ERROR',
                message: 'Tidak dapat terhubung ke layanan.',
              });
        if (apiErr.code === 'TIMEOUT' || apiErr.code === 'STALE_REVISION') {
          await reloadAfterStaleOrTimeout(reqEpoch, reqUserId);
        }
        if (apiErr.code === 'UNAUTHENTICATED') {
          auth.handleUnauthenticated();
        }
        setErrorCode(apiErr.code);
        setError(apiErr.message);
        return false;
      } finally {
        if (authEpochRef.current === reqEpoch) {
          setPendingState(false);
        }
      }
    },
    [
      api,
      auth,
      fetchSnapshotInternal,
      reloadAfterStaleOrTimeout,
      setPendingState,
    ],
  );

  const checkLocalRevision = (expected?: number) => {
    if (expected !== undefined && expected !== snapshotRef.current.revision) {
      throw new Error('Data berubah. Buka ulang formulir.');
    }
  };

  const taskById = useCallback(
    (id: string) => snapshotRef.current.tasks.find((t) => t.id === id),
    [],
  );

  const sessionById = useCallback(
    (id: string) => snapshotRef.current.sessions.find((s) => s.id === id),
    [],
  );

  const saveTask = useCallback(
    async (params: {
      id?: string | null;
      title: string;
      course?: string | null;
      deadline: Date;
      remaining: number;
      focusMode?: FocusMode;
      notes?: string | null;
      referenceUrl?: string | null;
      expectedRevision?: number;
    }): Promise<boolean> => {
      const existingBefore = params.id ? taskById(params.id) : undefined;
      const resolvedFocus =
        params.focusMode ?? existingBefore?.focusMode ?? 'standard';
      const resolvedNotes =
        params.notes === undefined ? (existingBefore?.notes ?? null) : params.notes;
      const resolvedRefUrl =
        params.referenceUrl === undefined
          ? (existingBefore?.referenceUrl ?? null)
          : params.referenceUrl;

      if (api && !auth.isDemo) {
        return runApiMutation((rev) =>
          api.saveTask({
            taskId: params.id ?? null,
            title: params.title,
            course: params.course ?? null,
            deadlineAt: params.deadline,
            remainingMinutes: params.remaining,
            focusMode: resolvedFocus,
            notes: resolvedNotes,
            referenceUrl: resolvedRefUrl,
            expectedRevision: params.expectedRevision ?? rev,
          }),
        );
      }

      return runLocalMutation(() => {
        checkLocalRevision(params.expectedRevision);
        const cur = snapshotRef.current;
        const existing = params.id
          ? cur.tasks.find((t) => t.id === params.id)
          : undefined;
        if (params.id && !existing) {
          throw new Error('Tugas tidak ditemukan.');
        }
        requireCondition(
          existing !== undefined || params.remaining > 0,
          'Tugas baru harus memiliki menit positif.',
        );
        const task = createTask({
          id: params.id ?? `task-${cur.revision + 1}`,
          title: params.title,
          course: params.course ?? null,
          deadlineAt: params.deadline,
          remainingMinutes: params.remaining,
          createdAt: existing?.createdAt ?? getNow(),
          subtasks: existing?.subtasks ?? [],
          focusMode: resolvedFocus,
          notes: resolvedNotes,
          referenceUrl: resolvedRefUrl,
        });
        replaceLocalSnapshot({
          tasks: [
            ...cur.tasks.map((t) => (t.id === task.id ? task : t)),
            ...(existing ? [] : [task]),
          ],
        });
      });
    },
    [api, auth.isDemo, getNow, replaceLocalSnapshot, runApiMutation, runLocalMutation, taskById],
  );

  const saveSubtask = useCallback(
    async (params: {
      taskId: string;
      subtaskId?: string | null;
      title: string;
      isCompleted: boolean;
      expectedRevision?: number;
    }): Promise<boolean> => {
      if (api && !auth.isDemo) {
        return runApiMutation(
          (rev) =>
            api.saveSubtask({
              subtaskId: params.subtaskId ?? null,
              taskId: params.taskId,
              title: params.title,
              isCompleted: params.isCompleted,
              expectedRevision: params.expectedRevision ?? rev,
            }),
          { marksReschedule: false },
        );
      }
      return runLocalMutation(() => {
        checkLocalRevision(params.expectedRevision);
        const cur = snapshotRef.current;
        const task = cur.tasks.find((t) => t.id === params.taskId);
        if (!task) throw new Error('Tugas tidak ditemukan.');
        const existing = params.subtaskId
          ? task.subtasks.find((s) => s.id === params.subtaskId)
          : undefined;
        if (params.subtaskId && !existing) {
          throw new Error('Subtugas tidak ditemukan.');
        }
        const sub = createSubtask({
          id:
            params.subtaskId ??
            `subtask-${cur.revision + 1}-${task.subtasks.length + 1}`,
          taskId: params.taskId,
          title: params.title,
          isCompleted: params.isCompleted,
        });
        const nextSubtasks = [
          ...task.subtasks.map((s) => (s.id === sub.id ? sub : s)),
          ...(existing ? [] : [sub]),
        ];
        replaceLocalSnapshot({
          tasks: cur.tasks.map((t) =>
            t.id === task.id
              ? createTask({
                  ...t,
                  subtasks: nextSubtasks,
                })
              : t,
          ),
          markReschedule: false,
        });
      });
    },
    [api, auth.isDemo, replaceLocalSnapshot, runApiMutation, runLocalMutation],
  );

  const deleteSubtask = useCallback(
    async (params: {
      taskId: string;
      subtaskId: string;
      expectedRevision?: number;
    }): Promise<boolean> => {
      if (api && !auth.isDemo) {
        return runApiMutation(
          (rev) =>
            api.deleteSubtask({
              subtaskId: params.subtaskId,
              expectedRevision: params.expectedRevision ?? rev,
            }),
          { marksReschedule: false },
        );
      }
      return runLocalMutation(() => {
        checkLocalRevision(params.expectedRevision);
        const cur = snapshotRef.current;
        const task = cur.tasks.find((t) => t.id === params.taskId);
        if (!task) throw new Error('Tugas tidak ditemukan.');
        if (!task.subtasks.some((s) => s.id === params.subtaskId)) {
          throw new Error('Subtugas tidak ditemukan.');
        }
        replaceLocalSnapshot({
          tasks: cur.tasks.map((t) =>
            t.id === task.id
              ? createTask({
                  ...t,
                  subtasks: t.subtasks.filter((s) => s.id !== params.subtaskId),
                })
              : t,
          ),
          markReschedule: false,
        });
      });
    },
    [api, auth.isDemo, replaceLocalSnapshot, runApiMutation, runLocalMutation],
  );

  const duplicateTask = useCallback(
    async (source: Task, deadlineShiftDays = 7): Promise<boolean> => {
      const nextDeadline = new Date(
        source.deadlineAt.getTime() + deadlineShiftDays * 24 * 60 * 60 * 1000,
      );
      const nextRemaining =
        source.remainingMinutes > 0 ? source.remainingMinutes : 60;
      const existingIds = new Set(snapshotRef.current.tasks.map((t) => t.id));
      const ok = await saveTask({
        title: source.title,
        course: source.course,
        deadline: nextDeadline,
        remaining: nextRemaining,
        focusMode: source.focusMode,
        notes: source.notes,
        referenceUrl: source.referenceUrl,
        expectedRevision: snapshotRef.current.revision,
      });
      if (!ok) return false;
      const created = snapshotRef.current.tasks.find(
        (t) => !existingIds.has(t.id),
      );
      if (created && source.subtasks.length > 0) {
        for (const sub of source.subtasks) {
          const subOk = await saveSubtask({
            taskId: created.id,
            title: sub.title,
            isCompleted: false,
            expectedRevision: snapshotRef.current.revision,
          });
          if (!subOk) break;
        }
      }
      return true;
    },
    [saveSubtask, saveTask],
  );

  const deleteTask = useCallback(
    async (
      id: string,
      options: { confirmed: boolean; expectedRevision?: number },
    ): Promise<boolean> => {
      if (!options.confirmed) return false;
      if (api && !auth.isDemo) {
        return runApiMutation((rev) =>
          api.deleteTask({
            taskId: id,
            expectedRevision: options.expectedRevision ?? rev,
          }),
        );
      }
      return runLocalMutation(() => {
        checkLocalRevision(options.expectedRevision);
        const cur = snapshotRef.current;
        if (!cur.tasks.some((t) => t.id === id)) {
          throw new Error('Tugas tidak ditemukan.');
        }
        replaceLocalSnapshot({
          tasks: cur.tasks.filter((t) => t.id !== id),
          sessions: cur.sessions.filter((s) => s.taskId !== id),
        });
      });
    },
    [api, auth.isDemo, replaceLocalSnapshot, runApiMutation, runLocalMutation],
  );

  const saveWindow = useCallback(
    async (
      window: TimeWindow,
      options?: { expectedRevision?: number },
    ): Promise<boolean> => {
      if (api && !auth.isDemo) {
        const exists = snapshotRef.current.timeWindows.some(
          (w) => w.id === window.id,
        );
        return runApiMutation((rev) =>
          api.saveTimeWindow({
            id: exists ? window.id : null,
            weekday: window.weekday,
            date: window.date,
            startMinute: window.startMinute,
            endMinute: window.endMinute,
            expectedRevision: options?.expectedRevision ?? rev,
          }),
        );
      }
      return runLocalMutation(() => {
        checkLocalRevision(options?.expectedRevision);
        const cur = snapshotRef.current;
        const exists = cur.timeWindows.some((w) => w.id === window.id);
        replaceLocalSnapshot({
          windows: [
            ...cur.timeWindows.map((w) => (w.id === window.id ? window : w)),
            ...(exists ? [] : [window]),
          ],
        });
      });
    },
    [api, auth.isDemo, replaceLocalSnapshot, runApiMutation, runLocalMutation],
  );

  const copyWeeklyWindows = useCallback(
    async (
      fromWeekday: number,
      toWeekdays: readonly number[],
    ): Promise<number> => {
      const sourceWindows = snapshotRef.current.timeWindows.filter(
        (w) => w.weekday === fromWeekday,
      );
      if (sourceWindows.length === 0) return 0;
      let copied = 0;
      for (const targetDay of toWeekdays) {
        if (targetDay === fromWeekday || targetDay < 1 || targetDay > 7) {
          continue;
        }
        for (const src of sourceWindows) {
          const duplicate = snapshotRef.current.timeWindows.some(
            (w) =>
              w.weekday === targetDay &&
              w.startMinute === src.startMinute &&
              w.endMinute === src.endMinute,
          );
          if (duplicate) continue;
          const ok = await saveWindow(
            createTimeWindow({
              id: `copy-${snapshotRef.current.revision + 1}-${targetDay}-${src.startMinute}`,
              weekday: targetDay,
              startMinute: src.startMinute,
              endMinute: src.endMinute,
            }),
            { expectedRevision: snapshotRef.current.revision },
          );
          if (!ok) return copied;
          copied++;
        }
      }
      return copied;
    },
    [saveWindow],
  );

  const saveActivity = useCallback(
    async (
      activity: Activity,
      options?: { expectedRevision?: number },
    ): Promise<boolean> => {
      if (api && !auth.isDemo) {
        const exists = snapshotRef.current.activities.some(
          (a) => a.id === activity.id,
        );
        return runApiMutation((rev) =>
          api.saveActivity({
            id: exists ? activity.id : null,
            kind: activity.kind,
            label: activity.label,
            weekday: activity.weekday,
            date: activity.date,
            startMinute: activity.startMinute,
            endMinute: activity.endMinute,
            expectedRevision: options?.expectedRevision ?? rev,
          }),
        );
      }
      return runLocalMutation(() => {
        checkLocalRevision(options?.expectedRevision);
        const cur = snapshotRef.current;
        const exists = cur.activities.some((a) => a.id === activity.id);
        replaceLocalSnapshot({
          activities: [
            ...cur.activities.map((a) => (a.id === activity.id ? activity : a)),
            ...(exists ? [] : [activity]),
          ],
        });
      });
    },
    [api, auth.isDemo, replaceLocalSnapshot, runApiMutation, runLocalMutation],
  );

  const activateRestDay = useCallback(
    async (params: {
      dateIso: string;
      startMinute?: number;
      endMinute?: number;
      label?: string;
    }): Promise<boolean> => {
      const clampedStart = Math.min(1439, Math.max(0, params.startMinute ?? 0));
      const clampedEnd = Math.min(
        1440,
        Math.max(clampedStart + 1, params.endMinute ?? 1440),
      );
      const act = createActivity({
        id: `rest-${snapshotRef.current.revision + 1}-${params.dateIso}`,
        kind: 'blocked',
        label: params.label ?? 'Hari istirahat',
        date: params.dateIso,
        startMinute: clampedStart,
        endMinute: clampedEnd,
      });
      return saveActivity(act, {
        expectedRevision: snapshotRef.current.revision,
      });
    },
    [saveActivity],
  );

  const deleteWindow = useCallback(
    async (
      id: string,
      options: { activity: boolean; expectedRevision?: number },
    ): Promise<boolean> => {
      if (api && !auth.isDemo) {
        return runApiMutation((rev) =>
          options.activity
            ? api.deleteActivity({
                id,
                expectedRevision: options.expectedRevision ?? rev,
              })
            : api.deleteTimeWindow({
                id,
                expectedRevision: options.expectedRevision ?? rev,
              }),
        );
      }
      return runLocalMutation(() => {
        checkLocalRevision(options.expectedRevision);
        const cur = snapshotRef.current;
        const list = options.activity ? cur.activities : cur.timeWindows;
        requireCondition(
          list.some((w) => w.id === id),
          'Rentang tidak ditemukan.',
        );
        if (options.activity) {
          replaceLocalSnapshot({
            activities: cur.activities.filter((a) => a.id !== id),
          });
        } else {
          replaceLocalSnapshot({
            windows: cur.timeWindows.filter((w) => w.id !== id),
          });
        }
      });
    },
    [api, auth.isDemo, replaceLocalSnapshot, runApiMutation, runLocalMutation],
  );

  const completeOnboarding = useCallback(async () => {
    setOnboardingFinished(true);
    await prefsStore.markOnboardingFinished(userKeyRef.current);
  }, [prefsStore]);

  const dismissOnboarding = useCallback(async () => {
    setOnboardingFinished(true);
    await prefsStore.markOnboardingFinished(userKeyRef.current);
  }, [prefsStore]);

  const generatePreview = useCallback(async (): Promise<boolean> => {
    const ok = await runLocalMutation(() => {
      const next = buildPreview(snapshotRef.current, getNow(), {
        pacing: pacingConfigRef.current,
      });
      previewRef.current = next;
      setPreview(next);
    });
    if (
      ok &&
      snapshotRef.current.tasks.length > 0 &&
      snapshotRef.current.timeWindows.length > 0
    ) {
      await completeOnboarding();
    }
    return ok;
  }, [completeOnboarding, getNow, runLocalMutation]);

  const confirmSchedule = useCallback(async (): Promise<boolean> => {
    const candidate = previewRef.current;
    const now = getNow();
    const cur = snapshotRef.current;
    const hasStarted = cur.sessions.some(
      (s) => s.status === 'planned' && s.startsAt.getTime() <= now.getTime(),
    );

    if (api && !auth.isDemo) {
      if (!candidate) {
        setError('Hitung pratinjau terlebih dahulu.');
        setErrorCode('VALIDATION_ERROR');
        return false;
      }
      if (candidate.inputRevision !== cur.revision) {
        setError('Data berubah. Hitung ulang pratinjau sebelum konfirmasi.');
        setErrorCode('STALE_REVISION');
        return false;
      }
      if (hasStarted) {
        setError('Tutup progres sesi yang sudah mulai.');
        setErrorCode('VALIDATION_ERROR');
        return false;
      }
      if (
        candidate.windowEnd.getTime() !== horizonEnd(now).getTime() ||
        candidate.sessions.some((s) => s.startsAt.getTime() <= now.getTime())
      ) {
        setError('Pratinjau kedaluwarsa. Hitung ulang sebelum konfirmasi.');
        setErrorCode('VALIDATION_ERROR');
        return false;
      }
      return runApiMutation(() => api.confirmSchedule(candidate), {
        marksReschedule: false,
      });
    }

    return runLocalMutation(() => {
      if (!candidate) throw new Error('Hitung pratinjau terlebih dahulu.');
      checkLocalRevision(candidate.inputRevision);
      if (hasStarted) throw new Error('Tutup progres sesi yang sudah mulai.');
      if (
        candidate.windowEnd.getTime() !== horizonEnd(now).getTime() ||
        candidate.sessions.some((s) => s.startsAt.getTime() <= now.getTime())
      ) {
        throw new Error(
          'Pratinjau kedaluwarsa. Hitung ulang sebelum konfirmasi.',
        );
      }
      const nextSessions: PlannerSession[] = [
        ...cur.sessions.map((s) =>
          s.status === 'planned'
            ? createPlannerSession({
                id: s.id,
                taskId: s.taskId,
                startsAt: s.startsAt,
                endsAt: s.endsAt,
                status: 'cancelled',
              })
            : s,
        ),
        ...candidate.sessions.map((s, idx) =>
          createPlannerSession({
            id: `session-${cur.revision + 1}-${idx}`,
            taskId: s.taskId,
            startsAt: s.startsAt,
            endsAt: s.endsAt,
            status: 'planned',
          }),
        ),
      ];
      replaceLocalSnapshot({ sessions: nextSessions, markReschedule: false });
      setNeedsReschedule(false);
      previewRef.current = null;
      setPreview(null);
    });
  }, [api, auth.isDemo, getNow, replaceLocalSnapshot, runApiMutation, runLocalMutation]);

  const discardOfflineProgressDraft = useCallback(
    async (sessionId: string) => {
      const updated = offlineDraftsRef.current.filter(
        (d) => d.sessionId !== sessionId,
      );
      if (updated.length === offlineDraftsRef.current.length) return;
      offlineDraftsRef.current = updated;
      setOfflineDrafts(updated);
      await prefsStore.writeOfflineDrafts(userKeyRef.current, updated);
    },
    [prefsStore],
  );

  const recordProgress = useCallback(
    async (params: {
      sessionId: string;
      status: SessionStatus;
      remainingAfter?: number | null;
      expectedRevision?: number;
      handoffNote?: string | null;
      measuredFocusMinutes?: number | null;
    }): Promise<boolean> => {
      const sessionBefore = sessionById(params.sessionId);
      const taskBefore = sessionBefore
        ? taskById(sessionBefore.taskId)
        : undefined;
      const trimmedHandoff =
        !params.handoffNote || params.handoffNote.trim() === ''
          ? null
          : params.handoffNote.trim();
      const now = getNow();

      let ok: boolean;
      if (api && !auth.isDemo) {
        ok = await runApiMutation((rev) =>
          api.recordProgress({
            sessionId: params.sessionId,
            status: params.status,
            remainingAfter: params.remainingAfter ?? null,
            handoffNote: params.status === 'completed' ? trimmedHandoff : null,
            measuredFocusMinutes:
              params.status === 'completed'
                ? (params.measuredFocusMinutes ?? null)
                : null,
            expectedRevision: params.expectedRevision ?? rev,
          }),
        );
      } else {
        ok = await runLocalMutation(() => {
          checkLocalRevision(params.expectedRevision);
          const cur = snapshotRef.current;
          const session = cur.sessions.find((s) => s.id === params.sessionId);
          if (!session) throw new Error('Sesi tidak ditemukan.');
          if (session.status !== 'planned') {
            throw new Error('Sesi sudah ditutup.');
          }
          if (
            params.status === 'missed' &&
            session.startsAt.getTime() > now.getTime()
          ) {
            throw new Error('Sesi belum mulai.');
          }
          requireCondition(
            params.status === 'completed' || params.status === 'missed',
            'Pilih selesai atau terlewat.',
          );
          requireCondition(
            params.status === 'completed'
              ? params.remainingAfter != null && params.remainingAfter >= 0
              : params.remainingAfter == null,
            'Sisa aktual harus bilangan bulat nonnegatif.',
          );
          const closed = createPlannerSession({
            id: session.id,
            taskId: session.taskId,
            startsAt: session.startsAt,
            endsAt: session.endsAt,
            status: params.status,
            remainingAfter: params.remainingAfter ?? null,
            closedAt: now,
            handoffNote: params.status === 'completed' ? trimmedHandoff : null,
            measuredFocusMinutes:
              params.status === 'completed'
                ? (params.measuredFocusMinutes ?? null)
                : null,
          });
          replaceLocalSnapshot({
            sessions: cur.sessions.map((s) =>
              s.id === params.sessionId ? closed : s,
            ),
            tasks: cur.tasks.map((t) =>
              t.id === session.taskId && params.status === 'completed'
                ? createTask({
                    ...t,
                    remainingMinutes: params.remainingAfter!,
                  })
                : t,
            ),
          });
        });
      }

      if (ok) {
        await discardOfflineProgressDraft(params.sessionId);
      }
      if (
        ok &&
        params.status === 'completed' &&
        sessionBefore &&
        taskBefore &&
        params.remainingAfter != null
      ) {
        const plannedMinutes = minutesBetween(
          sessionBefore.startsAt,
          sessionBefore.endsAt,
        );
        const actualMinutes =
          params.measuredFocusMinutes && params.measuredFocusMinutes > 0
            ? params.measuredFocusMinutes
            : plannedMinutes;
        const nextRec: FocusHistoryRecord = {
          sessionId: sessionBefore.id,
          taskId: sessionBefore.taskId,
          course: taskBefore.course,
          actualMinutes,
          remainingBefore: taskBefore.remainingMinutes,
          remainingAfter: params.remainingAfter,
          recordedAtUtc: now,
        };
        const updated = [
          ...focusHistoryRef.current.filter(
            (r) => r.sessionId !== nextRec.sessionId,
          ),
          nextRec,
        ];
        focusHistoryRef.current = updated;
        setFocusHistory(updated);
        await prefsStore.writeFocusHistory(userKeyRef.current, updated);
      }
      return ok;
    },
    [
      api,
      auth.isDemo,
      discardOfflineProgressDraft,
      getNow,
      prefsStore,
      replaceLocalSnapshot,
      runApiMutation,
      runLocalMutation,
      sessionById,
      taskById,
    ],
  );

  const saveOfflineProgressDraft = useCallback(
    async (draft: OfflineProgressDraft): Promise<boolean> => {
      const session = sessionById(draft.sessionId);
      if (!session || session.status !== 'planned') return false;
      const updated = [
        ...offlineDraftsRef.current.filter(
          (d) => d.sessionId !== draft.sessionId,
        ),
        draft,
      ];
      offlineDraftsRef.current = updated;
      setOfflineDrafts(updated);
      await prefsStore.writeOfflineDrafts(userKeyRef.current, updated);
      if (timerServiceRef.current?.isActiveFor(draft.sessionId)) {
        await timerServiceRef.current.clearActive();
        setTimerTickVersion((v) => v + 1);
      }
      return true;
    },
    [prefsStore, sessionById],
  );

  const submitOfflineProgressDraft = useCallback(
    async (sessionId: string): Promise<boolean> => {
      const draft = offlineDraftsRef.current.find(
        (d) => d.sessionId === sessionId,
      );
      if (!draft || isOfflineRef.current || pendingRef.current) return false;
      const session = sessionById(sessionId);
      if (!session || session.status !== 'planned') {
        await discardOfflineProgressDraft(sessionId);
        return false;
      }
      if (draft.status === 'completed' && draft.completedSubtaskIds.length > 0) {
        const task = taskById(session.taskId);
        if (task) {
          for (const sub of task.subtasks) {
            if (
              draft.completedSubtaskIds.includes(sub.id) &&
              !sub.isCompleted
            ) {
              const subOk = await saveSubtask({
                taskId: task.id,
                subtaskId: sub.id,
                title: sub.title,
                isCompleted: true,
                expectedRevision: snapshotRef.current.revision,
              });
              if (!subOk) return false;
            }
          }
        }
      }
      const ok = await recordProgress({
        sessionId: draft.sessionId,
        status: draft.status,
        remainingAfter: draft.remainingAfter,
        expectedRevision: snapshotRef.current.revision,
        handoffNote: draft.handoffNote,
        measuredFocusMinutes: draft.measuredFocusMinutes,
      });
      if (ok) {
        await discardOfflineProgressDraft(sessionId);
      }
      return ok;
    },
    [
      discardOfflineProgressDraft,
      recordProgress,
      saveSubtask,
      sessionById,
      taskById,
    ],
  );

  const submitAllPendingOfflineDrafts = useCallback(async (): Promise<number> => {
    if (isOfflineRef.current || pendingRef.current) return 0;
    const targets = offlineDraftsRef.current
      .filter((d) =>
        snapshotRef.current.sessions.some(
          (s) => s.id === d.sessionId && s.status === 'planned',
        ),
      )
      .map((d) => d.sessionId);
    let submitted = 0;
    for (const sid of targets) {
      const ok = await submitOfflineProgressDraft(sid);
      if (!ok) break;
      submitted++;
    }
    return submitted;
  }, [submitOfflineProgressDraft]);

  const advanceDemoClock = useCallback(() => {
    if (!auth.isDemo || pendingRef.current) return;
    const curNow = demoTimeRef.current;
    const starts: Date[] = [
      ...snapshotRef.current.sessions
        .filter((s) => s.status === 'planned')
        .map((s) => s.startsAt),
      ...(previewRef.current?.sessions.map((s) => s.startsAt) ?? []),
    ].sort((a, b) => a.getTime() - b.getTime());
    const next = starts.find((d) => d.getTime() > curNow.getTime());
    if (next) {
      const bumped = new Date(next.getTime());
      demoTimeRef.current = bumped;
      setDemoTime(bumped);
    }
  }, [auth.isDemo]);

  const setPacingConfig = useCallback(
    async (config: PacingConfig | null) => {
      pacingConfigRef.current = config;
      setPacingConfigState(config);
      await prefsStore.writePacingConfig(userKeyRef.current, config);
    },
    [prefsStore],
  );

  const setLocalReminderEnabled = useCallback(
    async (enabled: boolean): Promise<boolean> => {
      const service = reminderServiceRef.current;
      if (!service) return false;
      const ok = await service.setEnabled(enabled, {
        userKey: userKeyRef.current,
        snapshot: snapshotRef.current,
        taskTitleLookup,
      });
      setReminderPrefs(service.prefs);
      setReminderError(service.lastError);
      return ok;
    },
    [taskTitleLookup],
  );

  const updateLocalReminderPrefs = useCallback(
    async (next: LocalReminderPrefs) => {
      const service = reminderServiceRef.current;
      if (!service) return;
      await service.updatePrefs(next, {
        userKey: userKeyRef.current,
        snapshot: snapshotRef.current,
        taskTitleLookup,
      });
      setReminderPrefs(service.prefs);
      setReminderError(service.lastError);
    },
    [taskTitleLookup],
  );

  const startSessionTimer = useCallback(
    async (sessionId: string): Promise<boolean> => {
      const session = sessionById(sessionId);
      if (!session || session.status !== 'planned') return false;
      const ok =
        (await timerServiceRef.current?.start(session, userKeyRef.current)) ??
        false;
      setTimerTickVersion((v) => v + 1);
      return ok;
    },
    [sessionById],
  );

  const pauseSessionTimer = useCallback(async (sessionId: string) => {
    const ok = (await timerServiceRef.current?.pause(sessionId)) ?? false;
    setTimerTickVersion((v) => v + 1);
    return ok;
  }, []);

  const resumeSessionTimer = useCallback(async (sessionId: string) => {
    const ok = (await timerServiceRef.current?.resume(sessionId)) ?? false;
    setTimerTickVersion((v) => v + 1);
    return ok;
  }, []);

  const finishSessionTimer = useCallback(async (sessionId: string) => {
    const secs =
      (await timerServiceRef.current?.finishAndPause(sessionId)) ?? 0;
    setTimerTickVersion((v) => v + 1);
    return secs;
  }, []);

  const now = auth.isDemo ? demoTime : clockNow;
  const hasStartedPlanned = useMemo(
    () =>
      snapshot.sessions.some(
        (s) => s.status === 'planned' && s.startsAt.getTime() <= now.getTime(),
      ),
    [snapshot, now],
  );
  const invalidPlannedIds = useMemo(
    () => findInvalidPlannedSessionIds(snapshot, now),
    [snapshot, now],
  );
  const deadlineCrunch = useMemo(
    () => analyzeDeadlineCrunch(snapshot, now),
    [snapshot, now],
  );
  const studyInsights = useMemo(
    () => computeStudyInsights(snapshot, focusHistory, now),
    [snapshot, focusHistory, now],
  );
  const pendingOfflineDrafts = useMemo(
    () =>
      offlineDrafts.filter((d) =>
        snapshot.sessions.some(
          (s) => s.id === d.sessionId && s.status === 'planned',
        ),
      ),
    [offlineDrafts, snapshot],
  );

  const latestHandoffNoteForTask = useCallback((taskId: string): string | null => {
    const completed = snapshotRef.current.sessions
      .filter(
        (s) =>
          s.taskId === taskId &&
          s.status === 'completed' &&
          s.handoffNote !== null &&
          s.handoffNote.trim().length > 0,
      )
      .sort(
        (a, b) =>
          (b.closedAt ?? b.endsAt).getTime() -
          (a.closedAt ?? a.endsAt).getTime(),
      );
    return completed[0]?.handoffNote ?? null;
  }, []);

  const estimationCalibration = useCallback(
    (course?: string | null) =>
      calibrateEstimation({
        records: focusHistoryRef.current,
        snapshot: snapshotRef.current,
        course,
      }),
    [],
  );

  const exportConfirmedScheduleToIcs = useCallback(
    () => exportSessionsToIcs(snapshotRef.current, getNow()),
    [getNow],
  );

  const offlineDraftForSession = useCallback(
    (sessionId: string) =>
      offlineDraftsRef.current.find((d) => d.sessionId === sessionId),
    [],
  );

  const getLatestRevision = useCallback(() => snapshotRef.current.revision, []);
  const getLatestError = useCallback(() => errorRef.current, []);
  const isOfflineNow = useCallback(() => isOfflineRef.current, []);

  const clearError = useCallback(() => {
    setError(null);
    setErrorCode(null);
  }, [setError]);

  const value = useMemo<PlannerContextValue>(
    () => ({
      snapshot,
      preview,
      isPending,
      error,
      errorCode,
      needsReschedule,
      isOfflineSnapshot,
      fetchedAt,
      isApiBacked,
      isDemoMode,
      now,
      hasStartedPlanned,
      invalidPlannedIds,
      shouldShowOnboardingGuide:
        !onboardingFinished && snapshot.sessions.length === 0,
      isOnboardingFinished: onboardingFinished,
      localReminderEnabled: reminderPrefs.enabled,
      localReminderPrefs: reminderPrefs,
      localReminderError: reminderError,
      activeSessionTimer: timerServiceRef.current?.activeTimer ?? null,
      sessionTimerError: timerServiceRef.current?.lastError ?? null,
      focusHistory,
      pacingConfig,
      offlineDrafts,
      pendingOfflineDrafts,
      deadlineCrunch,
      studyInsights,
      whatsappApi,
      taskById,
      sessionById,
      getLatestRevision,
      getLatestError,
      isOfflineNow,
      latestHandoffNoteForTask,
      estimationCalibration,
      exportConfirmedScheduleToIcs,
      offlineDraftForSession,
      fetchSnapshot: (opts) => fetchSnapshotInternal(opts),
      advanceDemoClock,
      clearError,
      saveTask,
      duplicateTask,
      deleteTask,
      saveSubtask,
      deleteSubtask,
      saveWindow,
      copyWeeklyWindows,
      saveActivity,
      activateRestDay,
      deleteWindow,
      generatePreview,
      confirmSchedule,
      recordProgress,
      dismissOnboarding,
      completeOnboarding,
      setPacingConfig,
      setLocalReminderEnabled,
      updateLocalReminderPrefs,
      sessionTimerElapsedSeconds: (id) =>
        timerServiceRef.current?.elapsedSecondsFor(id) ?? 0,
      isTimerActiveForSession: (id) =>
        timerServiceRef.current?.isActiveFor(id) ?? false,
      hasOtherActiveTimer: (id) =>
        timerServiceRef.current?.hasOtherActiveSession(id) ?? false,
      startSessionTimer,
      pauseSessionTimer,
      resumeSessionTimer,
      finishSessionTimer,
      saveOfflineProgressDraft,
      discardOfflineProgressDraft,
      submitOfflineProgressDraft,
      submitAllPendingOfflineDrafts,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      snapshot,
      preview,
      isPending,
      error,
      errorCode,
      needsReschedule,
      isOfflineSnapshot,
      fetchedAt,
      isApiBacked,
      isDemoMode,
      now,
      hasStartedPlanned,
      invalidPlannedIds,
      onboardingFinished,
      reminderPrefs,
      reminderError,
      timerTickVersion,
      focusHistory,
      pacingConfig,
      offlineDrafts,
      pendingOfflineDrafts,
      deadlineCrunch,
      studyInsights,
      whatsappApi,
    ],
  );

  return (
    <PlannerContext.Provider value={value}>{children}</PlannerContext.Provider>
  );
}

export function usePlanner(): PlannerContextValue {
  const ctx = useContext(PlannerContext);
  if (!ctx) {
    throw new Error('usePlanner harus dipanggil di dalam PlannerProvider.');
  }
  return ctx;
}
