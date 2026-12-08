import { SecureStorageLike } from './secureKv';
import { PlannerSnapshot } from '../planner/models';
import { pad2, toWibParts } from '../planner/time';

export const ALLOWED_REMINDER_LEAD_MINUTES = [5, 15, 30, 60] as const;

export interface LocalReminderPrefs {
  readonly enabled: boolean;
  readonly leadMinutes: number;
  readonly quietHoursEnabled: boolean;
  readonly quietStartMinute: number;
  readonly quietEndMinute: number;
}

export const DEFAULT_LOCAL_REMINDER_PREFS: LocalReminderPrefs = {
  enabled: false,
  leadMinutes: 15,
  quietHoursEnabled: false,
  quietStartMinute: 22 * 60, // 22:00 WIB
  quietEndMinute: 6 * 60, // 06:00 WIB
};

export function isInQuietHours(
  prefs: LocalReminderPrefs,
  instantUtc: Date,
): boolean {
  if (
    !prefs.quietHoursEnabled ||
    prefs.quietStartMinute === prefs.quietEndMinute
  ) {
    return false;
  }
  const wib = toWibParts(instantUtc);
  const minuteOfDay = wib.hour * 60 + wib.minute;
  if (prefs.quietStartMinute < prefs.quietEndMinute) {
    return (
      minuteOfDay >= prefs.quietStartMinute &&
      minuteOfDay < prefs.quietEndMinute
    );
  }
  return (
    minuteOfDay >= prefs.quietStartMinute ||
    minuteOfDay < prefs.quietEndMinute
  );
}

export function reminderPrefsFromJson(
  json: Record<string, unknown>,
): LocalReminderPrefs {
  const lead = Number(json.lead_minutes ?? 15);
  const start = Number(json.quiet_start_minute ?? 22 * 60);
  const end = Number(json.quiet_end_minute ?? 6 * 60);
  return {
    enabled: Boolean(json.enabled ?? false),
    leadMinutes: (ALLOWED_REMINDER_LEAD_MINUTES as readonly number[]).includes(
      lead,
    )
      ? lead
      : 15,
    quietHoursEnabled: Boolean(json.quiet_hours_enabled ?? false),
    quietStartMinute: Math.min(1439, Math.max(0, Math.trunc(start))),
    quietEndMinute: Math.min(1439, Math.max(0, Math.trunc(end))),
  };
}

export interface LocalNotificationGateway {
  initialize(onTap: (payload: string | null) => void): Promise<void>;
  requestPermission(): Promise<boolean>;
  scheduleSessionReminder(params: {
    id: string;
    fireAtUtc: Date;
    title: string;
    body: string;
    payload: string;
  }): Promise<void>;
  cancelAll(): Promise<void>;
}

export class NoopNotificationGateway implements LocalNotificationGateway {
  scheduled: {
    id: string;
    fireAtUtc: Date;
    title: string;
    body: string;
    payload: string;
  }[] = [];
  permissionGranted = true;

  async initialize(_onTap: (payload: string | null) => void): Promise<void> {}
  async requestPermission(): Promise<boolean> {
    return this.permissionGranted;
  }
  async scheduleSessionReminder(params: {
    id: string;
    fireAtUtc: Date;
    title: string;
    body: string;
    payload: string;
  }): Promise<void> {
    this.scheduled.push(params);
  }
  async cancelAll(): Promise<void> {
    this.scheduled = [];
  }
}

export const REMINDER_PAYLOAD_PREFIX = 'session:';

export function notificationIdForSession(sessionId: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < sessionId.length; i++) {
    hash ^= sessionId.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) & 0x7fffffff;
  }
  return hash === 0 ? 1 : hash;
}

export function sessionIdFromReminderPayload(
  payload: string | null | undefined,
): string | null {
  if (!payload || !payload.startsWith(REMINDER_PAYLOAD_PREFIX)) return null;
  const id = payload.slice(REMINDER_PAYLOAD_PREFIX.length).trim();
  return id.length === 0 ? null : id;
}

export class LocalSessionReminderService {
  private readonly storage: SecureStorageLike;
  private readonly gateway: LocalNotificationGateway;
  private readonly clock: () => Date;
  private currentPrefs: LocalReminderPrefs = DEFAULT_LOCAL_REMINDER_PREFS;
  private userKey: string | null = null;
  lastError: string | null = null;

  constructor(params: {
    storage: SecureStorageLike;
    gateway: LocalNotificationGateway;
    clock?: () => Date;
  }) {
    this.storage = params.storage;
    this.gateway = params.gateway;
    this.clock = params.clock ?? (() => new Date());
  }

  get isEnabled(): boolean {
    return this.currentPrefs.enabled;
  }

  get prefs(): LocalReminderPrefs {
    return this.currentPrefs;
  }

