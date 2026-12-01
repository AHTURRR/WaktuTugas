import {
  MINUTE_MS,
  WEEKDAYS_ID,
  shortDateLabel,
  timeLabel,
} from './time';

export type JsonObject = Record<string, unknown>;

export class ValidationFormatError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationFormatError';
  }
}

export function requireCondition(condition: boolean, message: string): void {
  if (!condition) {
    throw new ValidationFormatError(message);
  }
}

export function textField(json: JsonObject, key: string): string {
  const value = json[key];
  requireCondition(typeof value === 'string', `${key} harus teks.`);
  return value as string;
}

export function intField(json: JsonObject, key: string): number {
  const value = json[key];
  requireCondition(
    typeof value === 'number' && Number.isInteger(value),
    `${key} harus bilangan bulat.`,
  );
  return value as number;
}

export function validateDateString(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  requireCondition(match !== null, 'Tanggal tidak valid.');
  const year = Number(match![1]);
  const month = Number(match![2]);
  const day = Number(match![3]);
  const dt = new Date(Date.UTC(year, month - 1, day));
  requireCondition(
    dt.getUTCFullYear() === year &&
      dt.getUTCMonth() === month - 1 &&
      dt.getUTCDate() === day,
    'Tanggal tidak valid.',
  );
  return value;
}

export function parseInstant(json: JsonObject, key: string): Date {
  const value = textField(json, key);
  const match =
    /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,6})?(Z|[+-](\d{2}):(\d{2}))$/.exec(
      value,
    );
  requireCondition(
    match !== null,
    `${key} harus timestamp ISO dengan zona waktu.`,
  );
  validateDateString(match![1]);
  const hour = Number(match![2]);
  const minute = Number(match![3]);
  const second = Number(match![4]);
  const tzHour = match![6] !== undefined ? Number(match![6]) : null;
  const tzMinute = match![7] !== undefined ? Number(match![7]) : null;
  requireCondition(
    hour < 24 &&
      minute < 60 &&
      second < 60 &&
      (tzHour === null || (tzHour < 24 && tzMinute! < 60)),
    `${key} memuat jam tidak valid.`,
  );
  const parsed = new Date(value);
  requireCondition(!Number.isNaN(parsed.getTime()), `${key} tidak valid.`);
  return parsed;
}

function parseJsonList<T>(
  json: JsonObject,
  key: string,
  parser: (item: JsonObject) => T,
): T[] {
  const value = json[key];
  requireCondition(Array.isArray(value), `${key} harus daftar.`);
  return (value as unknown[]).map((item) => {
    requireCondition(
      item !== null && typeof item === 'object' && !Array.isArray(item),
      `${key} memuat data tidak valid.`,
    );
    return parser(item as JsonObject);
  });
}

export type FocusMode = 'standard' | 'deep' | 'light';

export const FOCUS_MODE_META: Record<
  FocusMode,
  { label: string; minSlotMinutes: number }
> = {
  standard: { label: 'Standar', minSlotMinutes: 1 },
  deep: { label: 'Fokus mendalam (≥ 45 mnt)', minSlotMinutes: 45 },
  light: { label: 'Cicilan ringan (15–30 mnt)', minSlotMinutes: 1 },
};

export const FOCUS_MODES: readonly FocusMode[] = ['standard', 'deep', 'light'];

export function parseFocusMode(value: string): FocusMode {
  requireCondition(
    value === 'standard' || value === 'deep' || value === 'light',
    `Status tidak dikenal: ${value}`,
  );
  return value as FocusMode;
}

export interface Subtask {
  readonly id: string;
  readonly taskId: string;
  readonly title: string;
  readonly isCompleted: boolean;
}

export function createSubtask(input: {
  id: string;
  taskId: string;
  title: string;
  isCompleted?: boolean;
}): Subtask {
  const title = input.title.trim();
  requireCondition(
    input.id.length > 0 &&
      input.taskId.length > 0 &&
      title.length > 0 &&
      title.length <= 120,
    'Nama subtugas wajib diisi, maksimal 120 karakter.',
  );
  return Object.freeze({
    id: input.id,
    taskId: input.taskId,
    title,
    isCompleted: input.isCompleted ?? false,
  });
}

