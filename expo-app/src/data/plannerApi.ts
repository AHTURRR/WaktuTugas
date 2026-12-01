import {
  FocusMode,
  JsonObject,
  PlannerSnapshot,
  SchedulePreview,
  SessionStatus,
  ValidationFormatError,
  plannerSnapshotFromJson,
} from '../planner/models';

export interface RpcErrorLike {
  message?: string;
  code?: string | null;
  status?: number;
}

export interface RpcResponseLike {
  data: unknown;
  error: RpcErrorLike | null;
}

export interface SupabaseRpcClient {
  rpc(
    fn: string,
    args?: Record<string, unknown>,
  ): PromiseLike<RpcResponseLike>;
}

export class PlannerApiException extends Error {
  readonly code: string;
  readonly field: string | null;
  readonly details: unknown;

  constructor(params: {
    code: string;
    message: string;
    field?: string | null;
    details?: unknown;
  }) {
    super(params.message);
    this.name = 'PlannerApiException';
    this.code = params.code;
    this.field = params.field ?? null;
    this.details = params.details;
  }
}

class RequestTimeoutError extends Error {
  constructor() {
    super('TIMEOUT');
    this.name = 'RequestTimeoutError';
  }
}

function stripPrefix(message: string, prefix: string): string {
  const trimmed = message.trim();
  if (trimmed.startsWith(`${prefix}:`)) {
    return trimmed.slice(prefix.length + 1).trim();
  }
  return trimmed;
}

function inferField(message: string): string | null {
  const lower = message.toLowerCase();
  if (lower.includes('judul')) return 'title';
  if (lower.includes('mata kuliah')) return 'course';
  if (lower.includes('tenggat')) return 'deadline_at';
  if (lower.includes('sisa')) return 'remaining_minutes';
  if (
    lower.includes('weekday') ||
    lower.includes('date') ||
    lower.includes('tanggal')
  ) {
    return 'date';
  }
  if (lower.includes('waktu') || lower.includes('rentang')) {
    return 'time_window';
  }
  if (lower.includes('kegiatan') || lower.includes('label')) {
    return 'activity';
  }
  return null;
}

function parseRevision(res: unknown): number {
  if (typeof res === 'number' && Number.isInteger(res) && res >= 0) {
    return res;
  }
  if (typeof res === 'string' && /^\d+$/.test(res)) {
    return Number(res);
  }
  throw new ValidationFormatError('Revisi server tidak valid.');
}

async function withTimeout<T>(
  promise: PromiseLike<T>,
  ms = 15000,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      Promise.resolve(promise),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new RequestTimeoutError()), ms);
      }),
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

export class PlannerApi {
  private readonly client: SupabaseRpcClient;
  private readonly timeoutMs: number;

  constructor(client: SupabaseRpcClient, timeoutMs = 15000) {
    this.client = client;
    this.timeoutMs = timeoutMs;
  }

  private handleRpcError(err: RpcErrorLike): never {
    const msg = err.message ?? '';
    const code = err.code ?? '';
    const status = err.status;

    if (
      msg.includes('UNAUTHENTICATED') ||
      code === 'P0001' ||
      code === '401' ||
      code === 'PGRST301' ||
      status === 401
    ) {
      throw new PlannerApiException({
        code: 'UNAUTHENTICATED',
        message: 'Sesi kedaluwarsa. Silakan masuk kembali.',
        details: err,
      });
    }
    if (
      msg.includes('FORBIDDEN') ||
      code === '42501' ||
      code === '403' ||
      status === 403 ||
      msg.toLowerCase().includes('permission denied')
    ) {
      throw new PlannerApiException({
        code: 'FORBIDDEN',
        message: 'Akses ditolak untuk operasi ini.',
        details: err,
      });
    }
    if (msg.includes('STALE_REVISION') || code === 'P0002') {
      throw new PlannerApiException({
        code: 'STALE_REVISION',
        message: 'Data telah diperbarui di tempat lain. Silakan muat ulang.',
        details: err,
      });
    }
    if (msg.includes('VALIDATION_ERROR') || code === 'P0003') {
      const clean = stripPrefix(msg, 'VALIDATION_ERROR');
      throw new PlannerApiException({
        code: 'VALIDATION_ERROR',
        message: clean.length === 0 ? 'Data isian tidak valid.' : clean,
        field: inferField(clean),
        details: err,
      });
    }
    if (msg.includes('NOT_FOUND') || code === 'P0004') {
      throw new PlannerApiException({
        code: 'NOT_FOUND',
        message: 'Data tidak ditemukan atau telah dihapus.',
        details: err,
      });
    }
    if (msg.includes('SESSION_ALREADY_CLOSED') || code === 'P0005') {
      throw new PlannerApiException({
        code: 'SESSION_ALREADY_CLOSED',
        message: 'Sesi belajar ini sudah ditutup sebelumnya.',
        details: err,
      });
    }
    throw new PlannerApiException({
      code: code || 'DATABASE_ERROR',
      message: 'Operasi belum berhasil diproses server.',
      details: err,
    });
  }

