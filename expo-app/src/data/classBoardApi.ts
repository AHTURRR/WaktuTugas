import { getSupabaseClient } from './supabaseClient';
import {
  CLASS_SHARE_TOKEN_PREFIX,
  DEFAULT_CLASS_SHARE_BASE_URL,
  SharedClassTaskItem,
  buildClassTaskPack,
} from '../planner/classTaskShare';
import { Task } from '../planner/models';

export interface LiveClassBoard {
  code: string;
  className: string;
  ownerName: string;
  tasks: SharedClassTaskItem[];
  memberCount: number;
  updatedAt: Date;
}

interface ClassBoardRow {
  code: string;
  class_name: string;
  owner_name: string | null;
  tasks_json: unknown;
  member_count: number | null;
  updated_at: string;
}

const DEMO_BOARDS_KEY = 'waktutugas.demo.live_class_boards.v1';
let demoBoardsMemory: Map<string, LiveClassBoard> | null = null;

function readDemoBoards(): Map<string, LiveClassBoard> {
  if (demoBoardsMemory) return demoBoardsMemory;
  const map = new Map<string, LiveClassBoard>();
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(DEMO_BOARDS_KEY);
      if (raw) {
        const arr = JSON.parse(raw) as Array<{
          code: string;
          className: string;
          ownerName: string;
          tasks: SharedClassTaskItem[];
          memberCount: number;
          updatedAt: string;
        }>;
        for (const item of arr) {
          map.set(item.code, {
            ...item,
            updatedAt: new Date(item.updatedAt),
          });
        }
      }
    }
  } catch {
    // Ignore storage errors
  }
  demoBoardsMemory = map;
  return map;
}

function persistDemoBoards(map: Map<string, LiveClassBoard>): void {
  demoBoardsMemory = map;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const arr = [...map.values()].map((b) => ({
        ...b,
        updatedAt: b.updatedAt.toISOString(),
      }));
      window.localStorage.setItem(DEMO_BOARDS_KEY, JSON.stringify(arr));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function resetDemoClassBoardsForTest(): void {
  demoBoardsMemory = new Map();
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(DEMO_BOARDS_KEY);
    }
  } catch {
    // Ignore
  }
}

export function generateClassBoardCode(className: string): string {
  const prefix = className
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '')
    .slice(0, 6);
  const safePrefix = prefix.length >= 2 ? prefix : 'KELAS';
  const suffix = String(Math.floor(1000 + Math.random() * 9000));
  return `${safePrefix}-${suffix}`;
}

