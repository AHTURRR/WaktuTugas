import { SecureStorageLike } from './secureKv';
import { PlannerSession, PlannerSnapshot } from '../planner/models';

export type TimerRhythmId = 'free' | 'pomodoro25_5' | 'deep50_10';

export interface TimerRhythm {
  readonly id: TimerRhythmId;
  readonly label: string;
  readonly workMinutes: number;
  readonly breakMinutes: number;
}

export const TIMER_RHYTHMS: Record<TimerRhythmId, TimerRhythm> = {
  free: { id: 'free', label: 'Bebas', workMinutes: 0, breakMinutes: 0 },
  pomodoro25_5: {
    id: 'pomodoro25_5',
    label: 'Pomodoro 25/5',
    workMinutes: 25,
    breakMinutes: 5,
  },
  deep50_10: {
    id: 'deep50_10',
    label: 'Fokus 50/10',
    workMinutes: 50,
    breakMinutes: 10,
  },
};

export interface TimerPhaseStatus {
  readonly rhythm: TimerRhythm;
  readonly isBreak: boolean;
  readonly cycleNumber: number;
  readonly remainingSeconds: number;
  readonly phaseProgress: number;
  readonly phaseLabel: string;
}

export function computeRhythmPhase(
  elapsedSeconds: number,
  rhythmId: TimerRhythmId,
): TimerPhaseStatus {
  const rhythm = TIMER_RHYTHMS[rhythmId];
  if (rhythm.id === 'free') {
    return {
      rhythm,
      isBreak: false,
      cycleNumber: 1,
      remainingSeconds: 0,
      phaseProgress: 0,
      phaseLabel: 'Fokus bebas',
    };
  }
  const totalSeconds = Math.max(0, Math.trunc(elapsedSeconds));
  const workSec = rhythm.workMinutes * 60;
  const breakSec = rhythm.breakMinutes * 60;
  const cycleSec = workSec + breakSec;
  const cycleIndex = Math.floor(totalSeconds / cycleSec);
  const offset = totalSeconds % cycleSec;
  const inBreak = offset >= workSec;
  const phaseDuration = inBreak ? breakSec : workSec;
  const phaseElapsed = inBreak ? offset - workSec : offset;
  const remaining = Math.max(0, phaseDuration - phaseElapsed);
  const cycleNumber = cycleIndex + 1;
  return {
    rhythm,
    isBreak: inBreak,
    cycleNumber,
    remainingSeconds: remaining,
    phaseProgress:
      phaseDuration === 0
        ? 0
        : Math.min(1, Math.max(0, phaseElapsed / phaseDuration)),
    phaseLabel: inBreak
      ? `Istirahat sejenak · Siklus #${cycleNumber}`
      : `Fase fokus · Siklus #${cycleNumber}`,
  };
}

export interface SessionTimerState {
  readonly sessionId: string;
  readonly taskId: string;
  readonly isRunning: boolean;
  readonly accumulatedSeconds: number;
  readonly startedAtUtc: Date | null;
}

export function elapsedSecondsAt(state: SessionTimerState, now: Date): number {
  const base = Math.max(0, state.accumulatedSeconds);
  if (!state.isRunning || !state.startedAtUtc) return base;
  const delta = Math.max(
    0,
    Math.floor((now.getTime() - state.startedAtUtc.getTime()) / 1000),
  );
  return base + delta;
}

export function formatTimerClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.trunc(totalSeconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  if (h > 0) return `${String(h).padStart(2, '0')}:${mm}:${ss}`;
  return `${mm}:${ss}`;
}

export function formatFocusDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.trunc(totalSeconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  if (m === 0) return `${s} detik`;
  if (s === 0) return `${m} menit`;
  return `${m} menit ${s} detik`;
}

export interface SessionTimerStorage {
  read(userKey: string): Promise<SessionTimerState | null>;
  write(userKey: string, state: SessionTimerState | null): Promise<void>;
}

export class SecureSessionTimerStorage implements SessionTimerStorage {
  private readonly storage: SecureStorageLike;
  constructor(storage: SecureStorageLike) {
    this.storage = storage;
  }

  private key(userKey: string): string {
    return `waktutugas.session_timer.${userKey}`;
  }

  async read(userKey: string): Promise<SessionTimerState | null> {
    try {
      const raw = await this.storage.getItem(this.key(userKey));
      if (!raw) return null;
      const json = JSON.parse(raw) as Record<string, unknown>;
      return {
        sessionId: String(json.session_id),
        taskId: String(json.task_id),
        isRunning: Boolean(json.is_running),
        accumulatedSeconds: Number(json.accumulated_seconds ?? 0),
        startedAtUtc:
          typeof json.started_at_utc === 'string'
            ? new Date(json.started_at_utc)
            : null,
      };
    } catch {
      return null;
    }
  }

