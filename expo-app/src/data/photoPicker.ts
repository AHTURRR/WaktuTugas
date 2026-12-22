import { Platform } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024; // 5 MB

export interface PickedPhoto {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  bytes: Uint8Array;
  previewDataUrl: string;
}

const BASE64_ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function uint8ToBase64(bytes: Uint8Array): string {
  if (typeof btoa === 'function') {
    let binary = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      const slice = bytes.subarray(i, i + chunkSize);
      binary += String.fromCharCode(...slice);
    }
    return btoa(binary);
  }
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const b1 = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;
    const triple = (b0 << 16) | (b1 << 8) | b2;
    out += BASE64_ALPHABET[(triple >> 18) & 0x3f];
    out += BASE64_ALPHABET[(triple >> 12) & 0x3f];
    out += i + 1 < bytes.length ? BASE64_ALPHABET[(triple >> 6) & 0x3f] : '=';
    out += i + 2 < bytes.length ? BASE64_ALPHABET[triple & 0x3f] : '=';
  }
  return out;
}

function normalizeMimeType(mime?: string | null, fileName?: string): string {
  const lower = (mime ?? '').toLowerCase();
  if (
    lower === 'image/jpeg' ||
    lower === 'image/png' ||
    lower === 'image/webp' ||
    lower === 'image/heic' ||
    lower === 'image/heif'
  ) {
    return lower;
  }
  const ext = (fileName ?? '').split('.').pop()?.toLowerCase();
  if (ext === 'png') return 'image/png';
  if (ext === 'webp') return 'image/webp';
  return 'image/jpeg';
}

async function readFileDirectly(file: File): Promise<PickedPhoto> {
  const mimeType = normalizeMimeType(file.type, file.name);
  const ab = await file.arrayBuffer();
  const bytes = new Uint8Array(ab);
  if (bytes.byteLength === 0) {
    throw new Error('File gambar kosong atau tidak terbaca.');
  }
  const b64 = uint8ToBase64(bytes);
  return {
    fileName: file.name || `doc-${Date.now()}.jpg`,
    mimeType,
    sizeBytes: bytes.byteLength,
    bytes,
    previewDataUrl: `data:${mimeType};base64,${b64}`,
  };
}

async function compressWebImage(file: File): Promise<PickedPhoto> {
  const maxDimension = 1280;

  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return readFileDirectly(file);
  }

  try {
    return await new Promise<PickedPhoto>((resolve, reject) => {
      const objectUrl = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        try {
          let { width, height } = img;
          if (width > maxDimension || height > maxDimension) {
            if (width >= height) {
              height = Math.max(1, Math.round((height * maxDimension) / width));
              width = maxDimension;
            } else {
              width = Math.max(1, Math.round((width * maxDimension) / height));
              height = maxDimension;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            throw new Error('Gagal memproses gambar.');
          }
          ctx.drawImage(img, 0, 0, width, height);
          canvas.toBlob(
            async (blob) => {
              URL.revokeObjectURL(objectUrl);
              if (!blob) {
                reject(new Error('Gagal mengompresi foto.'));
                return;
              }
              const ab = await blob.arrayBuffer();
              const bytes = new Uint8Array(ab);
              const mimeType = 'image/jpeg';
              const b64 = uint8ToBase64(bytes);
              resolve({
                fileName: file.name.replace(/\.[^.]+$/, '') + '.jpg',
                mimeType,
                sizeBytes: bytes.byteLength,
                bytes,
                previewDataUrl: `data:${mimeType};base64,${b64}`,
              });
            },
            'image/jpeg',
            0.82,
          );
        } catch (err) {
          URL.revokeObjectURL(objectUrl);
          reject(err);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        reject(new Error('Canvas fallback'));
      };
      img.src = objectUrl;
    });
  } catch {
    // Fallback to raw file bytes if browser canvas cannot decode format (e.g. HEIC)
    return readFileDirectly(file);
  }
}

function pickPhotoOnWeb(): Promise<PickedPhoto | null> {
  return new Promise((resolve, reject) => {
    if (typeof document === 'undefined') {
      resolve(null);
      return;
    }
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.style.position = 'fixed';
    input.style.left = '-9999px';
    input.style.top = '-9999px';
    input.style.opacity = '0';

    let settled = false;
    let focusTimer: ReturnType<typeof setTimeout> | null = null;

    const cleanup = () => {
      if (focusTimer !== null) {
        clearTimeout(focusTimer);
        focusTimer = null;
      }
      window.removeEventListener('focus', onFocus);
      if (input.parentNode) {
        input.parentNode.removeChild(input);
      }
    };

    const finishResolve = (val: PickedPhoto | null) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(val);
    };

    const finishReject = (err: unknown) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(err);
    };

    const handleChange = async () => {
      if (focusTimer !== null) {
        clearTimeout(focusTimer);
        focusTimer = null;
      }
      const file = input.files?.[0];
      if (!file) {
        finishResolve(null);
        return;
      }
      try {
        const picked = await compressWebImage(file);
        if (picked.sizeBytes > MAX_PHOTO_BYTES) {
          finishReject(
            new Error('Ukuran foto melebihi batas 5 MB setelah kompresi.'),
          );
          return;
        }
        finishResolve(picked);
      } catch (err) {
        finishReject(err);
      }
    };

    const handleCancel = () => {
      finishResolve(null);
    };

    // Fallback for browsers without input 'cancel' event:
    // wait long enough for 'change' to fire and double-check input.files is empty.
    const onFocus = () => {
      if (settled) return;
      if (focusTimer !== null) clearTimeout(focusTimer);
      focusTimer = setTimeout(() => {
        if (settled) return;
        if (input.files && input.files.length > 0) return;
        finishResolve(null);
      }, 1500);
    };

    input.addEventListener('change', () => {
      void handleChange();
    });
    input.addEventListener('cancel', handleCancel);
    window.addEventListener('focus', onFocus);

    document.body.appendChild(input);
    input.click();
  });
}

async function pickPhotoOnNative(): Promise<PickedPhoto | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['image/*'],
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled || !result.assets || result.assets.length === 0) {
    return null;
  }
  const asset = result.assets[0];
  if (asset.size && asset.size > MAX_PHOTO_BYTES) {
    throw new Error('Ukuran foto maksimal 5 MB. Pilih foto yang lebih kecil.');
  }

  const res = await fetch(asset.uri);
  const ab = await res.arrayBuffer();
  const bytes = new Uint8Array(ab);
  if (bytes.byteLength === 0) {
    throw new Error('File foto kosong atau tidak terbaca.');
  }
  if (bytes.byteLength > MAX_PHOTO_BYTES) {
    throw new Error('Ukuran foto maksimal 5 MB.');
  }
  const mimeType = normalizeMimeType(asset.mimeType, asset.name);
  const b64 = uint8ToBase64(bytes);
  return {
    fileName: asset.name || `doc-${Date.now()}.jpg`,
    mimeType,
    sizeBytes: bytes.byteLength,
    bytes,
    previewDataUrl: `data:${mimeType};base64,${b64}`,
  };
}

export async function pickDocumentationPhoto(): Promise<PickedPhoto | null> {
  if (Platform.OS === 'web') {
    return pickPhotoOnWeb();
  }
  return pickPhotoOnNative();
}
