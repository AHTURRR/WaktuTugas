import { describe, expect, it } from 'vitest';
import { MemorySecureStorage } from '../../src/data/secureKv';
import {
  SecureSessionTimerStorage,
  SessionTimerService,
  computeRhythmPhase,
} from '../../src/data/sessionTimerService';
import {
  DEFAULT_LOCAL_REMINDER_PREFS,
  LocalSessionReminderService,
  NoopNotificationGateway,
  isInQuietHours,
} from '../../src/data/localReminderService';
import { UserPreferencesStore } from '../../src/data/offlineProgressDraftStorage';
import {
  WhatsAppApi,
  WhatsAppApiException,
  mapWhatsAppErrorMessage,
} from '../../src/data/whatsappApi';
import { DEMO_NOW, demoSnapshot } from '../../src/planner/fixtures';
import {
  createPlannerSession,
  createPlannerSnapshot,
} from '../../src/planner/models';
import { PACING_DEEP_90_15 } from '../../src/planner/schedule';

describe('Phase 2 Services: SessionTimerService & Rhythms', () => {
  it('computes Pomodoro 25/5 phases and enforces single active timer across sessions', async () => {
    const phase1 = computeRhythmPhase(10 * 60, 'pomodoro25_5');
    expect(phase1.isBreak).toBe(false);
    expect(phase1.cycleNumber).toBe(1);
    expect(phase1.remainingSeconds).toBe(15 * 60);

    const phaseBreak = computeRhythmPhase(26 * 60, 'pomodoro25_5');
    expect(phaseBreak.isBreak).toBe(true);
    expect(phaseBreak.remainingSeconds).toBe(4 * 60);

    let clockMs = DEMO_NOW.getTime();
    const storage = new SecureSessionTimerStorage(new MemorySecureStorage());
    const service = new SessionTimerService(storage, () => new Date(clockMs));

    const s1 = createPlannerSession({
      id: 's1',
      taskId: 'T01',
      startsAt: DEMO_NOW,
      endsAt: new Date(DEMO_NOW.getTime() + 60 * 60 * 1000),
      status: 'planned',
    });
    const s2 = createPlannerSession({
      id: 's2',
      taskId: 'T02',
      startsAt: DEMO_NOW,
      endsAt: new Date(DEMO_NOW.getTime() + 60 * 60 * 1000),
      status: 'planned',
    });

    expect(await service.start(s1, 'user-1')).toBe(true);
    expect(await service.start(s2, 'user-1')).toBe(false);
    expect(service.lastError).toContain('timer aktif');

    clockMs += 120 * 1000;
    expect(service.elapsedSecondsFor('s1')).toBe(120);
    await service.pause('s1');
    clockMs += 300 * 1000;
    expect(service.elapsedSecondsFor('s1')).toBe(120);

    await service.resume('s1');
    clockMs += 30 * 1000;
    const finished = await service.finishAndPause('s1');
    expect(finished).toBe(150);
  });
});

