import React, { useRef, useState } from 'react';
import {
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  ViewStyle,
  useWindowDimensions,
} from 'react-native';
import { Link, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DesignIcon, DesignIconName } from '../src/components/DesignIcon';
import {
  AppButton,
  PageContent,
  PaperCard,
  StatusBadge,
  uiTextStyles,
  useIsDesktopWeb,
} from '../src/components/ui';
import { useAuth } from '../src/state/AuthContext';
import { useAppTheme } from '../src/theme/ThemeContext';
import { AppFonts } from '../src/theme/tokens';

type ShowcaseTab = 'today' | 'focus' | 'class';

interface MobileSlide {
  readonly id: string;
  readonly eyebrow: string;
  readonly title: string;
  readonly description: string;
  readonly accentKey: 'primary' | 'pastelSkyFg' | 'pastelAmberFg' | 'pastelIndigoFg';
  readonly bgKey: 'pastelGreenBg' | 'pastelSkyBg' | 'pastelAmberBg' | 'pastelIndigoBg';
  readonly icon: DesignIconName;
}

const MOBILE_SLIDES: readonly MobileSlide[] = [
  {
    id: 'schedule',
    eyebrow: 'PERENCANA TUGAS KULIAH',
    title: 'Ubah tumpukan deadline jadi jadwal tenang.',
    description:
      'Masukkan tugas dan jam kosongmu. WaktuTugas otomatis menyusun jadwal belajar 14 hari bebas bentrok.',
    accentKey: 'primary',
    bgKey: 'pastelGreenBg',
    icon: 'calendar',
  },
  {
    id: 'studio',
    eyebrow: 'STUDIO FOKUS',
    title: 'Pomodoro 25/5 + suara ambient penenang.',
    description:
      'Masuk zona fokus dengan ritme 25/5 atau 50/10, suara hujan tenang, deep focus, dan bel transisi istirahat.',
    accentKey: 'pastelSkyFg',
    bgKey: 'pastelSkyBg',
    icon: 'play',
  },
  {
    id: 'reschedule',
    eyebrow: 'ANTI-BURNOUT & 24/7',
    title: 'Hari berat? Geser jadwal tanpa rasa bersalah.',
    description:
      'Aktifkan Zero-Guilt Reschedule dalam 1 klik, plus terima Morning Brief otomatis setiap 07.00 WIB via Email & WA.',
    accentKey: 'pastelAmberFg',
    bgKey: 'pastelAmberBg',
    icon: 'refresh',
  },
  {
    id: 'class',
    eyebrow: 'KOLABORASI KELAS',
    title: 'Satu kelas, satu tautan. Langsung masuk jadwal.',
    description:
      'Bagikan daftar tugas ke grup WA kelas dan biarkan teman sekelas mengimpor semuanya hanya dalam 1 klik.',
    accentKey: 'pastelIndigoFg',
    bgKey: 'pastelIndigoBg',
    icon: 'upload',
  },
];

const STEPS = [
  {
    num: '01',
    title: 'Catat atau impor tugas',
    body: 'Tambah tugas dalam 30 detik, impor dari tautan teman sekelas, atau tarik jadwal kuliah dari Google Calendar.',
  },
  {
    num: '02',
    title: 'Mesin menyusun jadwal 14 hari',
    body: 'Tugas besar otomatis dipecah menjadi langkah kecil dan ditempatkan di slot waktu kosong tanpa bentrok.',
  },
  {
    num: '03',
    title: 'Fokus tenang & pengingat pagi',
    body: 'Kerjakan di Studio Fokus dengan suara ambient, plus Morning Brief otomatis setiap pukul 07.00 WIB.',
  },
] as const;

