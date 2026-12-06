import React, { useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as Linking from 'expo-linking';
import { Link } from 'expo-router';
import { BrandLogo } from '../src/components/BrandLogo';
import { DesignIcon } from '../src/components/DesignIcon';
import {
  AppButton,
  Divider,
  ErrorNotice,
  FocusPanel,
  Notice,
  PageContent,
  PaperCard,
  ResponsiveColumns,
  uiTextStyles,
  useIsDesktopWeb,
} from '../src/components/ui';
import { useAuth } from '../src/state/AuthContext';
import { useAppTheme } from '../src/theme/ThemeContext';
import { AppFonts, AppLayout } from '../src/theme/tokens';

type LoginView = 'google' | 'demo';

export default function LoginScreen() {
  const auth = useAuth();
  const { colors, isDark, setPreference } = useAppTheme();
  const isDesktop = useIsDesktopWeb();

  const [view, setView] = useState<LoginView>(
    auth.isCloudConfigured ? 'google' : 'demo',
  );
  const [pending, setPending] = useState(false);

  const changeView = (next: LoginView) => {
    setView(next);
    auth.clearError();
  };

  const handleGoogleSignIn = async () => {
    if (pending) return;
    setPending(true);
    await auth.signInWithGoogle();
    setPending(false);
  };

  const isDemo = view === 'demo';

  const brandSide = (
    <View>
      <FocusPanel
        useBrandLogo
        eyebrow="WAKTUTUGAS · WIB"
        icon="calendar"
        title={
          isDemo ? 'Coba ritme belajar Anda.' : 'Tugas tertata. Pikiran lega.'
        }
        description={
          isDemo
            ? 'Jelajahi penjadwalan 14 hari dengan data contoh langsung tanpa akun.'
            : 'Masuk satu ketukan dengan akun Google untuk menyusun jadwal belajar 14 hari.'
        }
        footer={
          isDesktop ? (
            <View style={{ gap: 12, marginTop: 4 }}>
              {[
                {
                  icon: 'calendar' as const,
                  text: 'Mesin jadwal 14 hari deterministik zona waktu WIB',
                },
                {
                  icon: 'clock' as const,
                  text: 'Timer Pomodoro & Fokus 50-10 tahan tutup aplikasi',
                },
                {
                  icon: 'messageCircle' as const,
                  text: 'Pengingat WhatsApp & impor/ekspor kalender .ics',
                },
              ].map((item) => (
                <View
                  key={item.text}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}
                >
                  <View
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 8,
                      backgroundColor: `${colors.gradientMid}22`,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <DesignIcon
                      name={item.icon}
                      size={15}
                      color={colors.gradientStart}
                      filled
                    />
                  </View>
                  <Text
                    style={[
                      uiTextStyles.bodySmall,
                      { color: colors.onPanel, opacity: 0.88, flex: 1 },
                    ]}
                  >
                    {item.text}
                  </Text>
                </View>
              ))}
            </View>
          ) : undefined
        }
      />
    </View>
  );

  const authCardSide = (
    <PaperCard style={{ padding: isDesktop ? 24 : 18 }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 18,
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            backgroundColor: colors.surfaceMuted,
            borderRadius: 12,
            padding: 3,
            flex: 1,
            marginRight: 10,
          }}
        >
          {(
            [
              { key: 'google', label: 'Akun Google' },
              { key: 'demo', label: 'Demo Lokal' },
            ] as const
          ).map((tab) => {
            const active = view === tab.key;
            return (
              <Pressable
                key={tab.key}
                onPress={() => changeView(tab.key)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={[
                  {
                    flex: 1,
                    paddingVertical: 8,
                    borderRadius: 9,
                    alignItems: 'center',
                    backgroundColor: active ? colors.surface : 'transparent',
                  },
                  Platform.OS === 'web'
                    ? ({ cursor: 'pointer' } as ViewStyle)
                    : null,
                ]}
              >
                <Text
                  style={{
                    fontFamily: AppFonts.sans,
                    fontSize: 13,
                    fontWeight: active ? '700' : '600',
                    color: active ? colors.ink : colors.inkMuted,
                  }}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Pressable
          onPress={() => setPreference(isDark ? 'light' : 'dark')}
          accessibilityRole="button"
          accessibilityLabel="Ubah tema terang atau gelap"
          style={[
            {
              width: 38,
              height: 38,
              borderRadius: 11,
              backgroundColor: colors.surfaceMuted,
              borderWidth: 1,
              borderColor: colors.border,
              alignItems: 'center',
              justifyContent: 'center',
            },
            Platform.OS === 'web' ? ({ cursor: 'pointer' } as ViewStyle) : null,
          ]}
        >
          <DesignIcon
            name={isDark ? 'sun' : 'moon'}
            size={17}
            color={colors.ink}
            filled
          />
        </Pressable>
      </View>

      {isDemo ? (
        <>
          <Notice
            title="Mode demo lokal"
            message="Perubahan disimpan selama sesi terbuka tanpa akun Google."
            tone="info"
          />
          <View
            style={{
              backgroundColor: colors.surfaceMuted,
              borderRadius: 14,
              padding: 14,
              marginBottom: 14,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 12,
                  backgroundColor: colors.primarySoft,
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginRight: 12,
                }}
              >
                <DesignIcon name="user" size={20} color={colors.primary} filled />
              </View>
              <View style={{ flex: 1 }}>
                <Text
                  style={[
                    uiTextStyles.titleMedium,
                    { color: colors.ink, fontWeight: '700' },
                  ]}
                >
                  Mahasiswa demo
                </Text>
                <Text
                  style={[
                    uiTextStyles.bodySmall,
                    { color: colors.inkSecondary, marginTop: 2 },
                  ]}
                >
                  3 tugas aktif · 540 menit tersisa
                </Text>
              </View>
            </View>
            <Divider />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <DesignIcon name="calendar" size={15} color={colors.inkMuted} />
              <Text
                style={[
                  uiTextStyles.mono,
                  { color: colors.inkSecondary, fontSize: 12 },
                ]}
              >
                Senin, 9 November 2026 · 18:00 WIB
              </Text>
            </View>
          </View>

          <AppButton
            label="Buka demo lokal"
            icon="arrowRight"
            onPress={auth.enterDemo}
          />
        </>
      ) : (
        <>
          <Text
            style={[
              uiTextStyles.titleLarge,
              { color: colors.ink, marginBottom: 6 },
            ]}
          >
            Masuk dengan Google
          </Text>
          <Text
            style={[
              uiTextStyles.bodyMedium,
              { color: colors.inkSecondary, marginBottom: 16 },
            ]}
          >
            Satu akun Google untuk sinkronisasi tugas, jadwal 14 hari, dan cache
            luring di ponsel maupun web.
          </Text>

          {!auth.isCloudConfigured ? (
            <Notice
              title="Akun daring belum terhubung"
              message="Isi EXPO_PUBLIC_SUPABASE_URL & EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY pada .env, atau gunakan tab Demo Lokal."
              tone="warning"
            />
          ) : null}

          <ErrorNotice message={auth.error} />

          <Pressable
            disabled={pending || !auth.isCloudConfigured}
            onPress={() => void handleGoogleSignIn()}
            accessibilityRole="button"
            accessibilityLabel="Lanjutkan dengan Google"
            accessibilityState={{
              disabled: pending || !auth.isCloudConfigured,
              busy: pending,
            }}
            style={({ pressed }) => [
              styles.googleBtn,
              {
                backgroundColor:
                  pending || !auth.isCloudConfigured
                    ? colors.surfaceMuted
                    : pressed
                      ? colors.surfaceMuted
                      : colors.surface,
                borderColor:
                  pending || !auth.isCloudConfigured
                    ? colors.border
                    : colors.outline,
                transform: [
                  {
                    scale:
                      pressed && !pending && auth.isCloudConfigured ? 0.985 : 1,
                  },
                ],
              },
              Platform.OS === 'web'
                ? ({
                    cursor:
                      pending || !auth.isCloudConfigured
                        ? 'not-allowed'
                        : 'pointer',
                  } as ViewStyle)
                : null,
            ]}
          >
            {pending ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <View
                style={[
                  styles.googleBadge,
                  {
                    backgroundColor: colors.primarySoft,
                    borderColor: `${colors.primary}33`,
                  },
                ]}
              >
                <Text style={[styles.googleGlyph, { color: colors.primary }]}>
                  G
                </Text>
              </View>
            )}
            <Text
              style={[
                styles.googleLabel,
                {
                  color:
                    pending || !auth.isCloudConfigured
                      ? colors.inkMuted
                      : colors.ink,
                },
              ]}
            >
              {pending ? 'Menghubungkan ke Google…' : 'Lanjutkan dengan Google'}
            </Text>
          </Pressable>

          <Text
            style={[
              uiTextStyles.bodySmall,
              {
                color: colors.inkMuted,
                marginTop: 14,
                textAlign: 'center',
              },
            ]}
          >
            Token sesi disimpan terenkripsi menggunakan Secure Store.
          </Text>
          {__DEV__ ? (
            <Pressable
              onPress={() => {
                const devRedirect =
                  Platform.OS === 'web'
                    ? typeof window !== 'undefined'
                      ? window.location.origin
                      : ''
                    : Linking.createURL('auth/callback');
                void Clipboard.setStringAsync(devRedirect);
              }}
              style={{
                marginTop: 12,
                padding: 10,
                borderRadius: 12,
                backgroundColor: colors.surfaceMuted,
              }}
            >
              <Text
                selectable
                style={[
                  uiTextStyles.mono,
                  {
                    fontSize: 11,
                    color: colors.inkSecondary,
                    textAlign: 'center',
                  },
                ]}
              >
                DEV Redirect (ketuk untuk salin):{'\n'}
                {Platform.OS === 'web'
                  ? typeof window !== 'undefined'
                    ? window.location.origin
                    : ''
                  : Linking.createURL('auth/callback')}
              </Text>
            </Pressable>
          ) : null}
        </>
      )}
    </PaperCard>
  );

  return (
    <PageContent wide>
      <View style={{ marginTop: isDesktop ? 24 : 4 }}>
        <View style={{ marginBottom: 14 }}>
          <Link
            href="/welcome"
            style={[
              uiTextStyles.bodySmall,
              {
                color: colors.primary,
                fontWeight: '700',
              },
            ]}
          >
            ← Kenalan dulu dengan WaktuTugas
          </Link>
        </View>
        {isDesktop ? (
          <ResponsiveColumns primary={brandSide} secondary={authCardSide} />
        ) : (
          <View style={{ gap: 16 }}>
            <View style={{ alignItems: 'center', paddingTop: 8, gap: 8 }}>
              <BrandLogo size={72} style={{ borderWidth: 0 }} />
              <Text
                style={{
                  fontFamily: AppFonts.sans,
                  fontSize: 26,
                  fontWeight: '800',
                  letterSpacing: -0.5,
                  color: colors.ink,
                  textAlign: 'center',
                }}
              >
                WaktuTugas
              </Text>
              <Text
                style={[
                  uiTextStyles.bodyMedium,
                  { color: colors.inkSecondary, textAlign: 'center' },
                ]}
              >
                Masuk untuk menyusun jadwal tugas kuliahmu.
              </Text>
            </View>
            {authCardSide}
          </View>
        )}
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'center',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 12,
            marginTop: 20,
            paddingBottom: 8,
          }}
        >
          <Link
            href="/privacy"
            style={[
              uiTextStyles.bodySmall,
              {
                color: colors.inkSecondary,
                textDecorationLine: 'underline',
              },
            ]}
          >
            Kebijakan Privasi
          </Link>
          <Text style={[uiTextStyles.bodySmall, { color: colors.inkMuted }]}>
            ·
          </Text>
          <Link
            href="/terms"
            style={[
              uiTextStyles.bodySmall,
              {
                color: colors.inkSecondary,
                textDecorationLine: 'underline',
              },
            ]}
          >
            Ketentuan Layanan
          </Link>
        </View>
      </View>
    </PageContent>
  );
}

const styles = StyleSheet.create({
  googleBtn: {
    minHeight: AppLayout.fieldHeight + 4,
    borderRadius: AppLayout.controlRadius,
    borderWidth: 1.5,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  googleBadge: {
    width: 28,
    height: 28,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  googleGlyph: {
    fontFamily: AppFonts.sans,
    fontSize: 16,
    fontWeight: '800',
  },
  googleLabel: {
    fontFamily: AppFonts.sans,
    fontSize: 15,
    fontWeight: '700',
  },
});
