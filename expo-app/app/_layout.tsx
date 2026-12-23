import React, { useEffect } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { useFonts } from 'expo-font';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { BrandLogo } from '../src/components/BrandLogo';
import { DesignIcon } from '../src/components/DesignIcon';
import { ToastProvider } from '../src/components/ToastProvider';
import { AuthProvider, useAuth } from '../src/state/AuthContext';
import { PlannerProvider } from '../src/state/PlannerContext';
import { AppThemeProvider, useAppTheme } from '../src/theme/ThemeContext';
import { AppFonts } from '../src/theme/tokens';

void SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const { colors, isDark } = useAppTheme();
  const auth = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (auth.restoring) return;
    const first = segments[0] as string | undefined;
    const inAuthGate = first === 'login' || first === 'welcome';
    const isPublicPage =
      first === 'privacy' ||
      first === 'terms' ||
      first === 'auth' ||
      first === 'kelas';
    if (!auth.signedIn && !inAuthGate && !isPublicPage) {
      router.replace('/welcome');
    } else if (auth.signedIn && inAuthGate) {
      router.replace('/(tabs)/home');
    }
  }, [auth.restoring, auth.signedIn, segments, router]);

  if (auth.restoring) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: colors.canvas,
          alignItems: 'center',
          justifyContent: 'center',
          gap: 14,
        }}
      >
        <BrandLogo size={84} style={{ borderWidth: 0 }} />
        <Text
          style={{
            fontFamily: AppFonts.sans,
            fontSize: 22,
            fontWeight: '800',
            letterSpacing: -0.4,
            color: colors.ink,
          }}
        >
          WaktuTugas
        </Text>
        <ActivityIndicator
          size="small"
          color={colors.primary}
          style={{ marginTop: 4 }}
        />
      </View>
    );
  }

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.canvas },
          headerTintColor: colors.ink,
          headerShadowVisible: false,
          headerTitleAlign: 'center',
          headerBackVisible: false,
          headerBackTitle: 'Kembali',
          headerLeft: () => (
            <Pressable
              onPress={() => {
                if (router.canGoBack()) {
                  router.back();
                } else {
                  router.replace('/(tabs)/home');
                }
              }}
              accessibilityRole="button"
              accessibilityLabel="Kembali"
              style={({ pressed }) => [
                {
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginRight: 8,
                  backgroundColor: pressed ? colors.surfaceMuted : 'transparent',
                },
                Platform.OS === 'web'
                  ? ({ cursor: 'pointer' } as ViewStyle)
                  : null,
              ]}
            >
              <DesignIcon name="chevronLeft" size={22} color={colors.ink} />
            </Pressable>
          ),
          headerTitleStyle: {
            fontFamily: AppFonts.sans,
            fontWeight: '700',
            fontSize: 18,
          },
          contentStyle: { backgroundColor: colors.canvas },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="welcome" options={{ headerShown: false }} />
        <Stack.Screen
          name="login"
          options={{
            title: 'WaktuTugas',
            headerBackVisible: false,
            headerLeft: () => null,
          }}
        />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="account" options={{ title: 'Akun Anda' }} />
        <Stack.Screen name="whatsapp" options={{ title: 'Pengingat WhatsApp' }} />
        <Stack.Screen name="task/[id]" options={{ title: 'Detail tugas' }} />
        <Stack.Screen name="time/form" options={{ title: 'Atur waktu' }} />
        <Stack.Screen name="time/import" options={{ title: 'Impor kalender (.ics)' }} />
        <Stack.Screen name="schedule/preview" options={{ title: 'Pratinjau jadwal' }} />
        <Stack.Screen name="schedule/reasons" options={{ title: 'Mengapa masih kurang?' }} />
        <Stack.Screen name="schedule/suggest-time" options={{ title: 'Cari saran waktu' }} />
        <Stack.Screen name="schedule/try-add-time" options={{ title: 'Coba tambah waktu' }} />
        <Stack.Screen name="schedule/try-prioritize" options={{ title: 'Coba prioritaskan tugas' }} />
        <Stack.Screen name="session/[id]" options={{ title: 'Detail sesi' }} />
        <Stack.Screen name="gallery" options={{ title: 'Galeri dokumentasi' }} />
        <Stack.Screen name="kelas/[code]" options={{ title: 'Tugas Sekelas (Live)' }} />
        <Stack.Screen name="insights" options={{ title: 'Wawasan belajar' }} />
        <Stack.Screen name="setup" options={{ title: 'Mulai Cepat 30 Detik' }} />
        <Stack.Screen name="privacy" options={{ title: 'Kebijakan Privasi' }} />
        <Stack.Screen name="terms" options={{ title: 'Ketentuan Layanan' }} />
        <Stack.Screen name="auth/callback" options={{ headerShown: false }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    [AppFonts.sans]: require('../assets/fonts/PlusJakartaSans.ttf'),
    [AppFonts.mono]: require('../assets/fonts/IBMPlexMono-Medium.ttf'),
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      void SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <AppThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <PlannerProvider>
              <RootNavigator />
            </PlannerProvider>
          </AuthProvider>
        </ToastProvider>
      </AppThemeProvider>
    </SafeAreaProvider>
  );
}
