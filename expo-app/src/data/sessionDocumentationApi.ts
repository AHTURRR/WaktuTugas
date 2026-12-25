import { getSupabaseClient } from './supabaseClient';
import { MAX_PHOTO_BYTES, PickedPhoto } from './photoPicker';

export const SESSION_DOCS_BUCKET = 'session-docs';
export const MAX_CAPTION_LENGTH = 280;

export interface SessionPhoto {
  id: string;
  sessionId: string;
  taskId: string | null;
  taskTitle: string;
  sessionStartsAt: Date | null;
  storagePath: string;
  caption: string;
  imageUrl: string;
  createdAt: Date;
}

export interface UploadSessionPhotoInput {
  sessionId: string;
  taskId: string | null;
  taskTitle: string;
  sessionStartsAt: Date | null;
  caption: string;
  photo: PickedPhoto;
  isDemoMode: boolean;
}

interface SessionPhotoRow {
  id: string;
  session_id: string;
  task_id: string | null;
  task_title: string | null;
  session_starts_at: string | null;
  storage_path: string;
  caption: string | null;
  created_at: string;
}

const DEMO_STORAGE_KEY = 'waktutugas.demo.session_photos.v1';

interface SerializedDemoPhoto {
  id: string;
  sessionId: string;
  taskId: string | null;
  taskTitle: string;
  sessionStartsAt: string | null;
  storagePath: string;
  caption: string;
  imageUrl: string;
  createdAt: string;
}

let demoPhotosMemory: SessionPhoto[] | null = null;

function readDemoPhotos(): SessionPhoto[] {
  if (demoPhotosMemory !== null) {
    return demoPhotosMemory;
  }
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(DEMO_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SerializedDemoPhoto[];
        if (Array.isArray(parsed)) {
          demoPhotosMemory = parsed.map((item) => ({
            ...item,
            sessionStartsAt: item.sessionStartsAt
              ? new Date(item.sessionStartsAt)
              : null,
            createdAt: new Date(item.createdAt),
          }));
          return demoPhotosMemory;
        }
      }
    }
  } catch {
    // Ignore storage read errors in demo mode
  }
  demoPhotosMemory = [];
  return demoPhotosMemory;
}

function persistDemoPhotos(photos: SessionPhoto[]): void {
  demoPhotosMemory = photos;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const serialized: SerializedDemoPhoto[] = photos.map((p) => ({
        id: p.id,
        sessionId: p.sessionId,
        taskId: p.taskId,
        taskTitle: p.taskTitle,
        sessionStartsAt: p.sessionStartsAt
          ? p.sessionStartsAt.toISOString()
          : null,
        storagePath: p.storagePath,
        caption: p.caption,
        imageUrl: p.imageUrl,
        createdAt: p.createdAt.toISOString(),
      }));
      window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(serialized));
    }
  } catch {
    // Ignore quota errors; memory store still holds photos for the session
  }
}

export function resetDemoSessionPhotosForTest(): void {
  demoPhotosMemory = [];
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(DEMO_STORAGE_KEY);
    }
  } catch {
    // Ignore
  }
}

export function sanitizeCaption(raw: string): string {
  return raw.trim().slice(0, MAX_CAPTION_LENGTH);
}

const ALLOWED_PHOTO_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);

export function validatePhotoForUpload(photo: PickedPhoto): string | null {
  if (!photo.bytes || photo.bytes.byteLength === 0) {
    return 'File foto kosong.';
  }
  if (photo.bytes.byteLength > MAX_PHOTO_BYTES) {
    return 'Ukuran foto maksimal 5 MB.';
  }
  if (!ALLOWED_PHOTO_MIMES.has(photo.mimeType.toLowerCase())) {
    return 'File harus berupa gambar JPG, PNG, WebP, atau HEIC.';
  }
  return null;
}

function extensionForMime(mimeType: string): string {
  if (mimeType === 'image/png') return 'png';
  if (mimeType === 'image/webp') return 'webp';
  if (mimeType === 'image/heic') return 'heic';
  if (mimeType === 'image/heif') return 'heif';
  return 'jpg';
}

