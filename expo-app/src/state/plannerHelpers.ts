import type { IcsImportCandidate } from '../planner/icsImport';
import {
  addDaysToDateKey,
  dayMonthLabel,
  wibDateKey,
} from '../planner/time';

export type NotificationRouteDecision =
  | { kind: 'wait' }
  | { kind: 'drop' }
  | { kind: 'navigate'; sessionId: string };

/**
 * Menentukan apakah tap notifikasi lokal boleh membuka detail sesi.
 * Menjamin keamanan: tidak pernah membuka sesi saat signed-out atau sesi tidak ada,
 * dan menunggu saat restorasi auth / pemuatan snapshot awal masih berjalan.
 */
export function resolveNotificationRoute(params: {
  pendingSessionId: string | null;
  restoring: boolean;
  signedIn: boolean;
  snapshotReady: boolean;
  hasSession: boolean;
}): NotificationRouteDecision {
  const { pendingSessionId, restoring, signedIn, snapshotReady, hasSession } =
    params;
  if (!pendingSessionId) return { kind: 'drop' };
  if (restoring) return { kind: 'wait' };
  if (!signedIn) return { kind: 'drop' };
  if (hasSession) {
    return { kind: 'navigate', sessionId: pendingSessionId };
  }
  if (!snapshotReady) return { kind: 'wait' };
  return { kind: 'drop' };
}

/**
 * Saran sisa menit proporsional berdasarkan subtugas target yang baru diselesaikan
 * (sesuai rumus Flutter `session_screen.dart` L922–929).
 */
export function computeProportionalRemainingMinutes(params: {
  remainingMinutes: number;
  incompleteCount: number;
  newlyDoneCount: number;
}): number | null {
  const { remainingMinutes, incompleteCount, newlyDoneCount } = params;
  if (incompleteCount <= 0 || newlyDoneCount <= 0) return null;
  const clampedDone = Math.min(incompleteCount, newlyDoneCount);
  return Math.max(
    0,
    Math.round((remainingMinutes * (incompleteCount - clampedDone)) / incompleteCount),
  );
}

export interface RelativeDeadlineBadge {
  readonly label: string;
  readonly tone: 'warning' | 'info' | 'neutral';
  readonly icon: 'clock' | 'calendar';
}

/**
 * Badge tenggat relatif untuk kartu Tenggat Terdekat di Ringkasan (WIB).
 */
export function computeRelativeDeadlineBadge(
  deadlineAt: Date,
  now: Date,
): RelativeDeadlineBadge {
  const todayKey = wibDateKey(now);
  const tomorrowKey = addDaysToDateKey(todayKey, 1);
  const deadlineKey = wibDateKey(deadlineAt);

  if (deadlineKey === todayKey) {
    return { label: 'Hari ini', tone: 'warning', icon: 'clock' };
  }
  if (deadlineKey === tomorrowKey) {
    return { label: 'Besok', tone: 'info', icon: 'calendar' };
  }
  const hoursLeft = Math.floor(
    (deadlineAt.getTime() - now.getTime()) / (60 * 60 * 1000),
  );
  if (hoursLeft >= 0 && hoursLeft <= 48) {
    return { label: `${hoursLeft} jam lagi`, tone: 'info', icon: 'clock' };
  }
  return {
    label: dayMonthLabel(deadlineAt),
    tone: 'neutral',
    icon: 'calendar',
  };
}

/**
 * Menandai kandidat `.ics` yang baru berhasil disimpan sebagai duplikat
 * dan menghapusnya dari pilihan agar tidak terimpor ulang secara tidak sengaja.
 */
export function markImportedCandidatesAsDuplicate(
  candidates: readonly IcsImportCandidate[],
  savedIndices: ReadonlySet<number>,
  previousSelected: ReadonlySet<number>,
): {
  candidates: IcsImportCandidate[];
  selectedIndices: Set<number>;
} {
  const nextCandidates = candidates.map((cand, idx) =>
    savedIndices.has(idx) ? { ...cand, isDuplicate: true } : cand,
  );
  const nextSelected = new Set<number>();
  for (const idx of previousSelected) {
    if (!savedIndices.has(idx) && !nextCandidates[idx]?.isDuplicate) {
      nextSelected.add(idx);
    }
  }
  return { candidates: nextCandidates, selectedIndices: nextSelected };
}