  private handleThrown(error: unknown): never {
    if (error instanceof PlannerApiException) {
      throw error;
    }
    if (error instanceof RequestTimeoutError) {
      throw new PlannerApiException({
        code: 'TIMEOUT',
        message: 'Permintaan ke server melebihi batas waktu (15 detik).',
        details: error,
      });
    }
    if (
      error instanceof ValidationFormatError ||
      error instanceof SyntaxError ||
      error instanceof TypeError
    ) {
      throw new PlannerApiException({
        code: 'INVALID_RESPONSE',
        message: 'Respons layanan tidak sesuai format yang diharapkan.',
        details: error,
      });
    }
    throw new PlannerApiException({
      code: 'UNKNOWN_ERROR',
      message: 'Tidak dapat terhubung ke layanan. Periksa jaringan Anda.',
      details: error,
    });
  }

  private async invokeRpc(
    fn: string,
    args?: Record<string, unknown>,
  ): Promise<unknown> {
    try {
      const res = await withTimeout(
        args === undefined ? this.client.rpc(fn) : this.client.rpc(fn, args),
        this.timeoutMs,
      );
      if (res.error) {
        this.handleRpcError(res.error);
      }
      return res.data;
    } catch (e) {
      this.handleThrown(e);
    }
  }

  async fetchSnapshot(): Promise<PlannerSnapshot> {
    try {
      const data = await this.invokeRpc('get_planner_snapshot');
      if (data === null || typeof data !== 'object' || Array.isArray(data)) {
        throw new ValidationFormatError('Snapshot bukan objek JSON.');
      }
      return plannerSnapshotFromJson(data as JsonObject);
    } catch (e) {
      this.handleThrown(e);
    }
  }

  async saveTask(params: {
    taskId?: string | null;
    title: string;
    course?: string | null;
    deadlineAt: Date;
    remainingMinutes: number;
    expectedRevision: number;
    focusMode?: FocusMode;
    notes?: string | null;
    referenceUrl?: string | null;
  }): Promise<number> {
    try {
      const res = await this.invokeRpc('save_task', {
        p_task_id: params.taskId ?? null,
        p_title: params.title,
        p_course: params.course ?? null,
        p_deadline_at: params.deadlineAt.toISOString(),
        p_remaining_minutes: params.remainingMinutes,
        p_expected_revision: params.expectedRevision,
        p_focus_mode: params.focusMode ?? 'standard',
        p_notes: params.notes ?? null,
        p_reference_url: params.referenceUrl ?? null,
      });
      return parseRevision(res);
    } catch (e) {
      this.handleThrown(e);
    }
  }

  async deleteTask(params: {
    taskId: string;
    expectedRevision: number;
  }): Promise<number> {
    try {
      const res = await this.invokeRpc('delete_task', {
        p_task_id: params.taskId,
        p_confirm_delete: true,
        p_expected_revision: params.expectedRevision,
      });
      return parseRevision(res);
    } catch (e) {
      this.handleThrown(e);
    }
  }