describe('Phase 2 Services: LocalSessionReminderService & Quiet Hours', () => {
  it('respects custom lead minutes and skips notifications falling in midnight-crossing quiet hours', async () => {
    const gateway = new NoopNotificationGateway();
    const service = new LocalSessionReminderService({
      storage: new MemorySecureStorage(),
      gateway,
      clock: () => DEMO_NOW,
    });

    const base = demoSnapshot();
    const snap = createPlannerSnapshot({
      ...base,
      sessions: [
        // 19:00 WIB -> 30m lead = 18:30 WIB (outside quiet hours 22:00-06:00)
        createPlannerSession({
          id: 'ses-evening',
          taskId: 'T01',
          startsAt: new Date(Date.UTC(2026, 10, 9, 12, 0)),
          endsAt: new Date(Date.UTC(2026, 10, 9, 13, 0)),
          status: 'planned',
        }),
        // 23:00 WIB -> 30m lead = 22:30 WIB (INSIDE quiet hours -> skipped!)
        createPlannerSession({
          id: 'ses-late',
          taskId: 'T02',
          startsAt: new Date(Date.UTC(2026, 10, 9, 16, 0)),
          endsAt: new Date(Date.UTC(2026, 10, 9, 17, 0)),
          status: 'planned',
        }),
      ],
    });

    const enabled = await service.setEnabled(true, {
      userKey: 'u1',
      snapshot: snap,
    });
    expect(enabled).toBe(true);
    expect(gateway.scheduled).toHaveLength(2);

    const quietPrefs = {
      ...DEFAULT_LOCAL_REMINDER_PREFS,
      enabled: true,
      leadMinutes: 30,
      quietHoursEnabled: true,
      quietStartMinute: 22 * 60,
      quietEndMinute: 6 * 60,
    };
    expect(isInQuietHours(quietPrefs, new Date(Date.UTC(2026, 10, 9, 15, 30)))).toBe(true);
    expect(isInQuietHours(quietPrefs, new Date(Date.UTC(2026, 10, 9, 11, 30)))).toBe(false);

    await service.updatePrefs(quietPrefs, { userKey: 'u1', snapshot: snap });
    expect(gateway.scheduled).toHaveLength(1);
    expect(gateway.scheduled[0].payload).toBe('session:ses-evening');
    expect(gateway.scheduled[0].title).toContain('30 menit lagi');
  });
});

describe('Phase 2 Services: UserPreferencesStore & WhatsAppApi', () => {
  it('isolates offline drafts, pacing preferences, and onboarding per user', async () => {
    const store = new UserPreferencesStore(new MemorySecureStorage());
    await store.writePacingConfig('uA', PACING_DEEP_90_15);
    await store.writeOfflineDrafts('uA', [
      {
        sessionId: 's1',
        status: 'completed',
        remainingAfter: 60,
        handoffNote: 'Lanjut bab 3',
        measuredFocusMinutes: 45,
        completedSubtaskIds: ['sub-1'],
        savedAtUtc: DEMO_NOW,
      },
    ]);

    expect((await store.readPacingConfig('uA'))?.id).toBe('90_15');
    expect(await store.readPacingConfig('uB')).toBeNull();
    expect(await store.readOfflineDrafts('uA')).toHaveLength(1);
    expect(await store.readOfflineDrafts('uB')).toHaveLength(0);

    await store.clearOfflineDrafts('uA');
    expect(await store.readOfflineDrafts('uA')).toHaveLength(0);

    expect(await store.isOnboardingFinished('uA')).toBe(false);
    await store.markOnboardingFinished('uA');
    expect(await store.isOnboardingFinished('uA')).toBe(true);
    expect(await store.isOnboardingFinished('uB')).toBe(false);
  });

  it('invokes whatsapp-settings edge function and maps error codes cleanly', async () => {
    const api = new WhatsAppApi({
      functions: {
        async invoke(_name, opts) {
          if (opts?.body?.action === 'request_code') {
            return {
              data: null,
              error: {
                context: {
                  status: 400,
                  json: async () => ({
                    error: 'invalid_phone',
                    phone: null,
                    verified: false,
                    enabled: false,
                    awaiting_code: false,
                  }),
                },
              },
            };
          }
          return {
            data: {
              phone: '+628123456789',
              verified: true,
              enabled: true,
              awaiting_code: false,
            },
            error: null,
          };
        },
      },
    });

    const status = await api.update('status');
    expect(status.verified).toBe(true);
    expect(status.phone).toBe('+628123456789');

    await expect(
      api.update('request_code', { phone: '123' }),
    ).rejects.toSatisfy(
      (e: unknown) =>
        e instanceof WhatsAppApiException &&
        e.code === 'invalid_phone' &&
        mapWhatsAppErrorMessage(e.code).includes('08'),
    );
  });
});