export default function WelcomeScreen() {
  const router = useRouter();
  const auth = useAuth();
  const { colors, isDark, setPreference } = useAppTheme();
  const isDesktop = useIsDesktopWeb();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const [slideIndex, setSlideIndex] = useState(0);
  const [showcaseTab, setShowcaseTab] = useState<ShowcaseTab>('today');
  const [previewSound, setPreviewSound] = useState<'Hujan Tenang' | 'Deep Focus' | 'Suasana Kafe'>(
    'Hujan Tenang',
  );
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);

  const handleTryDemo = () => {
    auth.enterDemo();
    router.replace('/(tabs)/home');
  };

  const goToSlide = (idx: number) => {
    const clamped = Math.max(0, Math.min(MOBILE_SLIDES.length - 1, idx));
    setSlideIndex(clamped);
    scrollRef.current?.scrollTo({ x: clamped * width, animated: true });
  };

  const handleMobileScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const page = Math.round(e.nativeEvent.contentOffset.x / Math.max(1, width));
    if (page !== slideIndex && page >= 0 && page < MOBILE_SLIDES.length) {
      setSlideIndex(page);
    }
  };

  // =========================================================================
  // MOBILE VIEW: Swipeable Full-Screen Onboarding Carousel
  // =========================================================================
  if (!isDesktop) {
    const isLastSlide = slideIndex === MOBILE_SLIDES.length - 1;

    return (
      <View
        style={{
          flex: 1,
          backgroundColor: colors.canvas,
          paddingTop: Math.max(12, insets.top + 8),
          paddingBottom: Math.max(16, insets.bottom + 10),
        }}
      >
        {/* Top Bar */}
        <View style={styles.mobileHeader}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View
              style={{
                width: 34,
                height: 34,
                borderRadius: 11,
                backgroundColor: colors.panel,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <DesignIcon name="clock" size={18} color={colors.gradientStart} />
            </View>
            <Text
              style={{
                fontFamily: AppFonts.sans,
                fontSize: 17,
                fontWeight: '800',
                color: colors.ink,
                letterSpacing: -0.3,
              }}
            >
              WaktuTugas
            </Text>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Pressable
              onPress={() => setPreference(isDark ? 'light' : 'dark')}
              accessibilityRole="button"
              accessibilityLabel="Ubah tema"
              style={[
                styles.iconBtn,
                {
                  width: 34,
                  height: 34,
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              <DesignIcon
                name={isDark ? 'sun' : 'moon'}
                size={16}
                color={colors.ink}
                filled
              />
            </Pressable>
            {!isLastSlide ? (
              <Pressable
                onPress={() => router.push('/login')}
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 7,
                  borderRadius: 999,
                  backgroundColor: colors.surfaceMuted,
                }}
              >
                <Text
                  style={[
                    uiTextStyles.bodySmall,
                    { color: colors.inkSecondary, fontWeight: '700' },
                  ]}
                >
                  Lewati
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>

        {/* Swipeable Slides */}
        <ScrollView
          ref={scrollRef}
          horizontal
          pagingEnabled
          bounces={false}
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={handleMobileScrollEnd}
          onScrollEndDrag={handleMobileScrollEnd}
          scrollEventThrottle={16}
          style={{ flex: 1 }}
        >
          {MOBILE_SLIDES.map((slide, idx) => (
            <View
              key={slide.id}
              style={{
                width,
                paddingHorizontal: 22,
                justifyContent: 'center',
              }}
            >
              {/* Visual Mockup Card per Slide */}
              <View
                style={{
                  borderRadius: 28,
                  padding: 20,
                  backgroundColor:
                    idx === 1 ? colors.panel : colors.surface,
                  borderWidth: 1,
                  borderColor: idx === 1 ? colors.panelMuted : colors.border,
                  marginBottom: 24,
                  shadowColor: '#0B1B34',
                  shadowOpacity: isDark ? 0.25 : 0.08,
                  shadowRadius: 20,
                  shadowOffset: { width: 0, height: 10 },
                  elevation: 4,
                }}
              >
                {idx === 0 ? (
                  <View style={{ gap: 12 }}>
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                      }}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                        <View
                          style={{
                            width: 40,
                            height: 40,
                            borderRadius: 20,
                            backgroundColor: colors.pastelGreenBg,
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <DesignIcon name="calendar" size={20} color={colors.pastelGreenFg} />
                        </View>
                        <View>
                          <Text
                            style={[
                              uiTextStyles.bodySmall,
                              { color: colors.inkMuted, fontWeight: '600' },
                            ]}
                          >
                            JADWAL HARI INI
                          </Text>
                          <Text
                            style={[
                              uiTextStyles.titleMedium,
                              { color: colors.ink, fontWeight: '800' },
                            ]}
                          >
                            3 Sesi · 0 Terlambat
                          </Text>
                        </View>
                      </View>
                      <StatusBadge label="Terkendali" tone="success" />
                    </View>
                    {[
                      {
                        t: 'Laporan Basis Data',
                        sub: '19.00 – 20.00 WIB',
                        tag: '60 mnt',
                      },
                      {
                        t: 'Bab 2 Metodologi',
                        sub: '20.30 – 21.15 WIB',
                        tag: '45 mnt',
                      },
                    ].map((row) => (
                      <View
                        key={row.t}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          backgroundColor: colors.surfaceMuted,
                          padding: 12,
                          borderRadius: 14,
                        }}
                      >
                        <View>
                          <Text
                            style={[
                              uiTextStyles.bodyMedium,
                              { color: colors.ink, fontWeight: '700' },
                            ]}
                          >
                            {row.t}
                          </Text>
                          <Text
                            style={[
                              uiTextStyles.bodySmall,
                              { color: colors.inkSecondary },
                            ]}
                          >
                            {row.sub}
                          </Text>
                        </View>
                        <Text
                          style={[
                            uiTextStyles.bodySmall,
                            {
                              color: colors.primary,
                              fontWeight: '800',
                              fontVariant: ['tabular-nums'],
                            },
                          ]}
                        >
                          {row.tag}
                        </Text>
                      </View>
                    ))}
                  </View>
                ) : idx === 1 ? (
                  <View style={{ alignItems: 'center', gap: 10 }}>
                    <StatusBadge label="POMODORO 25/5 · FOKUS" tone="success" />
                    <Text
                      style={[
                        uiTextStyles.mono,
                        {
                          fontSize: 48,
                          lineHeight: 54,
                          fontWeight: '800',
                          color: colors.onPanel,
                          fontVariant: ['tabular-nums'],
                        },
                      ]}
                    >
                      25:00
                    </Text>
                    <Text
                      style={[
                        uiTextStyles.bodySmall,
                        { color: 'rgba(248, 250, 252, 0.78)' },
                      ]}
                    >
                      Suara aktif: Hujan Tenang · Bel fase aktif
                    </Text>
                    <View
                      style={{
                        width: '100%',
                        height: 8,
                        borderRadius: 999,
                        backgroundColor: colors.panelMuted,
                        overflow: 'hidden',
                        marginTop: 4,
                      }}
                    >
                      <View
                        style={{
                          width: '64%',
                          height: '100%',
                          borderRadius: 999,
                          backgroundColor: colors.accent,
                        }}
                      />
                    </View>
                  </View>
                ) : idx === 2 ? (
                  <View style={{ gap: 12 }}>
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 10,
                      }}
                    >
                      <View
                        style={{
                          width: 40,
                          height: 40,
                          borderRadius: 20,
                          backgroundColor: colors.pastelAmberBg,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <DesignIcon name="refresh" size={20} color={colors.pastelAmberFg} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text
                          style={[
                            uiTextStyles.titleMedium,
                            { color: colors.ink, fontWeight: '800' },
                          ]}
                        >
                          Hari ini lagi berat?
                        </Text>
                        <Text
                          style={[
                            uiTextStyles.bodySmall,
                            { color: colors.inkSecondary },
                          ]}
                        >
                          2 sesi digeser aman ke besok · 0 deadline terlewat
                        </Text>
                      </View>
                    </View>
                    <View
                      style={{
                        backgroundColor: colors.surfaceMuted,
                        borderRadius: 14,
                        padding: 12,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                      }}
                    >
                      <Text
                        style={[
                          uiTextStyles.bodySmall,
                          { color: colors.ink, fontWeight: '700' },
                        ]}
                      >
                        Morning Brief 07.00 WIB
                      </Text>
                      <StatusBadge label="Email + WA" tone="info" />
                    </View>
                  </View>
                ) : (
                  <View style={{ gap: 12 }}>
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                      }}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                        <View
                          style={{
                            width: 40,
                            height: 40,
                            borderRadius: 20,
                            backgroundColor: colors.pastelIndigoBg,
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <DesignIcon name="upload" size={20} color={colors.pastelIndigoFg} />
                        </View>
                        <View>
                          <Text
                            style={[
                              uiTextStyles.titleMedium,
                              { color: colors.ink, fontWeight: '800' },
                            ]}
                          >
                            Paket Kelas TI-4A
                          </Text>
                          <Text
                            style={[
                              uiTextStyles.bodySmall,
                              { color: colors.inkSecondary },
                            ]}
                          >
                            4 tugas siap impor dari grup WA
                          </Text>
                        </View>
                      </View>
                      <StatusBadge label="1 Klik" tone="info" />
                    </View>
                    <View
                      style={{
                        backgroundColor: colors.primarySoft,
                        borderRadius: 14,
                        padding: 12,
                        alignItems: 'center',
                      }}
                    >
                      <Text
                        style={[
                          uiTextStyles.bodySmall,
                          { color: colors.onPrimarySoft, fontWeight: '700' },
                        ]}
                      >
                        Anti-duplikat aktif · Langsung dijadwalkan otomatis
                      </Text>
                    </View>
                  </View>
                )}
              </View>

              {/* Text Copy */}
              <Text
                style={{
                  fontFamily: AppFonts.sans,
                  fontSize: 12,
                  fontWeight: '800',
                  letterSpacing: 0.9,
                  color: colors[slide.accentKey],
                  marginBottom: 8,
                }}
              >
                {slide.eyebrow}
              </Text>
              <Text
                style={{
                  fontFamily: AppFonts.sans,
                  fontSize: 27,
                  lineHeight: 34,
                  fontWeight: '800',
                  letterSpacing: -0.5,
                  color: colors.ink,
                  marginBottom: 10,
                }}
              >
                {slide.title}
              </Text>
              <Text
                style={[
                  uiTextStyles.bodyLarge,
                  { color: colors.inkSecondary, lineHeight: 24 },
                ]}
              >
                {slide.description}
              </Text>
            </View>
          ))}
        </ScrollView>

        {/* Bottom Controls: Pagination Dots + CTA */}
        <View style={{ paddingHorizontal: 22, gap: 14 }}>
          {/* Swipe Dots */}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
            }}
          >
            {MOBILE_SLIDES.map((s, idx) => {
              const active = idx === slideIndex;
              return (
                <Pressable
                  key={s.id}
                  onPress={() => goToSlide(idx)}
                  accessibilityLabel={`Slide ${idx + 1}`}
                  style={{
                    height: 8,
                    width: active ? 28 : 8,
                    borderRadius: 999,
                    backgroundColor: active ? colors.accent : colors.outline,
                  }}
                />
              );
            })}
          </View>

          {isLastSlide ? (
            <View style={{ gap: 10 }}>
              <AppButton
                label="Mulai Gratis"
                icon="arrowRight"
                onPress={() => router.push('/login')}
              />
              <AppButton
                label="Coba Mode Demo Dulu"
                icon="play"
                secondary
                onPress={handleTryDemo}
              />
            </View>
          ) : (
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <AppButton
                  label="Masuk"
                  secondary
                  onPress={() => router.push('/login')}
                />
              </View>
              <View style={{ flex: 1.5 }}>
                <AppButton
                  label="Lanjut"
                  icon="arrowRight"
                  onPress={() => goToSlide(slideIndex + 1)}
                />
              </View>
            </View>
          )}

          {/* Compact Legal Links */}
          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'center',
              alignItems: 'center',
              gap: 12,
              paddingTop: 2,
            }}
          >
            <Link
              href="/privacy"
              style={[
                uiTextStyles.bodySmall,
                { color: colors.inkMuted, textDecorationLine: 'underline' },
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
                { color: colors.inkMuted, textDecorationLine: 'underline' },
              ]}
            >
              Ketentuan Layanan
            </Link>
          </View>
        </View>
      </View>
    );
  }

  // =========================================================================
  // DESKTOP WEB VIEW: Editorial Clean Organic Showcase Landing Page
  // =========================================================================
  return (
    <PageContent wide>
      {/* Floating Top Navbar */}
      <View
        style={[
          styles.desktopNav,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
          },
        ]}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
          <View
            style={{
              width: 40,
              height: 40,
              borderRadius: 13,
              backgroundColor: colors.panel,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <DesignIcon name="clock" size={21} color={colors.gradientStart} />
          </View>
          <View>
            <Text
              style={{
                fontFamily: AppFonts.sans,
                fontSize: 18,
                fontWeight: '800',
                color: colors.ink,
                letterSpacing: -0.4,
              }}
            >
              WaktuTugas
            </Text>
            <Text
              style={{
                fontFamily: AppFonts.sans,
                fontSize: 11,
                fontWeight: '600',
                color: colors.inkMuted,
              }}
            >
              Asisten Jadwal Belajar Mahasiswa
            </Text>
          </View>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Pressable
            onPress={() => setPreference(isDark ? 'light' : 'dark')}
            accessibilityRole="button"
            accessibilityLabel="Ubah tema terang atau gelap"
            style={[
              styles.iconBtn,
              {
                backgroundColor: colors.surfaceMuted,
                borderColor: colors.border,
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
          <Pressable
            onPress={handleTryDemo}
            accessibilityRole="button"
            style={[
              styles.navGhostBtn,
              {
                backgroundColor: colors.surfaceMuted,
              },
              Platform.OS === 'web' ? ({ cursor: 'pointer' } as ViewStyle) : null,
            ]}
          >
            <Text
              style={{
                fontFamily: AppFonts.sans,
                fontSize: 14,
                fontWeight: '700',
                color: colors.ink,
              }}
            >
              Coba Demo
            </Text>
          </Pressable>
          <Pressable
            onPress={() => router.push('/login')}
            accessibilityRole="button"
            style={[
              styles.navLoginBtn,
              {
                backgroundColor: colors.panel,
              },
              Platform.OS === 'web' ? ({ cursor: 'pointer' } as ViewStyle) : null,
            ]}
          >
            <Text
              style={{
                fontFamily: AppFonts.sans,
                fontSize: 14,
                fontWeight: '700',
                color: colors.onPanel,
              }}
            >
              Masuk Gratis
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Hero Section with Interactive App Showcase */}
      <View
        style={[
          styles.heroBanner,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
          },
        ]}
      >
        <View style={{ flex: 1.1, justifyContent: 'center', paddingRight: 20 }}>
          <View style={{ alignSelf: 'flex-start', marginBottom: 16 }}>
            <StatusBadge
              label="Dirancang khusus untuk mahasiswa Indonesia"
              tone="success"
            />
          </View>

          <Text
            style={{
              fontFamily: AppFonts.sans,
              fontSize: 44,
              lineHeight: 52,
              fontWeight: '800',
              letterSpacing: -1.1,
              color: colors.ink,
              marginBottom: 16,
            }}
          >
            Ubah tumpukan deadline jadi jadwal belajar yang{' '}
            <Text style={{ color: colors.primary }}>tenang.</Text>
          </Text>

          <Text
            style={{
              fontFamily: AppFonts.sans,
              fontSize: 16,
              lineHeight: 26,
              color: colors.inkSecondary,
              marginBottom: 26,
              maxWidth: 520,
            }}
          >
            Masukkan tugas kuliah dan jam luangmu. WaktuTugas memecah tugas
            besar, menyusun sesi belajar bebas bentrok 14 hari ke depan, menjaga
            fokus dengan Pomodoro & suara ambient, lalu mengirim ringkasan pagi
            lewat Email & WhatsApp.
          </Text>

          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              gap: 12,
              marginBottom: 24,
            }}
          >
            <View style={{ minWidth: 190 }}>
              <AppButton
                label="Mulai Sekarang"
                icon="arrowRight"
                onPress={() => router.push('/login')}
              />
            </View>
            <View style={{ minWidth: 180 }}>
              <AppButton
                label="Jelajahi Mode Demo"
                icon="play"
                secondary
                onPress={handleTryDemo}
              />
            </View>
          </View>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 18 }}>
            {[
              'Setup 30 detik',
              'Sinkron Google Calendar',
              'Morning Brief 07.00 WIB',
            ].map((item) => (
              <View
                key={item}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
              >
                <DesignIcon name="checkCircle" size={16} color={colors.primary} />
                <Text
                  style={[
                    uiTextStyles.bodySmall,
                    { color: colors.inkSecondary, fontWeight: '600' },
                  ]}
                >
                  {item}
                </Text>
              </View>
            ))}
          </View>
        </View>

        {/* Interactive Right Showcase */}
        <View style={{ flex: 0.95 }}>
          <View
            style={{
              backgroundColor: colors.canvas,
              borderRadius: 24,
              borderWidth: 1,
              borderColor: colors.border,
              padding: 18,
              gap: 14,
            }}
          >
            {/* Interactive Tab Switcher */}
            <View
              style={{
                flexDirection: 'row',
                backgroundColor: colors.surfaceMuted,
                borderRadius: 999,
                padding: 4,
                gap: 4,
              }}
            >
              {(
                [
                  { id: 'today', label: 'Jadwal' },
                  { id: 'focus', label: 'Studio Fokus' },
                  { id: 'class', label: 'Impor Kelas' },
                ] as const
              ).map((tab) => {
                const active = showcaseTab === tab.id;
                return (
                  <Pressable
                    key={tab.id}
                    onPress={() => setShowcaseTab(tab.id)}
                    style={[
                      {
                        flex: 1,
                        paddingVertical: 8,
                        borderRadius: 999,
                        alignItems: 'center',
                        backgroundColor: active ? colors.panel : 'transparent',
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
                        fontWeight: '700',
                        color: active ? colors.onPanel : colors.inkSecondary,
                      }}
                    >
                      {tab.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {showcaseTab === 'today' ? (
              <View style={{ gap: 12 }}>
                <View
                  style={{
                    backgroundColor: colors.panel,
                    borderRadius: 18,
                    padding: 18,
                  }}
                >
                  <View
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: 8,
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: AppFonts.sans,
                        fontSize: 11,
                        fontWeight: '700',
                        letterSpacing: 0.8,
                        color: colors.gradientStart,
                      }}
                    >
                      SESI BERIKUTNYA · HARI INI
                    </Text>
                    <StatusBadge label="0 Terlambat" tone="success" />
                  </View>
                  <Text
                    style={{
                      fontFamily: AppFonts.sans,
                      fontSize: 19,
                      fontWeight: '800',
                      color: colors.onPanel,
                    }}
                  >
                    Laporan Praktikum Basis Data
                  </Text>
                  <Text
                    style={[
                      uiTextStyles.bodySmall,
                      { color: 'rgba(248, 250, 252, 0.76)', marginTop: 4 },
                    ]}
                  >
                    19.00 – 20.00 WIB · 60 menit · Slot bebas bentrok
                  </Text>
                </View>

                {[
                  {
                    title: 'Bab 2 Landasan Teori',
                    meta: 'Metodologi Penelitian · Besok 23.59 WIB',
                    dur: '45 mnt',
                    bg: colors.pastelGreenBg,
                    fg: colors.pastelGreenFg,
                    icon: 'tasks' as DesignIconName,
                  },
                  {
                    title: 'Ringkasan Jurnal Etika Profesi',
                    meta: 'Etika Profesi · 2 hari lagi',
                    dur: '30 mnt',
                    bg: colors.pastelSkyBg,
                    fg: colors.pastelSkyFg,
                    icon: 'calendar' as DesignIconName,
                  },
                ].map((row) => (
                  <View
                    key={row.title}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      backgroundColor: colors.surface,
                      borderWidth: 1,
                      borderColor: colors.border,
                      borderRadius: 16,
                      padding: 13,
                      gap: 12,
                    }}
                  >
                    <View
                      style={{
                        width: 38,
                        height: 38,
                        borderRadius: 19,
                        backgroundColor: row.bg,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <DesignIcon name={row.icon} size={18} color={row.fg} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[
                          uiTextStyles.bodyMedium,
                          { color: colors.ink, fontWeight: '700' },
                        ]}
                      >
                        {row.title}
                      </Text>
                      <Text
                        style={[
                          uiTextStyles.bodySmall,
                          { color: colors.inkSecondary },
                        ]}
                      >
                        {row.meta}
                      </Text>
                    </View>
                    <Text
                      style={[
                        uiTextStyles.bodySmall,
                        {
                          color: colors.primary,
                          fontWeight: '800',
                          fontVariant: ['tabular-nums'],
                        },
                      ]}
                    >
                      {row.dur}
                    </Text>
                  </View>
                ))}
              </View>
            ) : showcaseTab === 'focus' ? (
              <View
                style={{
                  backgroundColor: colors.panel,
                  borderRadius: 20,
                  padding: 20,
                  alignItems: 'center',
                  gap: 12,
                }}
              >
                <StatusBadge label="POMODORO 25/5 · FOKUS" tone="success" />
                <Text
                  style={[
                    uiTextStyles.mono,
                    {
                      fontSize: 50,
                      lineHeight: 56,
                      fontWeight: '800',
                      color: colors.onPanel,
                      fontVariant: ['tabular-nums'],
                    },
                  ]}
                >
                  25:00
                </Text>
                <Text
                  style={[
                    uiTextStyles.bodySmall,
                    { color: 'rgba(248, 250, 252, 0.78)' },
                  ]}
                >
                  Suara ambient aktif: {previewSound} · Bel transisi aktif
                </Text>
                <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                  {(['Hujan Tenang', 'Deep Focus', 'Suasana Kafe'] as const).map(
                    (snd) => {
                      const active = previewSound === snd;
                      return (
                        <Pressable
                          key={snd}
                          onPress={() => setPreviewSound(snd)}
                          style={{
                            paddingHorizontal: 12,
                            paddingVertical: 6,
                            borderRadius: 999,
                            backgroundColor: active
                              ? colors.accent
                              : colors.panelMuted,
                          }}
                        >
                          <Text
                            style={{
                              fontFamily: AppFonts.sans,
                              fontSize: 12,
                              fontWeight: '700',
                              color: active ? colors.onAccent : colors.onPanel,
                            }}
                          >
                            {snd}
                          </Text>
                        </Pressable>
                      );
                    },
                  )}
                </View>
              </View>
            ) : (
              <View style={{ gap: 12 }}>
                <View
                  style={{
                    backgroundColor: colors.surface,
                    borderWidth: 1,
                    borderColor: colors.border,
                    borderRadius: 18,
                    padding: 16,
                    gap: 10,
                  }}
                >
                  <View
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <Text
                      style={[
                        uiTextStyles.titleMedium,
                        { color: colors.ink, fontWeight: '800' },
                      ]}
                    >
                      Paket Tugas Kelas TI-4A
                    </Text>
                    <StatusBadge label="4 Tugas" tone="info" />
                  </View>
                  <Text
                    style={[
                      uiTextStyles.bodySmall,
                      { color: colors.inkSecondary },
                    ]}
                  >
                    Tempel pesan dari grup WA atau klik tautan impor — otomatis
                    mendeteksi duplikat dan menyusun jadwal.
                  </Text>
                  <View
                    style={{
                      backgroundColor: colors.primarySoft,
                      padding: 12,
                      borderRadius: 12,
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <DesignIcon
                      name="checkCircle"
                      size={16}
                      color={colors.onPrimarySoft}
                    />
                    <Text
                      style={[
                        uiTextStyles.bodySmall,
                        { color: colors.onPrimarySoft, fontWeight: '700' },
                      ]}
                    >
                      3 tugas baru siap diimpor · 1 sudah ada di daftarmu
                    </Text>
                  </View>
                </View>
              </View>
            )}
          </View>
        </View>
      </View>

      {/* Asymmetric Bento Feature Showcase */}
      <View style={{ marginBottom: 32 }}>
        <View style={{ marginBottom: 16 }}>
          <Text
            style={[
              uiTextStyles.bodySmall,
              { color: colors.primary, fontWeight: '800', letterSpacing: 0.8 },
            ]}
          >
            FITUR UNGGULAN
          </Text>
          <Text
            style={{
              fontFamily: AppFonts.sans,
              fontSize: 28,
              fontWeight: '800',
              letterSpacing: -0.5,
              color: colors.ink,
              marginTop: 4,
            }}
          >
            Dirancang untuk ritme kuliah yang nyata
          </Text>
        </View>

        <View style={{ flexDirection: 'row', gap: 14, marginBottom: 14 }}>
          {/* Wide Highlight Dark Card */}
          <View
            style={{
              flex: 1.4,
              backgroundColor: colors.panel,
              borderRadius: 24,
              padding: 24,
              justifyContent: 'space-between',
            }}
          >
            <View>
              <View style={{ alignSelf: 'flex-start', marginBottom: 14 }}>
                <StatusBadge label="STUDIO FOKUS BARU" tone="success" />
              </View>
              <Text
                style={{
                  fontFamily: AppFonts.sans,
                  fontSize: 24,
                  lineHeight: 32,
                  fontWeight: '800',
                  color: colors.onPanel,
                  marginBottom: 10,
                }}
              >
                Pomodoro 25/5 & 50/10 dengan suara ambient bawaan.
              </Text>
              <Text
                style={[
                  uiTextStyles.bodyMedium,
                  { color: 'rgba(248, 250, 252, 0.78)', lineHeight: 23 },
                ]}
              >
                Tanpa buka tab YouTube yang bikin terdistraksi. Pilih Hujan
                Tenang, Deep Focus, Suasana Kafe, atau Angin Malam langsung di
                dalam sesi belajarmu.
              </Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 18 }}>
              {['Hujan Tenang', 'Deep Focus', 'Bel Transisi'].map((chip) => (
                <View
                  key={chip}
                  style={{
                    backgroundColor: colors.panelMuted,
                    paddingHorizontal: 12,
                    paddingVertical: 6,
                    borderRadius: 999,
                  }}
                >
                  <Text
                    style={{
                      fontFamily: AppFonts.sans,
                      fontSize: 12,
                      fontWeight: '700',
                      color: colors.gradientStart,
                    }}
                  >
                    {chip}
                  </Text>
                </View>
              ))}
            </View>
          </View>

          {/* Stacked Right Cards */}
          <View style={{ flex: 1, gap: 14 }}>
            <PaperCard style={{ flex: 1, marginBottom: 0 }}>
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 20,
                  backgroundColor: colors.pastelAmberBg,
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: 10,
                }}
              >
                <DesignIcon
                  name="refresh"
                  size={20}
                  color={colors.pastelAmberFg}
                />
              </View>
              <Text
                style={[
                  uiTextStyles.titleMedium,
                  { color: colors.ink, fontWeight: '800', marginBottom: 4 },
                ]}
              >
                Zero-Guilt Reschedule
              </Text>
              <Text
                style={[
                  uiTextStyles.bodySmall,
                  { color: colors.inkSecondary, lineHeight: 20 },
                ]}
              >
                Hari ini lagi padat atau kelelahan? Geser sisa sesi hari ini ke
                hari lain dengan simulasi dampak langsung.
              </Text>
            </PaperCard>

            <PaperCard style={{ flex: 1, marginBottom: 0 }}>
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 20,
                  backgroundColor: colors.pastelIndigoBg,
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: 10,
                }}
              >
                <DesignIcon
                  name="upload"
                  size={20}
                  color={colors.pastelIndigoFg}
                />
              </View>
              <Text
                style={[
                  uiTextStyles.titleMedium,
                  { color: colors.ink, fontWeight: '800', marginBottom: 4 },
                ]}
              >
                Impor Tugas Sekelas
              </Text>
              <Text
                style={[
                  uiTextStyles.bodySmall,
                  { color: colors.inkSecondary, lineHeight: 20 },
                ]}
              >
                Kirim daftar deadline ke grup WA kelas — teman lain tinggal klik
                1 tautan untuk langsung masuk ke jadwal mereka.
              </Text>
            </PaperCard>
          </View>
        </View>

        {/* Bottom 2-Column Feature Row */}
        <View style={{ flexDirection: 'row', gap: 14 }}>
          <PaperCard style={{ flex: 1, marginBottom: 0 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 21,
                  backgroundColor: colors.pastelGreenBg,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <DesignIcon name="clock" size={20} color={colors.pastelGreenFg} />
              </View>
              <View style={{ flex: 1 }}>
                <Text
                  style={[
                    uiTextStyles.titleMedium,
                    { color: colors.ink, fontWeight: '800' },
                  ]}
                >
                  Setup Pertama 30 Detik + Pemecah Tugas
                </Text>
                <Text
                  style={[
                    uiTextStyles.bodySmall,
                    { color: colors.inkSecondary, marginTop: 2 },
                  ]}
                >
                  Pilih jam luang & 1 tugas pertama, jadwal 14 hari langsung jadi.
                  Tugas besar juga bisa dipecah jadi langkah kecil dalam 1 ketukan.
                </Text>
              </View>
            </View>
          </PaperCard>

          <PaperCard style={{ flex: 1, marginBottom: 0 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 21,
                  backgroundColor: colors.pastelSkyBg,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <DesignIcon name="bell" size={20} color={colors.pastelSkyFg} />
              </View>
              <View style={{ flex: 1 }}>
                <Text
                  style={[
                    uiTextStyles.titleMedium,
                    { color: colors.ink, fontWeight: '800' },
                  ]}
                >
                  Morning Brief 07.00 WIB via Email & WhatsApp
                </Text>
                <Text
                  style={[
                    uiTextStyles.bodySmall,
                    { color: colors.inkSecondary, marginTop: 2 },
                  ]}
                >
                  Bangun pagi langsung tahu jadwal fokus hari ini dan deadline
                  terdekat tanpa harus membuka banyak catatan.
                </Text>
              </View>
            </View>
          </PaperCard>
        </View>
      </View>

      {/* 3-Step Flow */}
      <View style={{ marginBottom: 32 }}>
        <Text
          style={{
            fontFamily: AppFonts.sans,
            fontSize: 24,
            fontWeight: '800',
            color: colors.ink,
            marginBottom: 14,
          }}
        >
          Mulai teratur dalam 3 langkah sederhana
        </Text>
        <View style={{ flexDirection: 'row', gap: 14 }}>
          {STEPS.map((step) => (
            <PaperCard key={step.num} style={{ flex: 1, marginBottom: 0 }}>
              <View
                style={{
                  alignSelf: 'flex-start',
                  backgroundColor: colors.primarySoft,
                  paddingHorizontal: 10,
                  paddingVertical: 4,
                  borderRadius: 999,
                  marginBottom: 12,
                }}
              >
                <Text
                  style={[
                    uiTextStyles.mono,
                    {
                      color: colors.onPrimarySoft,
                      fontSize: 12,
                      fontWeight: '800',
                    },
                  ]}
                >
                  LANGKAH {step.num}
                </Text>
              </View>
              <Text
                style={[
                  uiTextStyles.titleMedium,
                  { color: colors.ink, fontWeight: '800', marginBottom: 6 },
                ]}
              >
                {step.title}
              </Text>
              <Text
                style={[
                  uiTextStyles.bodySmall,
                  { color: colors.inkSecondary, lineHeight: 21 },
                ]}
              >
                {step.body}
              </Text>
            </PaperCard>
          ))}
        </View>
      </View>

      {/* Final CTA Banner */}
      <View
        style={{
          backgroundColor: colors.panel,
          borderRadius: 28,
          padding: 32,
          marginBottom: 24,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 24,
        }}
      >
        <View style={{ flex: 1 }}>
          <Text
            style={{
              fontFamily: AppFonts.sans,
              fontSize: 28,
              lineHeight: 36,
              fontWeight: '800',
              color: colors.onPanel,
              marginBottom: 8,
            }}
          >
            Siap kuliah lebih tenang tanpa sistem kebut semalam?
          </Text>
          <Text
            style={[
              uiTextStyles.bodyMedium,
              { color: 'rgba(248, 250, 252, 0.78)', maxWidth: 560 },
            ]}
          >
            Masuk dengan akun Google untuk sinkronisasi cloud & Morning Brief
            otomatis, atau jelajahi langsung lewat mode demo lokal.
          </Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <AppButton
            label="Masuk ke WaktuTugas"
            icon="arrowRight"
            onPress={() => router.push('/login')}
          />
          <AppButton
            label="Coba Demo"
            icon="play"
            secondary
            onPress={handleTryDemo}
          />
        </View>
      </View>

      {/* Footer */}
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 12,
          paddingVertical: 14,
          borderTopWidth: 1,
          borderTopColor: colors.border,
        }}
      >
        <Text style={[uiTextStyles.bodySmall, { color: colors.inkMuted }]}>
          WaktuTugas · Perencana jadwal belajar mahasiswa
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <Link
            href="/privacy"
            style={[
              uiTextStyles.bodySmall,
              { color: colors.inkSecondary, textDecorationLine: 'underline' },
            ]}
          >
            Kebijakan Privasi
          </Link>
          <Link
            href="/terms"
            style={[
              uiTextStyles.bodySmall,
              { color: colors.inkSecondary, textDecorationLine: 'underline' },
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
  mobileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 10,
  },
  desktopNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 20,
    borderWidth: 1,
    marginBottom: 22,
  },
  heroBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 28,
    borderWidth: 1,
    padding: 32,
    marginBottom: 32,
    gap: 24,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navGhostBtn: {
    height: 38,
    paddingHorizontal: 16,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navLoginBtn: {
    height: 38,
    paddingHorizontal: 18,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