export function subtaskFromJson(j: JsonObject): Subtask {
  requireCondition(
    typeof j.is_completed === 'boolean',
    'is_completed harus boolean.',
  );
  return createSubtask({
    id: textField(j, 'id'),
    taskId: textField(j, 'task_id'),
    title: textField(j, 'title'),
    isCompleted: j.is_completed as boolean,
  });
}

export function subtaskToJson(s: Subtask): JsonObject {
  return {
    id: s.id,
    task_id: s.taskId,
    title: s.title,
    is_completed: s.isCompleted,
  };
}

export interface Task {
  readonly id: string;
  readonly title: string;
  readonly course: string | null;
  readonly deadlineAt: Date;
  readonly remainingMinutes: number;
  readonly createdAt: Date;
  readonly subtasks: readonly Subtask[];
  readonly focusMode: FocusMode;
  readonly notes: string | null;
  readonly referenceUrl: string | null;
}

export function createTask(input: {
  id: string;
  title: string;
  course?: string | null;
  deadlineAt: Date;
  remainingMinutes: number;
  createdAt: Date;
  subtasks?: readonly Subtask[];
  focusMode?: FocusMode;
  notes?: string | null;
  referenceUrl?: string | null;
}): Task {
  const title = input.title.trim();
  const course =
    input.course == null || input.course.trim() === ''
      ? null
      : input.course.trim();
  const notes =
    input.notes == null || input.notes.trim() === ''
      ? null
      : input.notes.trim();
  const referenceUrl =
    input.referenceUrl == null || input.referenceUrl.trim() === ''
      ? null
      : input.referenceUrl.trim();
  const subtasks = Object.freeze([...(input.subtasks ?? [])]);
  const focusMode = input.focusMode ?? 'standard';

  requireCondition(
    input.id.length > 0 && title.length > 0 && title.length <= 120,
    'Nama tugas wajib diisi, maksimal 120 karakter.',
  );
  requireCondition(
    course === null || course.length <= 100,
    'Mata kuliah maksimal 100 karakter.',
  );
  requireCondition(
    notes === null || notes.length <= 1000,
    'Catatan tugas maksimal 1000 karakter.',
  );
  requireCondition(
    referenceUrl === null ||
      (referenceUrl.length <= 500 && /^https?:\/\//i.test(referenceUrl)),
    'Tautan referensi harus diawali http:// atau https:// (maks 500 karakter).',
  );
  requireCondition(
    Number.isInteger(input.remainingMinutes) && input.remainingMinutes >= 0,
    'Sisa menit tidak boleh negatif.',
  );
  requireCondition(
    subtasks.every((s) => s.taskId === input.id),
    'Subtugas harus merujuk ke tugas induk yang sama.',
  );
  const subIds = new Set(subtasks.map((s) => s.id));
  requireCondition(subIds.size === subtasks.length, 'ID subtugas duplikat.');

  return Object.freeze({
    id: input.id,
    title,
    course,
    deadlineAt: new Date(input.deadlineAt.getTime()),
    remainingMinutes: input.remainingMinutes,
    createdAt: new Date(input.createdAt.getTime()),
    subtasks,
    focusMode,
    notes,
    referenceUrl,
  });
}

export function completedSubtasksCount(task: Task): number {
  return task.subtasks.filter((s) => s.isCompleted).length;
}

export function subtaskProgressLabel(task: Task): string {
  return `${completedSubtasksCount(task)} dari ${task.subtasks.length} selesai`;
}

export function taskFromJson(j: JsonObject): Task {
  requireCondition(
    j.course == null || typeof j.course === 'string',
    'Mata kuliah harus teks.',
  );
  requireCondition(
    j.notes == null || typeof j.notes === 'string',
    'Catatan tugas harus teks.',
  );
  requireCondition(
    j.reference_url == null || typeof j.reference_url === 'string',
    'Tautan referensi harus teks.',
  );
  return createTask({
    id: textField(j, 'id'),
    title: textField(j, 'title'),
    course: (j.course as string | null | undefined) ?? null,
    deadlineAt: parseInstant(j, 'deadline_at'),
    remainingMinutes: intField(j, 'remaining_minutes'),
    createdAt: parseInstant(j, 'created_at'),
    subtasks:
      j.subtasks == null ? [] : parseJsonList(j, 'subtasks', subtaskFromJson),
    focusMode:
      j.focus_mode == null
        ? 'standard'
        : parseFocusMode(textField(j, 'focus_mode')),
    notes: (j.notes as string | null | undefined) ?? null,
    referenceUrl: (j.reference_url as string | null | undefined) ?? null,
  });
}

export function taskToJson(t: Task): JsonObject {
  const out: JsonObject = {
    id: t.id,
    title: t.title,
    course: t.course,
    deadline_at: t.deadlineAt.toISOString(),
    remaining_minutes: t.remainingMinutes,
    created_at: t.createdAt.toISOString(),
    subtasks: t.subtasks.map(subtaskToJson),
  };
  if (t.focusMode !== 'standard') out.focus_mode = t.focusMode;
  if (t.notes !== null) out.notes = t.notes;
  if (t.referenceUrl !== null) out.reference_url = t.referenceUrl;
  return out;
}

export interface TimeWindow {
  readonly id: string;
  readonly weekday: number | null;
  readonly date: string | null;
  readonly startMinute: number;
  readonly endMinute: number;
}

export function createTimeWindow(input: {
  id: string;
  weekday?: number | null;
  date?: string | null;
  startMinute: number;
  endMinute: number;
}): TimeWindow {
  const weekday = input.weekday ?? null;
  const date = input.date ?? null;
  requireCondition(input.id.length > 0, 'ID tidak boleh kosong.');
  requireCondition(
    (weekday === null) !== (date === null),
    'Pilih tepat satu hari mingguan atau tanggal.',
  );
  requireCondition(
    weekday === null ||
      (Number.isInteger(weekday) && weekday >= 1 && weekday <= 7),
    'Hari harus 1–7.',
  );
  if (date !== null) validateDateString(date);
  requireCondition(
    Number.isInteger(input.startMinute) &&
      Number.isInteger(input.endMinute) &&
      input.startMinute >= 0 &&
      input.startMinute < 1440 &&
      input.endMinute <= 1440 &&
      input.endMinute > input.startMinute,
    'Jam selesai harus setelah mulai, dalam satu hari.',
  );
  return Object.freeze({
    id: input.id,
    weekday,
    date,
    startMinute: input.startMinute,
    endMinute: input.endMinute,
  });
}

export function timeWindowFromJson(j: JsonObject): TimeWindow {
  requireCondition(
    j.weekday == null ||
      (typeof j.weekday === 'number' && Number.isInteger(j.weekday)),
    'Hari harus bilangan bulat.',
  );
  requireCondition(
    j.date == null || typeof j.date === 'string',
    'Tanggal harus teks.',
  );
  return createTimeWindow({
    id: textField(j, 'id'),
    weekday: (j.weekday as number | null | undefined) ?? null,
    date: (j.date as string | null | undefined) ?? null,
    startMinute: intField(j, 'start_minute'),
    endMinute: intField(j, 'end_minute'),
  });
}

export function timeWindowToJson(w: TimeWindow): JsonObject {
  return {
    id: w.id,
    weekday: w.weekday,
    date: w.date,
    start_minute: w.startMinute,
    end_minute: w.endMinute,
  };
}

export function windowLabel(w: TimeWindow): string {
  const dayPart =
    w.weekday == null ? shortDateLabel(w.date!) : WEEKDAYS_ID[w.weekday - 1];
  return `${dayPart} • ${timeLabel(w.startMinute)}–${timeLabel(w.endMinute)} WIB`;
}

export type ActivityKind = 'routine' | 'event' | 'blocked';

export interface Activity extends TimeWindow {
  readonly kind: ActivityKind;
  readonly label: string;
}

export function parseActivityKind(value: string): ActivityKind {
  requireCondition(
    value === 'routine' || value === 'event' || value === 'blocked',
    `Status tidak dikenal: ${value}`,
  );
  return value as ActivityKind;
}

export function createActivity(input: {
  id: string;
  weekday?: number | null;
  date?: string | null;
  startMinute: number;
  endMinute: number;
  kind: ActivityKind;
  label: string;
}): Activity {
  const base = createTimeWindow(input);
  requireCondition(input.label.length <= 120, 'Label maksimal 120 karakter.');
  requireCondition(
    input.kind === 'routine' ? base.weekday !== null : base.date !== null,
    'Kegiatan rutin memakai hari; kegiatan sekali/penutupan memakai tanggal.',
  );
  return Object.freeze({
    ...base,
    kind: input.kind,
    label: input.label,
  });
}

export function activityFromJson(j: JsonObject): Activity {
  const base = timeWindowFromJson(j);
  return createActivity({
    id: base.id,
    weekday: base.weekday,
    date: base.date,
    startMinute: base.startMinute,
    endMinute: base.endMinute,
    kind: parseActivityKind(textField(j, 'kind')),
    label: textField(j, 'label'),
  });
}

export function activityToJson(a: Activity): JsonObject {
  return {
    ...timeWindowToJson(a),
    kind: a.kind,
    label: a.label,
  };
}

export interface TimeInterval {
  readonly start: Date;
  readonly end: Date;
  readonly minutes: number;
}

export function createInterval(start: Date, end: Date): TimeInterval {
  requireCondition(
    end.getTime() > start.getTime(),
    'Rentang harus berdurasi positif.',
  );
  return Object.freeze({
    start: new Date(start.getTime()),
    end: new Date(end.getTime()),
    minutes: Math.trunc((end.getTime() - start.getTime()) / MINUTE_MS),
  });
}

export type SessionStatus = 'planned' | 'completed' | 'missed' | 'cancelled';

export function parseSessionStatus(value: string): SessionStatus {
  requireCondition(
    value === 'planned' ||
      value === 'completed' ||
      value === 'missed' ||
      value === 'cancelled',
    `Status tidak dikenal: ${value}`,
  );
  return value as SessionStatus;
}

export function statusLabel(s: SessionStatus): string {
  switch (s) {
    case 'planned':
      return 'Direncanakan';
    case 'completed':
      return 'Selesai';
    case 'missed':
      return 'Terlewat';
    case 'cancelled':
      return 'Dibatalkan';
  }
}

export interface ProposedSession {
  readonly taskId: string;
  readonly startsAt: Date;
  readonly endsAt: Date;
}

export function createProposedSession(input: {
  taskId: string;
  startsAt: Date;
  endsAt: Date;
}): ProposedSession {
  const diff = input.endsAt.getTime() - input.startsAt.getTime();
  requireCondition(
    input.taskId.length > 0 && diff > 0 && diff % MINUTE_MS === 0,
    'Sesi harus berdurasi menit positif.',
  );
  return Object.freeze({
    taskId: input.taskId,
    startsAt: new Date(input.startsAt.getTime()),
    endsAt: new Date(input.endsAt.getTime()),
  });
}

export function proposedSessionFromJson(j: JsonObject): ProposedSession {
  return createProposedSession({
    taskId: textField(j, 'task_id'),
    startsAt: parseInstant(j, 'starts_at'),
    endsAt: parseInstant(j, 'ends_at'),
  });
}

export function proposedSessionToJson(s: ProposedSession): JsonObject {
  return {
    task_id: s.taskId,
    starts_at: s.startsAt.toISOString(),
    ends_at: s.endsAt.toISOString(),
  };
}

export interface PlannerSession extends ProposedSession {
  readonly id: string;
  readonly status: SessionStatus;
  readonly remainingAfter: number | null;
  readonly closedAt: Date | null;
  readonly handoffNote: string | null;
  readonly measuredFocusMinutes: number | null;
}

export function createPlannerSession(input: {
  id: string;
  taskId: string;
  startsAt: Date;
  endsAt: Date;
  status: SessionStatus;
  remainingAfter?: number | null;
  closedAt?: Date | null;
  handoffNote?: string | null;
  measuredFocusMinutes?: number | null;
}): PlannerSession {
  const base = createProposedSession(input);
  const remainingAfter = input.remainingAfter ?? null;
  const closedAt = input.closedAt ? new Date(input.closedAt.getTime()) : null;
  const handoffNote =
    input.handoffNote == null || input.handoffNote.trim() === ''
      ? null
      : input.handoffNote.trim();
  const measuredFocusMinutes = input.measuredFocusMinutes ?? null;

  requireCondition(input.id.length > 0, 'ID sesi wajib diisi.');
  requireCondition(
    input.status === 'completed'
      ? remainingAfter !== null &&
          Number.isInteger(remainingAfter) &&
          remainingAfter >= 0
      : remainingAfter === null,
    'Sisa aktual hanya wajib untuk sesi selesai.',
  );
  requireCondition(
    input.status === 'completed' || input.status === 'missed'
      ? closedAt !== null
      : closedAt === null,
    'Waktu penutupan tidak sesuai status.',
  );
  requireCondition(
    handoffNote === null || handoffNote.length <= 500,
    'Catatan lanjut sesi maksimal 500 karakter.',
  );
  requireCondition(
    measuredFocusMinutes === null ||
      (Number.isInteger(measuredFocusMinutes) && measuredFocusMinutes >= 0),
    'Durasi fokus terukur tidak boleh negatif.',
  );

  return Object.freeze({
    ...base,
    id: input.id,
    status: input.status,
    remainingAfter,
    closedAt,
    handoffNote,
    measuredFocusMinutes,
  });
}

export function plannerSessionFromJson(j: JsonObject): PlannerSession {
  requireCondition(
    j.remaining_after == null ||
      (typeof j.remaining_after === 'number' &&
        Number.isInteger(j.remaining_after)),
    'Sisa aktual harus bilangan bulat.',
  );
  requireCondition(
    j.handoff_note == null || typeof j.handoff_note === 'string',
    'Catatan lanjut sesi harus teks.',
  );
  requireCondition(
    j.measured_focus_minutes == null ||
      (typeof j.measured_focus_minutes === 'number' &&
        Number.isInteger(j.measured_focus_minutes)),
    'Durasi fokus terukur harus bilangan bulat.',
  );
  return createPlannerSession({
    id: textField(j, 'id'),
    taskId: textField(j, 'task_id'),
    startsAt: parseInstant(j, 'starts_at'),
    endsAt: parseInstant(j, 'ends_at'),
    status: parseSessionStatus(textField(j, 'status')),
    remainingAfter: (j.remaining_after as number | null | undefined) ?? null,
    closedAt: j.closed_at == null ? null : parseInstant(j, 'closed_at'),
    handoffNote: (j.handoff_note as string | null | undefined) ?? null,
    measuredFocusMinutes:
      (j.measured_focus_minutes as number | null | undefined) ?? null,
  });
}

export function plannerSessionToJson(s: PlannerSession): JsonObject {
  const out: JsonObject = {
    ...proposedSessionToJson(s),
    id: s.id,
    status: s.status,
    remaining_after: s.remainingAfter,
    closed_at: s.closedAt ? s.closedAt.toISOString() : null,
  };
  if (s.handoffNote !== null) out.handoff_note = s.handoffNote;
  if (s.measuredFocusMinutes !== null) {
    out.measured_focus_minutes = s.measuredFocusMinutes;
  }
  return out;
}

export type UnallocatedReason =
  | 'past_deadline'
  | 'insufficient_capacity'
  | 'outside_horizon';

export const UNALLOCATED_REASONS: readonly UnallocatedReason[] = [
  'past_deadline',
  'insufficient_capacity',
  'outside_horizon',
];

export const UNALLOCATED_REASON_LABEL: Record<UnallocatedReason, string> = {
  past_deadline: 'Tenggat sudah lewat',
  insufficient_capacity: 'Waktu sebelum tenggat tidak cukup',
  outside_horizon: 'Belum direncanakan di luar jendela ini',
};

export interface Unallocated {
  readonly taskId: string;
  readonly minutes: number;
  readonly reason: UnallocatedReason;
}

export function createUnallocated(input: {
  taskId: string;
  minutes: number;
  reason: UnallocatedReason;
}): Unallocated {
  requireCondition(
    input.taskId.length > 0 &&
      Number.isInteger(input.minutes) &&
      input.minutes > 0,
    'Sisa alokasi harus positif.',
  );
  return Object.freeze({ ...input });
}

export function unallocatedFromJson(j: JsonObject): Unallocated {
  const reason = textField(j, 'reason');
  requireCondition(
    reason === 'past_deadline' ||
      reason === 'insufficient_capacity' ||
      reason === 'outside_horizon',
    `Status tidak dikenal: ${reason}`,
  );
  return createUnallocated({
    taskId: textField(j, 'task_id'),
    minutes: intField(j, 'minutes'),
    reason: reason as UnallocatedReason,
  });
}

export function unallocatedToJson(u: Unallocated): JsonObject {
  return {
    task_id: u.taskId,
    minutes: u.minutes,
    reason: u.reason,
  };
}

export interface PlannerSnapshot {
  readonly revision: number;
  readonly tasks: readonly Task[];
  readonly timeWindows: readonly TimeWindow[];
  readonly activities: readonly Activity[];
  readonly sessions: readonly PlannerSession[];
}

export function createPlannerSnapshot(input: {
  revision: number;
  tasks: readonly Task[];
  timeWindows: readonly TimeWindow[];
  activities: readonly Activity[];
  sessions: readonly PlannerSession[];
}): PlannerSnapshot {
  requireCondition(
    Number.isInteger(input.revision) && input.revision >= 0,
    'Revisi tidak boleh negatif.',
  );
  const idLists = [
    input.tasks.map((v) => v.id),
    input.timeWindows.map((v) => v.id),
    input.activities.map((v) => v.id),
    input.sessions.map((v) => v.id),
  ];
  for (const ids of idLists) {
    requireCondition(
      new Set(ids).size === ids.length,
      'ID duplikat dalam snapshot.',
    );
  }
  const taskIds = new Set(input.tasks.map((t) => t.id));
  requireCondition(
    input.sessions.every((s) => taskIds.has(s.taskId)),
    'Tugas sesi tidak ditemukan.',
  );
  return Object.freeze({
    revision: input.revision,
    tasks: Object.freeze([...input.tasks]),
    timeWindows: Object.freeze([...input.timeWindows]),
    activities: Object.freeze([...input.activities]),
    sessions: Object.freeze([...input.sessions]),
  });
}

export function emptySnapshot(): PlannerSnapshot {
  return createPlannerSnapshot({
    revision: 0,
    tasks: [],
    timeWindows: [],
    activities: [],
    sessions: [],
  });
}

export function plannerSnapshotFromJson(j: JsonObject): PlannerSnapshot {
  return createPlannerSnapshot({
    revision: intField(j, 'revision'),
    tasks: parseJsonList(j, 'tasks', taskFromJson),
    timeWindows: parseJsonList(j, 'time_windows', timeWindowFromJson),
    activities: parseJsonList(j, 'activities', activityFromJson),
    sessions: parseJsonList(j, 'sessions', plannerSessionFromJson),
  });
}

export function plannerSnapshotToJson(s: PlannerSnapshot): JsonObject {
  return {
    revision: s.revision,
    tasks: s.tasks.map(taskToJson),
    time_windows: s.timeWindows.map(timeWindowToJson),
    activities: s.activities.map(activityToJson),
    sessions: s.sessions.map(plannerSessionToJson),
  };
}

export interface SchedulePreview {
  readonly inputRevision: number;
  readonly generatedAt: Date;
  readonly windowStart: Date;
  readonly windowEnd: Date;
  readonly sessions: readonly ProposedSession[];
  readonly unallocated: readonly Unallocated[];
}

export function createSchedulePreview(input: {
  inputRevision: number;
  generatedAt: Date;
  windowStart: Date;
  windowEnd: Date;
  sessions: readonly ProposedSession[];
  unallocated: readonly Unallocated[];
}): SchedulePreview {
  requireCondition(
    Number.isInteger(input.inputRevision) &&
      input.inputRevision >= 0 &&
      input.windowEnd.getTime() > input.windowStart.getTime(),
    'Jendela/revisi tidak valid.',
  );
  return Object.freeze({
    inputRevision: input.inputRevision,
    generatedAt: new Date(input.generatedAt.getTime()),
    windowStart: new Date(input.windowStart.getTime()),
    windowEnd: new Date(input.windowEnd.getTime()),
    sessions: Object.freeze([...input.sessions]),
    unallocated: Object.freeze([...input.unallocated]),
  });
}

export function schedulePreviewFromJson(j: JsonObject): SchedulePreview {
  return createSchedulePreview({
    inputRevision: intField(j, 'input_revision'),
    generatedAt: parseInstant(j, 'generated_at'),
    windowStart: parseInstant(j, 'window_start'),
    windowEnd: parseInstant(j, 'window_end'),
    sessions: parseJsonList(j, 'sessions', proposedSessionFromJson),
    unallocated: parseJsonList(j, 'unallocated', unallocatedFromJson),
  });
}

export function schedulePreviewToJson(p: SchedulePreview): JsonObject {
  return {
    input_revision: p.inputRevision,
    generated_at: p.generatedAt.toISOString(),
    window_start: p.windowStart.toISOString(),
    window_end: p.windowEnd.toISOString(),
    sessions: p.sessions.map(proposedSessionToJson),
    unallocated: p.unallocated.map(unallocatedToJson),
  };
}
