import { SecureStorageLike } from './secureKv';
import {
  FocusHistoryRecord,
  focusHistoryFromJson,
  focusHistoryToJson,
} from '../planner/estimationCalibration';
import { SessionStatus, parseSessionStatus } from '../planner/models';
import { PacingConfig, pacingFromId } from '../planner/schedule';

export interface OfflineProgressDraft {
  readonly sessionId: string;
  readonly status: SessionStatus;
  readonly remainingAfter: number | null;
  readonly handoffNote: string | null;
  readonly measuredFocusMinutes: number | null;
  readonly completedSubtaskIds: readonly string[];
  readonly savedAtUtc: Date;
}

export class UserPreferencesStore {
  private readonly storage: SecureStorageLike;

  constructor(storage: SecureStorageLike) {
    this.storage = storage;
  }

  async isOnboardingFinished(userKey: string): Promise<boolean> {
    try {
      return (
        (await this.storage.getItem(`waktutugas.onboarding.${userKey}`)) ===
        'done'
      );
    } catch {
      return false;
    }
  }

  async markOnboardingFinished(userKey: string): Promise<void> {
    try {
      await this.storage.setItem(`waktutugas.onboarding.${userKey}`, 'done');
    } catch {}
  }

  async readPacingConfig(userKey: string): Promise<PacingConfig | null> {
    try {
      const id = await this.storage.getItem(`waktutugas.pacing.${userKey}`);
      return pacingFromId(id);
    } catch {
      return null;
    }
  }

  async writePacingConfig(
    userKey: string,
    config: PacingConfig | null,
  ): Promise<void> {
    try {
      const key = `waktutugas.pacing.${userKey}`;
      if (!config) {
        await this.storage.removeItem(key);
      } else {
        await this.storage.setItem(key, config.id);
      }
    } catch {}
  }

  async readFocusHistory(userKey: string): Promise<FocusHistoryRecord[]> {
    try {
      const raw = await this.storage.getItem(
        `waktutugas.focus_history.${userKey}`,
      );
      if (!raw) return [];
      const arr = JSON.parse(raw) as unknown[];
      if (!Array.isArray(arr)) return [];
      return arr
        .filter((x): x is Record<string, unknown> => x !== null && typeof x === 'object')
        .map(focusHistoryFromJson);
    } catch {
      return [];
    }
  }

  async writeFocusHistory(
    userKey: string,
    records: readonly FocusHistoryRecord[],
  ): Promise<void> {
    try {
      await this.storage.setItem(
        `waktutugas.focus_history.${userKey}`,
        JSON.stringify(records.map(focusHistoryToJson)),
      );
    } catch {}
  }

  async readOfflineDrafts(userKey: string): Promise<OfflineProgressDraft[]> {
    try {
      const raw = await this.storage.getItem(
        `waktutugas.offline_drafts.${userKey}`,
      );
      if (!raw) return [];
      const arr = JSON.parse(raw) as unknown[];
      if (!Array.isArray(arr)) return [];
      return arr
        .filter((x): x is Record<string, unknown> => x !== null && typeof x === 'object')
        .map((j) => ({
          sessionId: String(j.session_id),
          status: parseSessionStatus(String(j.status)),
          remainingAfter:
            typeof j.remaining_after === 'number' ? j.remaining_after : null,
          handoffNote:
            typeof j.handoff_note === 'string' ? j.handoff_note : null,
          measuredFocusMinutes:
            typeof j.measured_focus_minutes === 'number'
              ? j.measured_focus_minutes
              : null,
          completedSubtaskIds: Array.isArray(j.completed_subtask_ids)
            ? j.completed_subtask_ids.filter(
                (v): v is string => typeof v === 'string',
              )
            : [],
          savedAtUtc: new Date(String(j.saved_at_utc)),
        }));
    } catch {
      return [];
    }
  }

  async writeOfflineDrafts(
    userKey: string,
    drafts: readonly OfflineProgressDraft[],
  ): Promise<void> {
    try {
      const key = `waktutugas.offline_drafts.${userKey}`;
      if (drafts.length === 0) {
        await this.storage.removeItem(key);
      } else {
        await this.storage.setItem(
          key,
          JSON.stringify(
            drafts.map((d) => ({
              session_id: d.sessionId,
              status: d.status,
              remaining_after: d.remainingAfter,
              handoff_note: d.handoffNote,
              measured_focus_minutes: d.measuredFocusMinutes,
              completed_subtask_ids: d.completedSubtaskIds,
              saved_at_utc: d.savedAtUtc.toISOString(),
            })),
          ),
        );
      }
    } catch {}
  }

  async clearOfflineDrafts(userKey: string): Promise<void> {
    try {
      await this.storage.removeItem(`waktutugas.offline_drafts.${userKey}`);
    } catch {}
  }
}
