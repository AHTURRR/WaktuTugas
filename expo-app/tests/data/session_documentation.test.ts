import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => ({
  Platform: { OS: 'web' },
}));
vi.mock('expo-document-picker', () => ({
  getDocumentAsync: vi.fn(),
}));
vi.mock('../../src/data/supabaseClient', () => ({
  getSupabaseClient: () => null,
}));

import {
  MAX_CAPTION_LENGTH,
  computeGalleryStats,
  deleteSessionPhoto,
  extractGalleryTaskFilters,
  filterGalleryPhotos,
  listSessionPhotos,
  resetDemoSessionPhotosForTest,
  sanitizeCaption,
  updateSessionPhotoCaption,
  uploadSessionPhoto,
  validatePhotoForUpload,
} from '../../src/data/sessionDocumentationApi';
import { MAX_PHOTO_BYTES, PickedPhoto } from '../../src/data/photoPicker';

function makeSamplePhoto(overrides: Partial<PickedPhoto> = {}): PickedPhoto {
  const bytes = new Uint8Array([1, 2, 3, 4]);
  return {
    fileName: 'catatan.jpg',
    mimeType: 'image/jpeg',
    sizeBytes: bytes.byteLength,
    bytes,
    previewDataUrl: 'data:image/jpeg;base64,AQIDBA==',
    ...overrides,
  };
}

describe('sessionDocumentationApi', () => {
  beforeEach(() => {
    resetDemoSessionPhotosForTest();
  });

  it('validates empty, oversized, and non-image uploads', () => {
    expect(
      validatePhotoForUpload(
        makeSamplePhoto({ bytes: new Uint8Array(0), sizeBytes: 0 }),
      ),
    ).toContain('kosong');

    expect(
      validatePhotoForUpload(
        makeSamplePhoto({
          bytes: new Uint8Array(MAX_PHOTO_BYTES + 1),
          sizeBytes: MAX_PHOTO_BYTES + 1,
        }),
      ),
    ).toContain('5 MB');

    expect(
      validatePhotoForUpload(makeSamplePhoto({ mimeType: 'application/pdf' })),
    ).toContain('gambar');
    expect(
      validatePhotoForUpload(makeSamplePhoto({ mimeType: 'image/svg+xml' })),
    ).toContain('gambar');
    expect(
      validatePhotoForUpload(makeSamplePhoto({ mimeType: 'image/gif' })),
    ).toContain('gambar');

    expect(validatePhotoForUpload(makeSamplePhoto())).toBeNull();
  });

  it('trims and truncates captions to MAX_CAPTION_LENGTH', () => {
    const longText = `   ${'a'.repeat(MAX_CAPTION_LENGTH + 40)}   `;
    expect(sanitizeCaption(longText)).toHaveLength(MAX_CAPTION_LENGTH);
  });

  it('supports full demo-mode CRUD and session filtering', async () => {
    const p1 = await uploadSessionPhoto({
      sessionId: 'sess-1',
      taskId: 'task-1',
      taskTitle: 'Makalah Basis Data',
      sessionStartsAt: new Date('2026-12-22T09:00:00+07:00'),
      caption: 'Diagram ERD papan tulis',
      photo: makeSamplePhoto(),
      isDemoMode: true,
    });
    const p2 = await uploadSessionPhoto({
      sessionId: 'sess-2',
      taskId: 'task-2',
      taskTitle: 'Praktikum Jaringan',
      sessionStartsAt: new Date('2026-12-22T14:00:00+07:00'),
      caption: 'Topologi Cisco Packet Tracer',
      photo: makeSamplePhoto(),
      isDemoMode: true,
    });

    const all = await listSessionPhotos({ isDemoMode: true });
    expect(all).toHaveLength(2);

    const onlySess1 = await listSessionPhotos({
      isDemoMode: true,
      sessionId: 'sess-1',
    });
    expect(onlySess1).toHaveLength(1);
    expect(onlySess1[0].id).toBe(p1.id);

    const updatedCaption = await updateSessionPhotoCaption({
      id: p1.id,
      caption: '  ERD versi revisi final  ',
      isDemoMode: true,
    });
    expect(updatedCaption).toBe('ERD versi revisi final');

    const refreshed = await listSessionPhotos({
      isDemoMode: true,
      sessionId: 'sess-1',
    });
    expect(refreshed[0].caption).toBe('ERD versi revisi final');

    await deleteSessionPhoto({ photo: p2, isDemoMode: true });
    const afterDelete = await listSessionPhotos({ isDemoMode: true });
    expect(afterDelete).toHaveLength(1);
    expect(afterDelete[0].id).toBe(p1.id);
  });

  it('computes gallery stats, task filters, and search filtering', async () => {
    await uploadSessionPhoto({
      sessionId: 'sess-1',
      taskId: 'task-1',
      taskTitle: 'Makalah Basis Data',
      sessionStartsAt: new Date('2026-12-22T09:00:00+07:00'),
      caption: 'Sketsa normalisasi 3NF',
      photo: makeSamplePhoto(),
      isDemoMode: true,
    });
    await uploadSessionPhoto({
      sessionId: 'sess-1',
      taskId: 'task-1',
      taskTitle: 'Makalah Basis Data',
      sessionStartsAt: new Date('2026-12-22T09:00:00+07:00'),
      caption: 'Bukti submit PDF',
      photo: makeSamplePhoto(),
      isDemoMode: true,
    });
    await uploadSessionPhoto({
      sessionId: 'sess-2',
      taskId: 'task-2',
      taskTitle: 'Algoritma',
      sessionStartsAt: new Date('2026-12-23T10:00:00+07:00'),
      caption: 'Coretan pohon biner',
      photo: makeSamplePhoto(),
      isDemoMode: true,
    });

    const all = await listSessionPhotos({ isDemoMode: true });
    expect(computeGalleryStats(all)).toEqual({
      totalPhotos: 3,
      documentedSessions: 2,
      documentedTasks: 2,
    });

    const filters = extractGalleryTaskFilters(all);
    expect(filters).toEqual([
      { title: 'Makalah Basis Data', count: 2 },
      { title: 'Algoritma', count: 1 },
    ]);

    expect(
      filterGalleryPhotos(all, {
        taskTitleFilter: 'Makalah Basis Data',
        query: 'submit',
      }),
    ).toHaveLength(1);

    expect(
      filterGalleryPhotos(all, {
        taskTitleFilter: null,
        query: 'pohon',
      }),
    ).toHaveLength(1);
  });
});
