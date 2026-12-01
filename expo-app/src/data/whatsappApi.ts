export interface WhatsAppSettings {
  readonly phone: string | null;
  readonly verified: boolean;
  readonly enabled: boolean;
  readonly awaitingCode: boolean;
}

export class WhatsAppApiException extends Error {
  readonly code: string | null;
  readonly settings: WhatsAppSettings | null;

  constructor(code: string | null, settings: WhatsAppSettings | null = null) {
    super(code ?? 'whatsapp_error');
    this.name = 'WhatsAppApiException';
    this.code = code;
    this.settings = settings;
  }
}

export interface FunctionsClientLike {
  functions: {
    invoke(
      functionName: string,
      options?: { body?: Record<string, unknown> },
    ): Promise<{
      data: unknown;
      error: {
        message?: string;
        context?: { status?: number; json?: () => Promise<unknown> };
      } | null;
    }>;
  };
}

function parseSettings(value: unknown): WhatsAppSettings {
  const obj = (value ?? {}) as Record<string, unknown>;
  return {
    phone: typeof obj.phone === 'string' ? obj.phone : null,
    verified: Boolean(obj.verified),
    enabled: Boolean(obj.enabled),
    awaitingCode: Boolean(obj.awaiting_code),
  };
}

export function mapWhatsAppErrorMessage(code: string | null): string {
  switch (code) {
    case 'invalid_phone':
      return 'Gunakan nomor seluler Indonesia berawalan 08 atau +628.';
    case 'invalid_code':
      return 'Masukkan kode 6 digit.';
    case 'wrong_code':
      return 'Kode salah. Periksa pesan WhatsApp Anda.';
    case 'expired':
      return 'Kode tidak berlaku lagi. Minta kode baru.';
    case 'attempts_exhausted':
      return 'Batas percobaan tercapai. Minta kode baru.';
    case 'rate_limited':
      return 'Tunggu minimal satu menit. Maksimal tiga permintaan per jam.';
    case 'gateway_unconfirmed':
      return 'Pengiriman kode belum terkonfirmasi. Jika kode tiba, masukkan di sini.';
    case 'verification_required':
      return 'Verifikasi nomor sebelum mengaktifkan pengingat.';
    case 'unauthenticated':
      return 'Sesi berakhir. Masuk kembali.';
    default:
      return 'Layanan pengingat belum dapat diakses. Coba lagi.';
  }
}

export class WhatsAppApi {
  private readonly client: FunctionsClientLike;

  constructor(client: FunctionsClientLike) {
    this.client = client;
  }

  async update(
    action: 'status' | 'request_code' | 'verify_code' | 'resend_code' | 'enable',
    params?: { phone?: string; code?: string; enabled?: boolean },
  ): Promise<WhatsAppSettings> {
    const body: Record<string, unknown> = { action };
    if (params?.phone !== undefined) body.phone = params.phone;
    if (params?.code !== undefined) body.code = params.code;
    if (params?.enabled !== undefined) body.enabled = params.enabled;

    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const res = await Promise.race([
        this.client.functions.invoke('whatsapp-settings', { body }),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error('TIMEOUT')), 30000);
        }),
      ]);

      if (res.error) {
        const status = res.error.context?.status;
        let details: Record<string, unknown> | null = null;
        try {
          if (res.error.context?.json) {
            const parsed = await res.error.context.json();
            if (parsed && typeof parsed === 'object') {
              details = parsed as Record<string, unknown>;
            }
          }
        } catch {}
        const code =
          status === 401
            ? 'unauthenticated'
            : details && typeof details.error === 'string'
              ? details.error
              : null;
        const parsedSettings =
          details && typeof details.verified === 'boolean'
            ? parseSettings(details)
            : null;
        throw new WhatsAppApiException(code, parsedSettings);
      }

      return parseSettings(res.data);
    } finally {
      if (timer !== undefined) clearTimeout(timer);
    }
  }
}