  async write(userKey: string, state: SessionTimerState | null): Promise<void> {
    try {
      if (!state) {
        await this.storage.removeItem(this.key(userKey));
      } else {
        await this.storage.setItem(
          this.key(userKey),
          JSON.stringify({
            session_id: state.sessionId,
            task_id: state.taskId,
            is_running: state.isRunning,
            accumulated_seconds: state.accumulatedSeconds,
            started_at_utc: state.startedAtUtc
              ? state.startedAtUtc.toISOString()
              : null,
          }),
        );
      }
    } catch {
      // Abaikan kegagalan I/O non-kritikal
    }
  }
}

export class SessionTimerService {
  private readonly storage: SessionTimerStorage;
  private readonly clock: () => Date;
  private active: SessionTimerState | null = null;
  private userKey: string | null = null;
  private busy = false;
  private stateVersion = 0;
  lastError: string | null = null;

  constructor(storage: SessionTimerStorage, clock: () => Date = () => new Date()) {
    this.storage = storage;
    this.clock = clock;
  }

  get activeTimer(): SessionTimerState | null {
    return this.active;
  }

  isActiveFor(sessionId: string): boolean {
    return this.active?.sessionId === sessionId;
  }

  hasOtherActiveSession(sessionId: string): boolean {
    return this.active !== null && this.active.sessionId !== sessionId;
  }

  elapsedSecondsFor(sessionId: string): number {
    if (!this.active || this.active.sessionId !== sessionId) return 0;
    return elapsedSecondsAt(this.active, this.clock());
  }

  async loadForUser(userKey: string, snapshot: PlannerSnapshot): Promise<void> {
    this.userKey = userKey;
    this.lastError = null;
    const versionAtStart = this.stateVersion;
    const loaded = await this.storage.read(userKey);
    if (this.stateVersion !== versionAtStart || this.userKey !== userKey) return;
    this.active = loaded;
    await this.reconcileWithSnapshot(snapshot);
  }

  async reconcileWithSnapshot(snapshot: PlannerSnapshot): Promise<void> {
    if (!this.active) return;
    const match = snapshot.sessions.find((s) => s.id === this.active!.sessionId);
    if (!match || match.status !== 'planned') {
      this.active = null;
      if (this.userKey) {
        await this.storage.write(this.userKey, null);
      }
    }
  }

  async start(session: PlannerSession, userKey: string): Promise<boolean> {
    if (this.busy) return false;
    this.busy = true;
    try {
      this.userKey = userKey;
      this.lastError = null;
      if (this.active && this.active.sessionId !== session.id) {
        this.lastError =
          'Sudah ada timer aktif pada sesi lain. Selesaikan atau hentikan timer tersebut terlebih dahulu.';
        return false;
      }
      if (this.active && this.active.sessionId === session.id) {
        if (this.active.isRunning) return true;
        return this.resumeInternal();
      }
      this.stateVersion++;
      this.active = {
        sessionId: session.id,
        taskId: session.taskId,
        isRunning: true,
        accumulatedSeconds: 0,
        startedAtUtc: new Date(this.clock().getTime()),
      };
      await this.storage.write(userKey, this.active);
      return true;
    } finally {
      this.busy = false;
    }
  }

  async pause(sessionId: string): Promise<boolean> {
    if (this.busy) return false;
    this.busy = true;
    try {
      if (
        !this.active ||
        this.active.sessionId !== sessionId ||
        !this.active.isRunning
      ) {
        return false;
      }
      const totalSeconds = elapsedSecondsAt(this.active, this.clock());
      this.active = {
        sessionId: this.active.sessionId,
        taskId: this.active.taskId,
        isRunning: false,
        accumulatedSeconds: totalSeconds,
        startedAtUtc: null,
      };
      if (this.userKey) {
        await this.storage.write(this.userKey, this.active);
      }
      return true;
    } finally {
      this.busy = false;
    }
  }

  async resume(sessionId: string): Promise<boolean> {
    if (this.busy) return false;
    this.busy = true;
    try {
      if (
        !this.active ||
        this.active.sessionId !== sessionId ||
        this.active.isRunning
      ) {
        return false;
      }
      return this.resumeInternal();
    } finally {
      this.busy = false;
    }
  }

  private async resumeInternal(): Promise<boolean> {
    if (!this.active) return false;
    this.active = {
      sessionId: this.active.sessionId,
      taskId: this.active.taskId,
      isRunning: true,
      accumulatedSeconds: this.active.accumulatedSeconds,
      startedAtUtc: new Date(this.clock().getTime()),
    };
    if (this.userKey) {
      await this.storage.write(this.userKey, this.active);
    }
    return true;
  }

  async finishAndPause(sessionId: string): Promise<number> {
    if (!this.active || this.active.sessionId !== sessionId) return 0;
    if (this.active.isRunning) {
      await this.pause(sessionId);
    }
    return this.elapsedSecondsFor(sessionId);
  }

  async clearActive(): Promise<void> {
    this.stateVersion++;
    this.active = null;
    this.lastError = null;
    if (this.userKey) {
      await this.storage.write(this.userKey, null);
    }
  }

  resetMemoryOnSignOut(): void {
    this.stateVersion++;
    this.active = null;
    this.userKey = null;
    this.lastError = null;
  }
}