  private prefsKey(userKey: string): string {
    return `waktutugas.local_reminder_prefs.${userKey}`;
  }

  async initialize(onOpenSession: (sessionId: string) => void): Promise<void> {
    await this.gateway.initialize((payload) => {
      const id = sessionIdFromReminderPayload(payload);
      if (id) onOpenSession(id);
    });
  }

  async loadForUser(userKey: string): Promise<void> {
    this.userKey = userKey;
    this.lastError = null;
    try {
      const raw = await this.storage.getItem(this.prefsKey(userKey));
      if (raw) {
        this.currentPrefs = reminderPrefsFromJson(
          JSON.parse(raw) as Record<string, unknown>,
        );
      } else {
        this.currentPrefs = DEFAULT_LOCAL_REMINDER_PREFS;
      }
    } catch {
      this.currentPrefs = DEFAULT_LOCAL_REMINDER_PREFS;
    }
  }

  private async persistPrefs(
    userKey: string,
    prefs: LocalReminderPrefs,
  ): Promise<void> {
    try {
      await this.storage.setItem(
        this.prefsKey(userKey),
        JSON.stringify({
          enabled: prefs.enabled,
          lead_minutes: prefs.leadMinutes,
          quiet_hours_enabled: prefs.quietHoursEnabled,
          quiet_start_minute: prefs.quietStartMinute,
          quiet_end_minute: prefs.quietEndMinute,
        }),
      );
    } catch {
      // Abaikan kesalahan penulisan non-fatal
    }
  }

  async setEnabled(
    value: boolean,
    params: {
      userKey: string | null;
      snapshot: PlannerSnapshot;
      taskTitleLookup?: (taskId: string) => string;
    },
  ): Promise<boolean> {
    this.lastError = null;
    this.userKey = params.userKey;
    if (!value) {
      this.currentPrefs = { ...this.currentPrefs, enabled: false };
      if (params.userKey) {
        await this.persistPrefs(params.userKey, this.currentPrefs);
      }
      await this.gateway.cancelAll();
      return true;
    }

    const granted = await this.gateway.requestPermission();
    if (!granted) {
      this.currentPrefs = { ...this.currentPrefs, enabled: false };
      if (params.userKey) {
        await this.persistPrefs(params.userKey, this.currentPrefs);
      }
      await this.gateway.cancelAll();
      this.lastError =
        'Izin notifikasi perangkat ditolak. Aktifkan izin notifikasi di pengaturan perangkat.';
      return false;
    }

    this.currentPrefs = { ...this.currentPrefs, enabled: true };
    if (params.userKey) {
      await this.persistPrefs(params.userKey, this.currentPrefs);
    }
    await this.syncSessions(params.snapshot, params.taskTitleLookup);
    return true;
  }

  async updatePrefs(
    nextPrefs: LocalReminderPrefs,
    params: {
      userKey: string | null;
      snapshot: PlannerSnapshot;
      taskTitleLookup?: (taskId: string) => string;
    },
  ): Promise<void> {
    this.userKey = params.userKey;
    this.currentPrefs = nextPrefs;
    if (params.userKey) {
      await this.persistPrefs(params.userKey, nextPrefs);
    }
    await this.syncSessions(params.snapshot, params.taskTitleLookup);
  }

  async syncSessions(
    snapshot: PlannerSnapshot,
    taskTitleLookup?: (taskId: string) => string,
  ): Promise<void> {
    await this.gateway.cancelAll();
    if (!this.currentPrefs.enabled || !this.userKey) return;

    const nowMs = this.clock().getTime();
    const leadMs = this.currentPrefs.leadMinutes * 60 * 1000;
    for (const session of snapshot.sessions) {
      if (session.status !== 'planned') continue;
      const fireAtUtc = new Date(session.startsAt.getTime() - leadMs);
      if (fireAtUtc.getTime() <= nowMs) continue;
      if (isInQuietHours(this.currentPrefs, fireAtUtc)) continue;

      const taskTitle = taskTitleLookup?.(session.taskId) ?? 'Sesi belajar';
      const wib = toWibParts(session.startsAt);
      await this.gateway.scheduleSessionReminder({
        id: String(notificationIdForSession(session.id)),
        fireAtUtc,
        title: `Sesi belajar ${this.currentPrefs.leadMinutes} menit lagi`,
        body: `${taskTitle} dimulai pukul ${pad2(wib.hour)}:${pad2(wib.minute)} WIB.`,
        payload: `${REMINDER_PAYLOAD_PREFIX}${session.id}`,
      });
    }
  }

  async onSignedOutOrSwitched(): Promise<void> {
    this.currentPrefs = DEFAULT_LOCAL_REMINDER_PREFS;
    this.userKey = null;
    this.lastError = null;
    await this.gateway.cancelAll();
  }
}