  async saveSubtask(params: {
    subtaskId?: string | null;
    taskId: string;
    title: string;
    isCompleted: boolean;
    expectedRevision: number;
  }): Promise<number> {
    try {
      const res = await this.invokeRpc('save_subtask', {
        p_subtask_id: params.subtaskId ?? null,
        p_task_id: params.taskId,
        p_title: params.title,
        p_is_completed: params.isCompleted,
        p_expected_revision: params.expectedRevision,
      });
      return parseRevision(res);
    } catch (e) {
      this.handleThrown(e);
    }
  }

  async deleteSubtask(params: {
    subtaskId: string;
    expectedRevision: number;
  }): Promise<number> {
    try {
      const res = await this.invokeRpc('delete_subtask', {
        p_subtask_id: params.subtaskId,
        p_expected_revision: params.expectedRevision,
      });
      return parseRevision(res);
    } catch (e) {
      this.handleThrown(e);
    }
  }

  async saveTimeWindow(params: {
    id?: string | null;
    weekday?: number | null;
    date?: string | null;
    startMinute: number;
    endMinute: number;
    expectedRevision: number;
  }): Promise<number> {
    try {
      const res = await this.invokeRpc('save_time_window', {
        p_id: params.id ?? null,
        p_weekday: params.weekday ?? null,
        p_date: params.date ?? null,
        p_start_minute: params.startMinute,
        p_end_minute: params.endMinute,
        p_expected_revision: params.expectedRevision,
      });
      return parseRevision(res);
    } catch (e) {
      this.handleThrown(e);
    }
  }

  async deleteTimeWindow(params: {
    id: string;
    expectedRevision: number;
  }): Promise<number> {
    try {
      const res = await this.invokeRpc('delete_time_window', {
        p_id: params.id,
        p_expected_revision: params.expectedRevision,
      });
      return parseRevision(res);
    } catch (e) {
      this.handleThrown(e);
    }
  }

  async saveActivity(params: {
    id?: string | null;
    kind: string;
    label: string;
    weekday?: number | null;
    date?: string | null;
    startMinute: number;
    endMinute: number;
    expectedRevision: number;
  }): Promise<number> {
    try {
      const res = await this.invokeRpc('save_activity', {
        p_id: params.id ?? null,
        p_kind: params.kind,
        p_label: params.label,
        p_weekday: params.weekday ?? null,
        p_date: params.date ?? null,
        p_start_minute: params.startMinute,
        p_end_minute: params.endMinute,
        p_expected_revision: params.expectedRevision,
      });
      return parseRevision(res);
    } catch (e) {
      this.handleThrown(e);
    }
  }

  async deleteActivity(params: {
    id: string;
    expectedRevision: number;
  }): Promise<number> {
    try {
      const res = await this.invokeRpc('delete_activity', {
        p_id: params.id,
        p_expected_revision: params.expectedRevision,
      });
      return parseRevision(res);
    } catch (e) {
      this.handleThrown(e);
    }
  }

  async recordProgress(params: {
    sessionId: string;
    status: SessionStatus;
    remainingAfter?: number | null;
    expectedRevision: number;
    handoffNote?: string | null;
    measuredFocusMinutes?: number | null;
  }): Promise<number> {
    try {
      const res = await this.invokeRpc('record_progress', {
        p_session_id: params.sessionId,
        p_status: params.status,
        p_remaining_after: params.remainingAfter ?? null,
        p_expected_revision: params.expectedRevision,
        p_handoff_note: params.handoffNote ?? null,
        p_measured_focus_minutes: params.measuredFocusMinutes ?? null,
      });
      return parseRevision(res);
    } catch (e) {
      this.handleThrown(e);
    }
  }

  async confirmSchedule(preview: SchedulePreview): Promise<number> {
    try {
      const sessionsJson = preview.sessions.map((s) => ({
        task_id: s.taskId,
        starts_at: s.startsAt.toISOString(),
        ends_at: s.endsAt.toISOString(),
      }));
      const res = await this.invokeRpc('confirm_schedule', {
        input_revision: preview.inputRevision,
        window_start: preview.windowStart.toISOString(),
        window_end: preview.windowEnd.toISOString(),
        sessions: sessionsJson,
      });
      return parseRevision(res);
    } catch (e) {
      this.handleThrown(e);
    }
  }
}
