import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';
import { getPlatformSecureStorage } from './platformStorage';

export const SUPABASE_URL = (
  process.env.EXPO_PUBLIC_SUPABASE_URL ?? ''
).trim();

export const SUPABASE_PUBLISHABLE_KEY = (
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ??
  ''
).trim();

export function isSupabaseConfigured(): boolean {
  return (
    SUPABASE_URL.startsWith('http') &&
    !SUPABASE_URL.includes('placeholder') &&
    !SUPABASE_URL.includes('your-project-ref') &&
    SUPABASE_PUBLISHABLE_KEY.length > 0 &&
    !SUPABASE_PUBLISHABLE_KEY.includes('placeholder') &&
    !SUPABASE_PUBLISHABLE_KEY.includes('your_key_here')
  );
}

let clientSingleton: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!clientSingleton) {
    const secureStorage = getPlatformSecureStorage();
    const isWebCallbackHandoff =
      Platform.OS === 'web' &&
      typeof window !== 'undefined' &&
      window.location.pathname.startsWith('/auth/callback');
    clientSingleton = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: {
        storage: secureStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: Platform.OS === 'web' && !isWebCallbackHandoff,
      },
    });
  }
  return clientSingleton;
}
