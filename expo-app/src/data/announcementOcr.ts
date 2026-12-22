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
export async function extractTextFromAnnouncementPhoto(
  photo: PickedPhoto,
): Promise<OcrResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 14000);

  try {
    const body = new URLSearchParams();
    body.append('base64Image', photo.previewDataUrl);
    body.append('language', 'eng');
    body.append('isOverlayRequired', 'false');
    body.append('OCREngine', '2');

    const response = await fetch('https://api.ocr.space/parse/image', {
      method: 'POST',
      headers: {
        apikey: 'helloworld',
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
      ParsedResults?: Array<{ ParsedText?: string }>;
    };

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