export function extractLiveClassCode(rawInput: string): string | null {
  const trimmed = (rawInput ?? '').trim();
  if (!trimmed) return null;
  if (trimmed.toUpperCase().startsWith(CLASS_SHARE_TOKEN_PREFIX)) {
    return null;
  }

  // Match URL like https://waktutugas.vercel.app/kelas/IF5B-4821
  const pathMatch = trimmed.match(/\/kelas\/([A-Za-z0-9-]{4,24})(?:[/?#]|$)/i);
  if (pathMatch) {
    return pathMatch[1].toUpperCase();
  }

  // Match raw code like IF5B-4821 (must not look like a long WT1 base64 token)
  const rawMatch = trimmed.match(/^[A-Za-z0-9]{2,12}-[A-Za-z0-9]{3,8}$/);
  if (rawMatch) {
    return trimmed.toUpperCase();
  }

  return null;
}

export function buildLiveClassUrl(
  code: string,
  baseUrl: string = DEFAULT_CLASS_SHARE_BASE_URL,
): string {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  return `${cleanBase}/kelas/${encodeURIComponent(code.toUpperCase())}`;
}

export function formatLiveClassWaMessage(
  board: Pick<LiveClassBoard, 'code' | 'className' | 'tasks'>,
  url: string,
): string {
  const lines = [
    `📌 *Tugas Kelas ${board.className}* (${board.tasks.length} tugas · LIVE)`,
    `Buka & impor otomatis ke jadwalmu:`,
    url,
    `Kode kelas: *${board.code}*`,
    `_(Update otomatis setiap ada tugas baru di WaktuTugas)_`,
  ];
  return lines.join('\n');
}

function isValidSharedTaskItem(value: unknown): value is SharedClassTaskItem {
  if (!value || typeof value !== 'object') return false;
  const item = value as Record<string, unknown>;
  const hasTitle =
    typeof item.title === 'string' && item.title.trim().length > 0;
  const hasDeadline =
    typeof item.deadlineIso === 'string' &&
    !Number.isNaN(Date.parse(item.deadlineIso));
  const hasMinutes =
    typeof item.estimatedMinutes === 'number' &&
    Number.isFinite(item.estimatedMinutes) &&
    item.estimatedMinutes > 0;
  return hasTitle && hasDeadline && hasMinutes;
}

function parseRow(row: ClassBoardRow): LiveClassBoard {
  const rawTasks = Array.isArray(row.tasks_json)
    ? row.tasks_json.filter(isValidSharedTaskItem)
    : [];
  const parsedDate = new Date(row.updated_at);
  return {
    code: row.code,
    className: row.class_name,
    ownerName: row.owner_name ?? '',
    tasks: rawTasks,
    memberCount:
      typeof row.member_count === 'number' && row.member_count >= 1
        ? row.member_count
        : 1,
    updatedAt: Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate,
  };
}

export async function publishLiveClassBoard(options: {
  existingCode?: string | null;
  className: string;
  ownerName?: string | null;
  tasks: readonly Task[];
  isDemoMode: boolean;
}): Promise<LiveClassBoard> {
  const cleanName = options.className.trim().slice(0, 60) || 'Kelas Kuliah';
  const pack = buildClassTaskPack(options.tasks, cleanName);
  const existingCode = options.existingCode?.trim().toUpperCase().slice(0, 24);
  const initialCode = (existingCode || generateClassBoardCode(cleanName)).slice(
    0,
    24,
  );

  if (options.isDemoMode) {
    const map = readDemoBoards();
    const prev = map.get(initialCode);
    const board: LiveClassBoard = {
      code: initialCode,
      className: cleanName,
      ownerName: options.ownerName?.trim() || 'Komting (Demo)',
      tasks: [...pack.tasks],
      memberCount: prev?.memberCount ?? 1,
      updatedAt: new Date(),
    };
    map.set(initialCode, board);
    persistDemoBoards(map);
    return board;
  }

  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Koneksi Supabase belum dikonfigurasi.');
  }

  const {
    data: { user },
    error: authErr,
  } = await client.auth.getUser();
  if (authErr || !user) {
    throw new Error('Masuk akun terlebih dahulu untuk membuat link kelas live.');
  }

  const resolvedOwner =
    options.ownerName?.trim() ||
    (typeof user.user_metadata?.full_name === 'string'
      ? user.user_metadata.full_name
      : user.email?.split('@')[0] ?? 'Komting');

  if (existingCode) {
    const { data, error } = await client
      .from('class_boards')
      .update({
        class_name: cleanName,
        owner_name: resolvedOwner.slice(0, 60),
        tasks_json: pack.tasks,
        updated_at: new Date().toISOString(),
      })
      .eq('code', existingCode)
      .eq('owner_id', user.id)
      .select('code, class_name, owner_name, tasks_json, member_count, updated_at')
      .single();

    if (error || !data) {
      throw new Error(error?.message || 'Gagal memperbarui link kelas live.');
    }
    return parseRow(data as ClassBoardRow);
  }

  let lastErrorMessage = 'Gagal menerbitkan link kelas live.';
  for (let attempt = 0; attempt < 3; attempt++) {
    const candidateCode =
      attempt === 0 ? initialCode : generateClassBoardCode(cleanName).slice(0, 24);
    const { data, error } = await client
      .from('class_boards')
      .insert({
        code: candidateCode,
        owner_id: user.id,
        class_name: cleanName,
        owner_name: resolvedOwner.slice(0, 60),
        tasks_json: pack.tasks,
        updated_at: new Date().toISOString(),
      })
      .select('code, class_name, owner_name, tasks_json, member_count, updated_at')
      .single();

    if (!error && data) {
      return parseRow(data as ClassBoardRow);
    }
    if (error?.code === '23505') {
      continue;
    }
    lastErrorMessage = error?.message || lastErrorMessage;
    break;
  }

  throw new Error(lastErrorMessage);
}

export async function fetchMyLiveClassBoards(options: {
  isDemoMode: boolean;
}): Promise<LiveClassBoard[]> {
  if (options.isDemoMode) {
    return [...readDemoBoards().values()].sort(
      (a, b) => b.updatedAt.getTime() - a.updatedAt.getTime(),
    );
  }

  const client = getSupabaseClient();
  if (!client) return [];

  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) return [];

  const { data, error } = await client
    .from('class_boards')
    .select('code, class_name, owner_name, tasks_json, member_count, updated_at')
    .eq('owner_id', user.id)
    .order('updated_at', { ascending: false })
    .limit(5);

  if (error || !data) return [];
  return (data as ClassBoardRow[]).map(parseRow);
}

export async function fetchLiveClassBoardByCode(options: {
  code: string;
  isDemoMode: boolean;
}): Promise<LiveClassBoard | null> {
  const cleanCode = options.code.trim().toUpperCase();
  if (!cleanCode) return null;

  if (options.isDemoMode) {
    return readDemoBoards().get(cleanCode) ?? null;
  }

  const client = getSupabaseClient();
  if (!client) {
    return readDemoBoards().get(cleanCode) ?? null;
  }

  const { data, error } = await client
    .from('class_boards')
    .select('code, class_name, owner_name, tasks_json, member_count, updated_at')
    .eq('code', cleanCode)
    .maybeSingle();

  if (error) {
    throw new Error(error.message || 'Gagal memuat papan tugas kelas.');
  }
  if (!data) return null;
  return parseRow(data as ClassBoardRow);
}

export async function incrementLiveClassMember(options: {
  code: string;
  isDemoMode: boolean;
}): Promise<number> {
  const cleanCode = options.code.trim().toUpperCase();
  if (options.isDemoMode) {
    const map = readDemoBoards();
    const cur = map.get(cleanCode);
    if (!cur) return 0;
    const next = { ...cur, memberCount: cur.memberCount + 1 };
    map.set(cleanCode, next);
    persistDemoBoards(map);
    return next.memberCount;
  }

  const client = getSupabaseClient();
  if (!client) return 0;

  const { data } = await client.rpc('increment_class_board_member', {
    p_code: cleanCode,
  });
  return typeof data === 'number' ? data : 0;
}

/**
 * Subscribe to real-time updates on a live class board via Supabase Realtime.
 * Returns an unsubscribe cleanup function.
 */
export function subscribeToLiveClassBoard(
  code: string,
  onUpdate: (board: LiveClassBoard) => void,
): () => void {
  const client = getSupabaseClient();
  if (!client) return () => {};

  const cleanCode = code.trim().toUpperCase();
  const channel = client
    .channel(`class-board-${cleanCode}`)
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'class_boards',
        filter: `code=eq.${cleanCode}`,
      },
      (payload) => {
        if (payload.new) {
          onUpdate(parseRow(payload.new as ClassBoardRow));
        }
      },
    )
    .subscribe();

  return () => {
    void client.removeChannel(channel);
  };
}