function makeUniqueId(): string {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return crypto.randomUUID();
  }
  return `doc-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export async function listSessionPhotos(options: {
  isDemoMode: boolean;
  sessionId?: string;
}): Promise<SessionPhoto[]> {
  if (options.isDemoMode) {
    const all = readDemoPhotos();
    const filtered = options.sessionId
      ? all.filter((p) => p.sessionId === options.sessionId)
      : all;
    return [...filtered].sort(
      (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
    );
  }

  const client = getSupabaseClient();
  if (!client) {
    return [];
  }

  let query = client
    .from('session_photos')
    .select(
      'id, session_id, task_id, task_title, session_starts_at, storage_path, caption, created_at',
    )
    .order('created_at', { ascending: false })
    .limit(200);

  if (options.sessionId) {
    query = query.eq('session_id', options.sessionId);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(error.message || 'Gagal memuat foto dokumentasi.');
  }

  const rows = (data ?? []) as SessionPhotoRow[];
  if (rows.length === 0) {
    return [];
  }

  const paths = rows.map((r) => r.storage_path);
  const { data: signedData, error: signedError } = await client.storage
    .from(SESSION_DOCS_BUCKET)
    .createSignedUrls(paths, 3600);

  if (signedError) {
    throw new Error(signedError.message || 'Gagal memuat tautan foto.');
  }

  const urlMap = new Map<string, string>();
  for (const item of signedData ?? []) {
    if (item.path && item.signedUrl) {
      urlMap.set(item.path, item.signedUrl);
    }
  }

  return rows.map((row) => ({
    id: row.id,
    sessionId: row.session_id,
    taskId: row.task_id,
    taskTitle: row.task_title ?? '',
    sessionStartsAt: row.session_starts_at
      ? new Date(row.session_starts_at)
      : null,
    storagePath: row.storage_path,
    caption: row.caption ?? '',
    imageUrl: urlMap.get(row.storage_path) ?? '',
    createdAt: new Date(row.created_at),
  }));
}

export async function uploadSessionPhoto(
  input: UploadSessionPhotoInput,
): Promise<SessionPhoto> {
  const validationError = validatePhotoForUpload(input.photo);
  if (validationError) {
    throw new Error(validationError);
  }

  const cleanCaption = sanitizeCaption(input.caption);

  if (input.isDemoMode) {
    const created: SessionPhoto = {
      id: makeUniqueId(),
      sessionId: input.sessionId,
      taskId: input.taskId,
      taskTitle: input.taskTitle.trim() || 'Sesi belajar',
      sessionStartsAt: input.sessionStartsAt,
      storagePath: `demo/${input.sessionId}/${Date.now()}.jpg`,
      caption: cleanCaption,
      imageUrl: input.photo.previewDataUrl,
      createdAt: new Date(),
    };
    const next = [created, ...readDemoPhotos()];
    persistDemoPhotos(next);
    return created;
  }

  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Koneksi Supabase belum dikonfigurasi.');
  }

  const {
    data: { user },
    error: authError,
  } = await client.auth.getUser();
  if (authError || !user) {
    throw new Error('Masuk akun terlebih dahulu untuk menyimpan dokumentasi.');
  }

  const ext = extensionForMime(input.photo.mimeType);
  const safeSessionSegment = input.sessionId.replace(/[^a-zA-Z0-9_-]/g, '_');
  const storagePath = `${user.id}/${safeSessionSegment}/${makeUniqueId()}.${ext}`;

  const { error: uploadError } = await client.storage
    .from(SESSION_DOCS_BUCKET)
    .upload(storagePath, input.photo.bytes, {
      contentType: input.photo.mimeType,
      upsert: false,
    });

  if (uploadError) {
    throw new Error(uploadError.message || 'Gagal mengunggah foto ke penyimpanan.');
  }

  const { data: inserted, error: insertError } = await client
    .from('session_photos')
    .insert({
      user_id: user.id,
      session_id: input.sessionId,
      task_id: input.taskId,
      task_title: input.taskTitle.trim() || 'Sesi belajar',
      session_starts_at: input.sessionStartsAt
        ? input.sessionStartsAt.toISOString()
        : null,
      storage_path: storagePath,
      caption: cleanCaption,
    })
    .select(
      'id, session_id, task_id, task_title, session_starts_at, storage_path, caption, created_at',
    )
    .single();

  if (insertError || !inserted) {
    // Cleanup orphan uploaded file if DB insert failed
    try {
      await client.storage.from(SESSION_DOCS_BUCKET).remove([storagePath]);
    } catch {
      // Preserve original insert error
    }
    throw new Error(
      insertError?.message || 'Gagal menyimpan metadata dokumentasi.',
    );
  }

  const { data: signed } = await client.storage
    .from(SESSION_DOCS_BUCKET)
    .createSignedUrl(storagePath, 3600);

  const row = inserted as SessionPhotoRow;
  return {
    id: row.id,
    sessionId: row.session_id,
    taskId: row.task_id,
    taskTitle: row.task_title ?? '',
    sessionStartsAt: row.session_starts_at
      ? new Date(row.session_starts_at)
      : null,
    storagePath: row.storage_path,
    caption: row.caption ?? '',
    imageUrl: signed?.signedUrl || input.photo.previewDataUrl,
    createdAt: new Date(row.created_at),
  };
}

export async function updateSessionPhotoCaption(options: {
  id: string;
  caption: string;
  isDemoMode: boolean;
}): Promise<string> {
  const cleanCaption = sanitizeCaption(options.caption);
  if (options.isDemoMode) {
    const next = readDemoPhotos().map((p) =>
      p.id === options.id ? { ...p, caption: cleanCaption } : p,
    );
    persistDemoPhotos(next);
    return cleanCaption;
  }

  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Koneksi Supabase belum dikonfigurasi.');
  }

  const { error } = await client
    .from('session_photos')
    .update({ caption: cleanCaption })
    .eq('id', options.id);

  if (error) {
    throw new Error(error.message || 'Gagal memperbarui catatan foto.');
  }
  return cleanCaption;
}

export async function deleteSessionPhoto(options: {
  photo: SessionPhoto;
  isDemoMode: boolean;
}): Promise<void> {
  if (options.isDemoMode) {
    const next = readDemoPhotos().filter((p) => p.id !== options.photo.id);
    persistDemoPhotos(next);
    return;
  }

  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Koneksi Supabase belum dikonfigurasi.');
  }

  const { error: deleteRowError } = await client
    .from('session_photos')
    .delete()
    .eq('id', options.photo.id);

  if (deleteRowError) {
    throw new Error(deleteRowError.message || 'Gagal menghapus dokumentasi.');
  }

  await client.storage
    .from(SESSION_DOCS_BUCKET)
    .remove([options.photo.storagePath]);
}

export function filterGalleryPhotos(
  photos: readonly SessionPhoto[],
  options: {
    taskTitleFilter: string | null;
    query: string;
  },
): SessionPhoto[] {
  const q = options.query.trim().toLowerCase();
  return photos.filter((photo) => {
    if (
      options.taskTitleFilter &&
      photo.taskTitle !== options.taskTitleFilter
    ) {
      return false;
    }
    if (!q) return true;
    return (
      photo.caption.toLowerCase().includes(q) ||
      photo.taskTitle.toLowerCase().includes(q)
    );
  });
}

export function extractGalleryTaskFilters(
  photos: readonly SessionPhoto[],
): Array<{ title: string; count: number }> {
  const counts = new Map<string, number>();
  for (const photo of photos) {
    const key = photo.taskTitle.trim() || 'Sesi belajar';
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([title, count]) => ({ title, count }))
    .sort((a, b) => b.count - a.count || a.title.localeCompare(b.title));
}

export function computeGalleryStats(photos: readonly SessionPhoto[]): {
  totalPhotos: number;
  documentedSessions: number;
  documentedTasks: number;
} {
  const sessionIds = new Set<string>();
  const taskKeys = new Set<string>();
  for (const photo of photos) {
    sessionIds.add(photo.sessionId);
    taskKeys.add(photo.taskId ?? photo.taskTitle);
  }
  return {
    totalPhotos: photos.length,
    documentedSessions: sessionIds.size,
    documentedTasks: taskKeys.size,
  };
}
