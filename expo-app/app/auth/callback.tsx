import React, { useEffect, useMemo } from 'react';
import { ActivityIndicator, Linking as RNLinking, Platform, Text, View } from 'react-native';
import { AppButton, uiTextStyles } from '../../src/components/ui';
import { useAppTheme } from '../../src/theme/ThemeContext';
import { AppFonts } from '../../src/theme/tokens';

const INITIAL_WEB_HREF =
  Platform.OS === 'web' && typeof window !== 'undefined'
    ? window.location.href
    : null;

function isAllowedAppRedirect(raw: string): boolean {
  const trimmed = raw.trim();
  return trimmed.startsWith('exp://') || trimmed.startsWith('waktutugas://');
}

function buildTargetDeepLink(): string | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  const href = INITIAL_WEB_HREF || window.location.href;
  const url = new URL(href);
  const appRedirect = url.searchParams.get('app_redirect');
  if (!appRedirect || !isAllowedAppRedirect(appRedirect)) return null;

  // Forward OAuth query params (e.g. ?code=...) except app_redirect, plus #hash tokens
  const forwardedParams = new URLSearchParams();
  url.searchParams.forEach((value, key) => {
    if (key !== 'app_redirect') {
      forwardedParams.append(key, value);
    }
  });
  const queryStr = forwardedParams.toString();
  const separator = appRedirect.includes('?') ? '&' : '?';
  const withQuery = queryStr ? `${appRedirect}${separator}${queryStr}` : appRedirect;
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
