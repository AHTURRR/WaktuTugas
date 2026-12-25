import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { Session, SupabaseClient } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

WebBrowser.maybeCompleteAuthSession();
import { getPlatformLocalCache } from '../data/platformCache';
import {
  getPlatformSecureStorage,
  verifySecureStorageAccess,
} from '../data/platformStorage';
import { getSupabaseClient } from '../data/supabaseClient';

export type RegisterOutcome = 'signed_in' | 'needs_confirmation' | 'failed';

export interface AuthContextValue {
  readonly signedIn: boolean;
  readonly isDemo: boolean;
  readonly isCloud: boolean;
  readonly isCloudConfigured: boolean;
  readonly restoring: boolean;
  readonly userId: string | null;
  readonly email: string | null;
  readonly userName: string | null;
  readonly error: string | null;
  readonly client: SupabaseClient | null;
  readonly googleCalendarToken: string | null;
  clearError: () => void;
  enterDemo: () => void;
  signInWithGoogle: () => Promise<boolean>;
  connectGoogleCalendar: () => Promise<boolean>;
  clearGoogleCalendarToken: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<boolean>;
  register: (
    name: string,
    email: string,
    password: string,
  ) => Promise<RegisterOutcome>;
  resendConfirmation: (email: string) => Promise<boolean>;
  logout: () => Promise<boolean>;
  handleUnauthenticated: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const WEB_DEMO_SESSION_KEY = 'waktutugas.demo_tab_active';
const GOOGLE_CALENDAR_SCOPE = 'https://www.googleapis.com/auth/calendar.readonly';
const GOOGLE_CALENDAR_PENDING_KEY = 'waktutugas.google_calendar_pending';

function googleCalendarTokenKey(userId: string): string {
  return `waktutugas.google_calendar_token.${userId}`;
}

function readPendingCalendarConnect(): boolean {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return false;
  try {
    return window.sessionStorage.getItem(GOOGLE_CALENDAR_PENDING_KEY) === '1';
  } catch {
    return false;
  }
}

function writePendingCalendarConnect(active: boolean): void {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  try {
    if (active) {
      window.sessionStorage.setItem(GOOGLE_CALENDAR_PENDING_KEY, '1');
    } else {
      window.sessionStorage.removeItem(GOOGLE_CALENDAR_PENDING_KEY);
    }
  } catch {}
}

function hasPendingOAuthCallbackOnWeb(): boolean {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return false;
  try {
    const search = new URLSearchParams(window.location.search);
    if (search.has('code')) return true;
    const hash = window.location.hash;
    return hash.includes('access_token=') || hash.includes('refresh_token=');
  } catch {
    return false;
  }
}

function readWebDemoFlag(): boolean {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return false;
  if (hasPendingOAuthCallbackOnWeb()) return false;
  try {
    return window.sessionStorage.getItem(WEB_DEMO_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

function writeWebDemoFlag(active: boolean): void {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  try {
    if (active) {
      window.sessionStorage.setItem(WEB_DEMO_SESSION_KEY, '1');
    } else {
      window.sessionStorage.removeItem(WEB_DEMO_SESSION_KEY);
    }
  } catch {
    // Abaikan jika sessionStorage tidak tersedia
  }
}

function mapAuthErrorMessage(err: { message?: string; code?: string }): string {
  const lower = (err.message ?? '').toLowerCase();
  if (
    lower.includes('email not confirmed') ||
    err.code === 'email_not_confirmed'
  ) {
    return 'Email belum dikonfirmasi. Periksa kotak masuk email Anda.';
  }
  if (
    lower.includes('invalid login credentials') ||
    err.code === 'invalid_credentials'
  ) {
    return 'Email atau kata sandi tidak sesuai.';
  }
  return err.message ?? 'Gagal memproses autentikasi.';
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const client = useMemo(() => getSupabaseClient(), []);
  const secureStorage = useMemo(() => getPlatformSecureStorage(), []);

  const [restoring, setRestoring] = useState<boolean>(true);
  const [signedIn, setSignedIn] = useState<boolean>(false);
  const [isDemo, setIsDemo] = useState<boolean>(false);
  const [session, setSession] = useState<Session | null>(null);
  const [googleCalendarToken, setGoogleCalendarToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const storageFailedRef = useRef<boolean>(false);

  const pendingCalendarConnectRef = useRef<boolean>(false);
  const sessionEpochRef = useRef<number>(0);

  const applySession = useCallback(
    (next: Session | null, calendarGranted = false) => {
      setSession(next);
      if (next) {
        writeWebDemoFlag(false);
        setIsDemo(false);
        setSignedIn(true);
        const uid = next.user.id;
        const applyEpoch = ++sessionEpochRef.current;
        const shouldStoreCalendarToken =
          Boolean(next.provider_token) &&
          (calendarGranted ||
            pendingCalendarConnectRef.current ||
            readPendingCalendarConnect());
        if (shouldStoreCalendarToken && next.provider_token) {
          pendingCalendarConnectRef.current = false;
          writePendingCalendarConnect(false);
          setGoogleCalendarToken(next.provider_token);
          void secureStorage.setItem(
            googleCalendarTokenKey(uid),
            next.provider_token,
          );
        } else {
          void secureStorage
            .getItem(googleCalendarTokenKey(uid))
            .then((saved) => {
              if (sessionEpochRef.current !== applyEpoch) return;
              setGoogleCalendarToken(saved || null);
            })
            .catch(() => {});
        }
      } else {
        sessionEpochRef.current += 1;
        setGoogleCalendarToken(null);
        if (!readWebDemoFlag()) {
          setSignedIn(false);
        }
      }
    },
    [secureStorage],
  );

  const clearGoogleCalendarToken = useCallback(async () => {
    const uid = session?.user.id ?? null;
    setGoogleCalendarToken(null);
    if (uid) {
      try {
        await secureStorage.removeItem(googleCalendarTokenKey(uid));
      } catch {}
    }
  }, [session, secureStorage]);

  useEffect(() => {
    let active = true;
    let subscription: { unsubscribe: () => void } | null = null;

    (async () => {
      const storageOk = await verifySecureStorageAccess(secureStorage);
      if (!active) return;
      if (!storageOk) {
        storageFailedRef.current = true;
        setSignedIn(false);
        setSession(null);
        setError(
          'Penyimpanan sesi aman gagal diakses. Masuk dinonaktifkan demi keamanan.',
        );
        setRestoring(false);
        return;
      }

      if (client) {
        try {
          const { data } = await client.auth.getSession();
          if (active) {
            if (data.session) {
              writeWebDemoFlag(false);
              applySession(data.session);
            } else if (readWebDemoFlag()) {
              setIsDemo(true);
              setSignedIn(true);
            } else {
              applySession(null);
            }
          }
        } catch {
          if (active) applySession(null);
        }
        const sub = client.auth.onAuthStateChange((_event, nextSession) => {
          if (!active || storageFailedRef.current) return;
          applySession(nextSession);
        });
        subscription = sub.data.subscription;
      } else if (active && readWebDemoFlag()) {
        setIsDemo(true);
        setSignedIn(true);
      }
      if (active) setRestoring(false);
    })();

    return () => {
      active = false;
      subscription?.unsubscribe();
    };
  }, [client, secureStorage, applySession]);

  const clearError = useCallback(() => setError(null), []);

  const enterDemo = useCallback(() => {
    setError(null);
    setSession(null);
    writeWebDemoFlag(true);
    setIsDemo(true);
    setSignedIn(true);
  }, []);

  const startGoogleOAuth = useCallback(
    async (
      opts: {
        includeCalendarScope?: boolean;
        forceConsent?: boolean;
        webPath?: string;
      } = {},
    ): Promise<boolean> => {
      if (!client) {
        setError('Konfigurasi Supabase Cloud belum diisi.');
        return false;
      }
      setError(null);
      const storageOk = await verifySecureStorageAccess(secureStorage);
      if (!storageOk) {
        storageFailedRef.current = true;
        setError(
          'Penyimpanan sesi aman gagal diakses. Masuk dinonaktifkan demi keamanan.',
        );
        return false;
      }

      const includeCalendar = Boolean(opts.includeCalendarScope);
      const queryParams: Record<string, string> = opts.forceConsent
        ? { prompt: 'consent' }
        : { prompt: 'select_account' };

      try {
        pendingCalendarConnectRef.current = includeCalendar;
        writePendingCalendarConnect(includeCalendar);

        if (Platform.OS === 'web') {
          writeWebDemoFlag(false);
          setIsDemo(false);
          const redirectTo =
            typeof window !== 'undefined' ? window.location.origin : undefined;
          const { error: authErr } = await client.auth.signInWithOAuth({
            provider: 'google',
            options: {
              redirectTo,
              ...(includeCalendar ? { scopes: GOOGLE_CALENDAR_SCOPE } : {}),
              queryParams,
            },
          });
          if (authErr) {
            pendingCalendarConnectRef.current = false;
            writePendingCalendarConnect(false);
            setError(mapAuthErrorMessage(authErr));
            return false;
          }
          return true;
        }

        const appReturnUrl = Linking.createURL('auth/callback');
        // Supabase GoTrue rejects raw LAN IPs (e.g. exp://192.168.x.x:8081) in redirect_to.
        // Bridge Expo Go LAN redirects through our HTTPS /auth/callback handoff page.
        const redirectTo = appReturnUrl.startsWith('exp://')
          ? `https://waktutugas.vercel.app/auth/callback?app_redirect=${encodeURIComponent(appReturnUrl)}`
          : appReturnUrl;
        const { data, error: authErr } = await client.auth.signInWithOAuth({
          provider: 'google',
          options: {
            redirectTo,
            skipBrowserRedirect: true,
            ...(includeCalendar ? { scopes: GOOGLE_CALENDAR_SCOPE } : {}),
            queryParams,
          },
        });
        if (authErr || !data?.url) {
          pendingCalendarConnectRef.current = false;
          writePendingCalendarConnect(false);
          setError(
            authErr
              ? mapAuthErrorMessage(authErr)
              : 'Gagal memulai autentikasi Google.',
          );
          return false;
        }

        const result = await WebBrowser.openAuthSessionAsync(
          data.url,
          appReturnUrl,
        );
        if (result.type !== 'success' || !result.url) {
          pendingCalendarConnectRef.current = false;
          writePendingCalendarConnect(false);
          if (result.type === 'cancel' || result.type === 'dismiss') {
            setError('Masuk dengan Google dibatalkan.');
          } else {
            setError('Autentikasi Google tidak selesai.');
          }
          return false;
        }

        const parsed = new URL(result.url);
        const code = parsed.searchParams.get('code');
        if (code) {
          const { data: exchanged, error: exErr } =
            await client.auth.exchangeCodeForSession(code);
          if (exErr) {
            pendingCalendarConnectRef.current = false;
            writePendingCalendarConnect(false);
            setError(mapAuthErrorMessage(exErr));
            return false;
          }
          writeWebDemoFlag(false);
          setIsDemo(false);
          applySession(exchanged.session ?? null, includeCalendar);
          return true;
        }

        const hashParams = new URLSearchParams(parsed.hash.replace(/^#/, ''));
        const accessToken = hashParams.get('access_token');
        const refreshToken = hashParams.get('refresh_token');
        const providerToken = hashParams.get('provider_token');
        if (accessToken && refreshToken) {
          const { data: setData, error: setErr } = await client.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          if (setErr) {
            pendingCalendarConnectRef.current = false;
            setError(mapAuthErrorMessage(setErr));
            return false;
          }
          setIsDemo(false);
          const nextSession = setData.session
            ? {
                ...setData.session,
                provider_token:
                  setData.session.provider_token ?? providerToken ?? undefined,
              }
            : null;
          applySession(nextSession, includeCalendar);
          return true;
        }

        pendingCalendarConnectRef.current = false;
        setError('Token sesi Google tidak ditemukan pada respons.');
        return false;
      } catch {
        pendingCalendarConnectRef.current = false;
        writePendingCalendarConnect(false);
        setError(
          'Layanan Google atau Supabase belum dapat dihubungi. Periksa koneksi lalu coba lagi.',
        );
        return false;
      }
    },
    [client, secureStorage, applySession],
  );

  const signInWithGoogle = useCallback(
    () => startGoogleOAuth({ includeCalendarScope: false, forceConsent: false }),
    [startGoogleOAuth],
  );

  const connectGoogleCalendar = useCallback(
    () =>
      startGoogleOAuth({
        includeCalendarScope: true,
        forceConsent: true,
      }),
    [startGoogleOAuth],
  );

  const signIn = useCallback(
    async (emailInput: string, passwordInput: string): Promise<boolean> => {
      if (!client) return false;
      setError(null);
      const storageOk = await verifySecureStorageAccess(secureStorage);
      if (!storageOk) {
        storageFailedRef.current = true;
        setError(
          'Penyimpanan sesi aman gagal diakses. Masuk dinonaktifkan demi keamanan.',
        );
        return false;
      }
      try {
        const { data, error: authErr } = await client.auth.signInWithPassword({
          email: emailInput.trim(),
          password: passwordInput,
        });
        if (authErr) {
          setError(mapAuthErrorMessage(authErr));
          return false;
        }
        setIsDemo(false);
        applySession(data.session ?? null);
        return true;
      } catch {
        setError(
          'Layanan belum dapat dihubungi. Periksa koneksi lalu coba lagi.',
        );
        return false;
      }
    },
    [client, secureStorage, applySession],
  );

  const register = useCallback(
    async (
      nameInput: string,
      emailInput: string,
      passwordInput: string,
    ): Promise<RegisterOutcome> => {
      if (!client) return 'failed';
      setError(null);
      const storageOk = await verifySecureStorageAccess(secureStorage);
      if (!storageOk) {
        storageFailedRef.current = true;
        setError(
          'Penyimpanan sesi aman gagal diakses. Pendaftaran dinonaktifkan demi keamanan.',
        );
        return 'failed';
      }
      try {
        const { data, error: authErr } = await client.auth.signUp({
          email: emailInput.trim(),
          password: passwordInput,
          options: { data: { full_name: nameInput.trim() } },
        });
        if (authErr) {
          setError(mapAuthErrorMessage(authErr));
          return 'failed';
        }
        setIsDemo(false);
        if (data.session) {
          applySession(data.session);
          return 'signed_in';
        }
        return 'needs_confirmation';
      } catch {
        setError(
          'Pendaftaran belum terkonfirmasi. Periksa email sebelum mencoba lagi.',
        );
        return 'failed';
      }
    },
    [client, secureStorage, applySession],
  );

  const resendConfirmation = useCallback(
    async (emailInput: string): Promise<boolean> => {
      if (!client) return false;
      setError(null);
      try {
        const { error: authErr } = await client.auth.resend({
          type: 'signup',
          email: emailInput.trim(),
        });
        if (authErr) {
          setError(mapAuthErrorMessage(authErr));
          return false;
        }
        return true;
      } catch {
        setError('Email belum dapat dikirim. Periksa koneksi lalu coba lagi.');
        return false;
      }
    },
    [client],
  );

  const logout = useCallback(async (): Promise<boolean> => {
    const prevUserId = session?.user.id ?? null;
    sessionEpochRef.current += 1;
    setError(null);
    try {
      const cache = await getPlatformLocalCache();
      if (prevUserId) {
        await cache.clearCache(prevUserId);
      } else {
        await cache.clearAll();
      }
    } catch {
      setError(
        'Gagal membersihkan cache atau sesi lokal. Coba keluar lagi sebelum berganti akun.',
      );
      return false;
    }
    if (client) {
      try {
        await client.auth.signOut();
      } catch {
        try {
          await client.auth.signOut({ scope: 'local' });
        } catch {}
      }
    }
    if (prevUserId) {
      try {
        await secureStorage.removeItem(googleCalendarTokenKey(prevUserId));
      } catch {}
    }
    writeWebDemoFlag(false);
    setIsDemo(false);
    setGoogleCalendarToken(null);
    setSession(null);
    setSignedIn(false);
    return true;
  }, [client, session, secureStorage]);

  const handleUnauthenticated = useCallback(() => {
    void logout();
  }, [logout]);

  const userName = useMemo(() => {
    if (isDemo) return null;
    const meta = session?.user?.user_metadata;
    const raw =
      (typeof meta?.full_name === 'string' && meta.full_name.trim()) ||
      (typeof meta?.name === 'string' && meta.name.trim()) ||
      null;
    if (raw) return raw;
    const emailPrefix = session?.user?.email?.split('@')[0]?.trim();
    return emailPrefix && emailPrefix.length > 0 ? emailPrefix : null;
  }, [isDemo, session]);

  const value = useMemo<AuthContextValue>(
    () => ({
      signedIn,
      isDemo,
      isCloud: client !== null && !isDemo,
      isCloudConfigured: client !== null,
      restoring,
      userId: isDemo ? null : (session?.user.id ?? null),
      email: isDemo ? null : (session?.user.email ?? null),
      userName,
      error,
      client,
      googleCalendarToken,
      clearError,
      enterDemo,
      signInWithGoogle,
      connectGoogleCalendar,
      clearGoogleCalendarToken,
      signIn,
      register,
      resendConfirmation,
      logout,
      handleUnauthenticated,
    }),
    [
      signedIn,
      isDemo,
      client,
      googleCalendarToken,
      restoring,
      session,
      userName,
      error,
      clearError,
      enterDemo,
      signInWithGoogle,
      connectGoogleCalendar,
      clearGoogleCalendarToken,
      signIn,
      register,
      resendConfirmation,
      logout,
      handleUnauthenticated,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth harus dipanggil di dalam AuthProvider.');
  }
  return ctx;
}
