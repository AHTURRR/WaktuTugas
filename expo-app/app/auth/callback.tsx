import React, { useEffect, useMemo } from 'react';
import { ActivityIndicator, Linking as RNLinking, Platform, Text, View } from 'react-native';
import { AppButton, uiTextStyles } from '../../src/components/ui';
import { useAppTheme } from '../../src/theme/ThemeContext';
import { AppFonts } from '../../src/theme/tokens';

const INITIAL_WEB_HREF =
  Platform.OS === 'web' && typeof window !== 'undefined'
    ? window.location.href
    : null;

function isPrivateOrLoopbackHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  if (h === 'localhost' || h === '127.0.0.1' || h === '::1') return true;
  if (/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(h)) return true;
  if (/^192\.168\.\d{1,3}\.\d{1,3}$/.test(h)) return true;
  const m172 = h.match(/^172\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/);
  if (m172) {
    const second = Number(m172[1]);
    return second >= 16 && second <= 31;
  }
  return false;
}

function isAllowedAppRedirect(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 256 || trimmed.includes('#')) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.username || parsed.password) return false;
    if (parsed.protocol === 'waktutugas:') {
      return (
        (parsed.hostname === 'auth' && parsed.pathname === '/callback') ||
        parsed.pathname === '//auth/callback' ||
        parsed.hostname === ''
      );
    }
    if (parsed.protocol === 'exp:') {
      return (
        isPrivateOrLoopbackHost(parsed.hostname) &&
        (parsed.pathname === '' ||
          parsed.pathname === '/' ||
          parsed.pathname.startsWith('/--/'))
      );
    }
    return false;
  } catch {
    return false;
  }
}

function buildTargetDeepLink(): string | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  const href = INITIAL_WEB_HREF || window.location.href;
  const url = new URL(href);
  const appRedirect = url.searchParams.get('app_redirect')?.trim();
  if (!appRedirect || !isAllowedAppRedirect(appRedirect)) return null;

  // Forward OAuth query params (e.g. ?code=...) except app_redirect, plus #hash tokens
  const forwardedParams = new URLSearchParams();
  url.searchParams.forEach((value, key) => {
    if (key !== 'app_redirect') {
      forwardedParams.append(key, value);
    }
  });
  const queryStr = forwardedParams.toString();
  const baseNoHash = appRedirect.split('#')[0];
  const separator = baseNoHash.includes('?') ? '&' : '?';
  const withQuery = queryStr ? `${baseNoHash}${separator}${queryStr}` : baseNoHash;
  const hash = url.hash || window.location.hash || '';
  return `${withQuery}${hash}`;
}

export default function AuthCallbackScreen() {
  const { colors } = useAppTheme();
  const deepLink = useMemo(() => buildTargetDeepLink(), []);

  useEffect(() => {
    if (!deepLink || Platform.OS !== 'web' || typeof window === 'undefined') {
      return;
    }
    window.location.replace(deepLink);
  }, [deepLink]);

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: colors.canvas,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
        gap: 14,
      }}
    >
      <ActivityIndicator size="large" color={colors.primary} />
      <Text
        style={{
          fontFamily: AppFonts.sans,
          fontSize: 20,
          fontWeight: '800',
          color: colors.ink,
          textAlign: 'center',
        }}
      >
        Kembali ke WaktuTugas…
      </Text>
      <Text
        style={[
          uiTextStyles.bodyMedium,
          { color: colors.inkSecondary, textAlign: 'center', maxWidth: 360 },
        ]}
      >
        Login Google berhasil. Kamu akan otomatis diarahkan kembali ke aplikasi.
      </Text>
      {deepLink ? (
        <View style={{ marginTop: 8, width: '100%', maxWidth: 280 }}>
          <AppButton
            label="Buka Aplikasi Sekarang"
            icon="arrowRight"
            highlighted
            onPress={() => {
              if (Platform.OS === 'web' && typeof window !== 'undefined') {
                window.location.href = deepLink;
              } else {
                void RNLinking.openURL(deepLink);
              }
            }}
          />
        </View>
      ) : null}
    </View>
  );
}
