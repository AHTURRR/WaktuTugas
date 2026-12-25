import { PickedPhoto } from './photoPicker';

export interface OcrResult {
  text: string;
  error: string | null;
}

/**
 * Best-effort OCR for announcement screenshots / whiteboard photos using
 * OCR.space public endpoint (free tier, Indonesian/English auto-detect).
 * Always degrades gracefully without throwing so the user can still review/edit.
 */
const MAX_OCR_IMAGE_BYTES = 1024 * 1024; // 1 MB limit on OCR.space free tier

export async function extractTextFromAnnouncementPhoto(
  photo: PickedPhoto,
): Promise<OcrResult> {
  if (!photo.previewDataUrl.startsWith('data:image/')) {
    return {
      text: '',
      error:
        'Format foto belum didukung pembaca OCR. Silakan ketik singkat isi pengumuman di bawah.',
    };
  }
  if (photo.sizeBytes > MAX_OCR_IMAGE_BYTES) {
    return {
      text: '',
      error:
        'Ukuran foto terlalu besar untuk pembaca OCR (maks. 1 MB). Pilih foto lebih kecil atau ketik pengumuman di bawah.',
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 14000);

  try {
    const apiKey =
      (typeof process !== 'undefined' &&
        process.env?.EXPO_PUBLIC_OCR_API_KEY?.trim()) ||
      'helloworld';
    const body = new URLSearchParams();
    body.append('base64Image', photo.previewDataUrl);
    body.append('language', 'eng');
    body.append('isOverlayRequired', 'false');
    body.append('OCREngine', '2');

    const response = await fetch('https://api.ocr.space/parse/image', {
      method: 'POST',
      headers: {
        apikey: apiKey,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: body.toString(),
      signal: controller.signal,
    });

    if (!response.ok) {
      return {
        text: '',
        error: 'Layanan baca teks foto sedang sibuk. Ketik singkat isi pengumuman di bawah.',
      };
    }

    const json = (await response.json()) as {
      IsErroredOnProcessing?: boolean;
      ErrorMessage?: string | string[];
      ParsedResults?: Array<{ ParsedText?: string }>;
    };

    if (json.IsErroredOnProcessing) {
      return {
        text: '',
        error:
          'Foto tidak dapat diproses pembaca OCR. Pastikan gambar jelas atau ketik isi pengumuman di bawah.',
      };
    }

    const parsedText = (json.ParsedResults ?? [])
      .map((r) => r.ParsedText ?? '')
      .join('\n')
      .trim();

    if (!parsedText) {
      return {
        text: '',
        error:
          'Teks pada foto belum terbaca jelas. Silakan ketik singkat isi pengumuman di bawah.',
      };
    }

    return { text: parsedText, error: null };
  } catch {
    return {
      text: '',
      error:
        'Gagal terhubung ke pembaca foto (OCR). Anda tetap bisa mengetik isi pengumuman di bawah.',
    };
  } finally {
    clearTimeout(timer);
  }
}
