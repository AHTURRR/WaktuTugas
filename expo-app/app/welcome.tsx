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
  readonly tag: string;
  readonly title: string;
  readonly description: string;
  readonly accentKey: 'primary' | 'pastelSkyFg' | 'pastelAmberFg';
}

const MOBILE_SLIDES: readonly MobileSlide[] = [
  {
    id: 'schedule',
    tag: '1 dari 3 · Jadwal Otomatis',
    title: 'Catat tugasmu, jadwal belajar langsung jadi.',
    description:
      'Cukup masukkan deadline tugas dan jam kosongmu. Aplikasi otomatis membagi kapan kamu harus mulai mencicil agar tidak mepet.',
    accentKey: 'primary',
  },
  {
    id: 'timer',
    tag: '2 dari 3 · Timer Belajar',
    title: 'Belajar lebih fokus pakai timer & suara hujan.',
    description:
      'Gunakan timer 25 menit fokus dan 5 menit istirahat, ditemani suara hujan atau kafe biar tidak gampang terdistraksi.',
    accentKey: 'pastelSkyFg',
  },
  {
    id: 'remind',
    tag: '3 dari 3 · Fleksibel & Pengingat',
    title: 'Ada pengingat jam 7 pagi & jadwal bisa digeser.',
    description:
      'Tiap pagi dapat ringkasan tugas di Email atau WhatsApp. Kalau hari ini lagi capek, jadwalnya tinggal geser ke besok.',
    accentKey: 'pastelAmberFg',
  },
];

interface SimpleBenefit {
  readonly icon: DesignIconName;
  readonly title: string;
  readonly body: string;
  readonly bgKey:
    | 'pastelGreenBg'
    | 'pastelSkyBg'
    | 'pastelAmberBg'
    | 'pastelIndigoBg';
  readonly fgKey:
    | 'pastelGreenFg'
    | 'pastelSkyFg'
    | 'pastelAmberFg'
    | 'pastelIndigoFg';
}

const BENEFITS: readonly SimpleBenefit[] = [
  {
    icon: 'calendar',
    title: 'Jadwal otomatis bebas bentrok',
    body: 'Tulis deadline tugas dan jam kosongmu. WaktuTugas otomatis mengatur jam belajar agar tidak bertabrakan dengan jadwal kuliah.',
    bgKey: 'pastelGreenBg',
    fgKey: 'pastelGreenFg',
  },
  {
    icon: 'play',
    title: 'Timer belajar + suara penenang',
    body: 'Belajar 25 menit, istirahat 5 menit, ditemani suara hujan lembut atau kafe langsung di dalam aplikasi tanpa buka tab lain.',
    bgKey: 'pastelSkyBg',
    fgKey: 'pastelSkyFg',
  },
  {
    icon: 'refresh',
    title: 'Lagi capek? Geser jadwal sekali klik',
    body: 'Kalau hari ini mendadak sibuk atau lelah, kamu bisa memindahkan jadwal belajar hari ini ke besok tanpa merusak deadline.',
    bgKey: 'pastelAmberBg',
    fgKey: 'pastelAmberFg',
  },
  {
    icon: 'bell',
    title: 'Pengingat pagi & bagi tugas sekelas',
    body: 'Terima pesan pengingat tiap jam 7 pagi lewat Email atau WhatsApp, dan kirim daftar tugas ke grup WA kelas dalam 1 tautan.',
    bgKey: 'pastelIndigoBg',
    fgKey: 'pastelIndigoFg',
  },
];

const SIMPLE_STEPS = [
  {
    num: '1',
    title: 'Masukkan tugas & jam kosong',
    body: 'Tulis deadline tugasmu, atau impor langsung dari tautan teman sekelas dan Google Calendar.',
  },
  {
    num: '2',
    title: 'Jadwal belajar langsung tersusun',
    body: 'Tugas yang berat otomatis dibagi jadi beberapa sesi belajar singkat yang lebih ringan.',
  },
  {
    num: '3',
    title: 'Mulai belajar & terima pengingat',
    body: 'Nyalakan timer belajar saat waktunya tiba, dan terima pengingat otomatis lewat Email atau WA.',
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
  const [previewSound, setPreviewSound] = useState<
    'Suara Hujan' | 'Suasana Kafe' | 'Hening'
  >('Suara Hujan');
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
  // TAMPILAN MOBILE: 3 Slide Swipe yang Bersih & Mudah Dipahami
  // =========================================================================
  if (!isDesktop) {
    const isLastSlide = slideIndex === MOBILE_SLIDES.length - 1;

    return (
      <View
        style={{
          flex: 1,
          backgroundColor: colors.canvas,
          paddingTop: Math.max(14, insets.top + 8),
          paddingBottom: Math.max(18, insets.bottom + 10),
        }}
      >
        {/* Header Mobile */}
        <View style={styles.mobileHeader}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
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

        {/* Konten Swipe */}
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
                paddingHorizontal: 24,
                justifyContent: 'center',
              }}
            >
              {/* Kartu Contoh Visual */}
              <View
                style={{
                  borderRadius: 24,
                  padding: 20,
                  backgroundColor: idx === 1 ? colors.panel : colors.surface,
                  borderWidth: 1,
                  borderColor: idx === 1 ? colors.panelMuted : colors.border,
                  marginBottom: 28,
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
                      <Text
                        style={[
                          uiTextStyles.titleMedium,
                          { color: colors.ink, fontWeight: '800' },
                        ]}
                      >
                        Jadwal Hari Ini
                      </Text>
                      <StatusBadge label="Semua aman" tone="success" />
                    </View>
                    {[
                      { name: 'Laporan Basis Data', time: '19.00 – 20.00 WIB' },
                      { name: 'Makalah Etika Profesi', time: '20.30 – 21.15 WIB' },
                    ].map((item) => (
                      <View
                        key={item.name}
                        style={{
                          backgroundColor: colors.surfaceMuted,
                          borderRadius: 14,
                          padding: 13,
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                        }}
                      >
                        <Text
                          style={[
                            uiTextStyles.bodyMedium,
                            { color: colors.ink, fontWeight: '700' },
                          ]}
                        >
                          {item.name}
                        </Text>
                        <Text
                          style={[
                            uiTextStyles.bodySmall,
                            { color: colors.primary, fontWeight: '700' },
                          ]}
                        >
                          {item.time}
                        </Text>
                      </View>
                    ))}
                  </View>
                ) : idx === 1 ? (
                  <View style={{ alignItems: 'center', gap: 10, paddingVertical: 6 }}>
                    <StatusBadge label="Fokus 25 Menit" tone="success" />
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
                        { color: 'rgba(248, 250, 252, 0.8)' },
                      ]}
                    >
                      Suara Hujan aktif · Istirahat otomatis 5 menit
                    </Text>
                  </View>
                ) : (
                  <View style={{ gap: 12 }}>
                    <View
                      style={{
                        backgroundColor: colors.surfaceMuted,
                        borderRadius: 14,
                        padding: 13,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                      }}
                    >
                      <View>
                        <Text
                          style={[
                            uiTextStyles.bodyMedium,
                            { color: colors.ink, fontWeight: '700' },
                          ]}
                        >
                          Pengingat Pagi 07.00
                        </Text>
                        <Text
                          style={[
                            uiTextStyles.bodySmall,
                            { color: colors.inkSecondary },
                          ]}
                        >
                          Kirim jadwal hari ini ke Email & WA
                        </Text>
                      </View>
                      <StatusBadge label="Otomatis" tone="info" />
                    </View>
                    <View
                      style={{
                        backgroundColor: colors.primarySoft,
                        borderRadius: 14,
                        padding: 13,
                        alignItems: 'center',
                      }}
                    >
                      <Text
                        style={[
                          uiTextStyles.bodySmall,
                          { color: colors.onPrimarySoft, fontWeight: '700' },
                        ]}
                      >
                        Hari lagi berat? Geser jadwal ke besok sekali klik
                      </Text>
                    </View>
                  </View>
                )}
              </View>

              {/* Teks Penjelasan Singkat & Jelas */}
              <Text
                style={{
                  fontFamily: AppFonts.sans,
                  fontSize: 13,
                  fontWeight: '700',
                  color: colors[slide.accentKey],
                  marginBottom: 8,
                }}
              >
                {slide.tag}
              </Text>
              <Text
                style={{
                  fontFamily: AppFonts.sans,
                  fontSize: 26,
                  lineHeight: 33,
                  fontWeight: '800',
                  letterSpacing: -0.4,
                  color: colors.ink,
                  marginBottom: 12,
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

        {/* Navigasi Bawah */}
        <View style={{ paddingHorizontal: 24, gap: 14 }}>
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
                  accessibilityLabel={`Halaman ${idx + 1}`}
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
                label="Mulai Pakai Gratis"
                icon="arrowRight"
                onPress={() => router.push('/login')}
              />
              <AppButton
                label="Coba Tanpa Login"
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

          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'center',
              alignItems: 'center',
              gap: 12,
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
  // TAMPILAN WEBSITE DESKTOP: Rapi, Lega, Mudah Dipahami Sekali Baca
  // =========================================================================
  return (
    <PageContent wide>
      {/* 1. Header Sederhana */}
      <View
        style={[
          styles.desktopNav,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
          },
        ]}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View
            style={{
              width: 38,
              height: 38,
              borderRadius: 12,
              backgroundColor: colors.panel,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <DesignIcon name="clock" size={20} color={colors.gradientStart} />
          </View>
          <Text
            style={{
              fontFamily: AppFonts.sans,
              fontSize: 18,
              fontWeight: '800',
              color: colors.ink,
              letterSpacing: -0.3,
            }}
          >
            WaktuTugas
          </Text>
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
              { backgroundColor: colors.surfaceMuted },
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
              Coba Tanpa Login
            </Text>
          </Pressable>
          <Pressable
            onPress={() => router.push('/login')}
            accessibilityRole="button"
            style={[
              styles.navLoginBtn,
              { backgroundColor: colors.panel },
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
              Masuk
            </Text>
          </Pressable>
        </View>
      </View>

      {/* 2. Bagian Utama (Hero — 2 Kolom Seimbang) */}
      <View
        style={[
          styles.heroBanner,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
          },
        ]}
      >
        {/* Kiri: Pesan Utama */}
        <View style={{ flex: 1.05, justifyContent: 'center', paddingRight: 16 }}>
          <View style={{ alignSelf: 'flex-start', marginBottom: 16 }}>
            <StatusBadge
              label="Aplikasi pengatur jadwal tugas kuliah"
              tone="success"
            />
          </View>

          <Text
            style={{
              fontFamily: AppFonts.sans,
              fontSize: 42,
              lineHeight: 50,
              fontWeight: '800',
              letterSpacing: -0.9,
              color: colors.ink,
              marginBottom: 16,
            }}
          >
            Biar tugas kuliah nggak numpuk di{' '}
            <Text style={{ color: colors.primary }}>malam deadline.</Text>
          </Text>

          <Text
            style={{
              fontFamily: AppFonts.sans,
              fontSize: 16,
              lineHeight: 26,
              color: colors.inkSecondary,
              marginBottom: 28,
              maxWidth: 480,
            }}
          >
            Catat tugas dan jam kosongmu. WaktuTugas otomatis membagi kapan kamu
            harus mulai mencicil, lengkap dengan timer belajar dan pengingat
            Email atau WhatsApp.
          </Text>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
            <View style={{ minWidth: 185 }}>
              <AppButton
                label="Mulai Pakai Gratis"
                icon="arrowRight"
                onPress={() => router.push('/login')}
              />
            </View>
            <View style={{ minWidth: 175 }}>
              <AppButton
                label="Coba Tanpa Login"
                icon="play"
                secondary
                onPress={handleTryDemo}
              />
            </View>
          </View>
        </View>

        {/* Kanan: 1 Kartu Contoh Tampilan yang Bisa Diklik */}
        <View style={{ flex: 0.95 }}>
          <View
            style={{
              backgroundColor: colors.canvas,
              borderRadius: 22,
              borderWidth: 1,
              borderColor: colors.border,
              padding: 18,
              gap: 14,
            }}
          >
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
                  { id: 'today', label: 'Jadwal Hari Ini' },
                  { id: 'focus', label: 'Timer Belajar' },
                  { id: 'class', label: 'Kirim ke Teman' },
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
              <View style={{ gap: 10 }}>
                <View
                  style={{
                    backgroundColor: colors.panel,
                    borderRadius: 16,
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
                        fontSize: 12,
                        fontWeight: '700',
                        color: colors.gradientStart,
                      }}
                    >
                      JADWAL BERIKUTNYA
                    </Text>
                    <StatusBadge label="Semua aman" tone="success" />
                  </View>
                  <Text
                    style={{
                      fontFamily: AppFonts.sans,
                      fontSize: 18,
                      fontWeight: '800',
                      color: colors.onPanel,
                    }}
                  >
                    Laporan Praktikum Basis Data
                  </Text>
                  <Text
                    style={[
                      uiTextStyles.bodySmall,
                      { color: 'rgba(248, 250, 252, 0.78)', marginTop: 4 },
                    ]}
                  >
                    Hari ini, 19.00 – 20.00 WIB (60 menit)
                  </Text>
                </View>

                {[
                  {
                    title: 'Bab 2 Metodologi Penelitian',
                    sub: 'Deadline besok jam 23.59',
                    dur: '45 menit',
                  },
                  {
                    title: 'Ringkasan Jurnal Etika Profesi',
                    sub: 'Deadline 2 hari lagi',
                    dur: '30 menit',
                  },
                ].map((row) => (
                  <View
                    key={row.title}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      backgroundColor: colors.surface,
                      borderWidth: 1,
                      borderColor: colors.border,
                      borderRadius: 14,
                      padding: 13,
                    }}
                  >
                    <View>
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
                        {row.sub}
                      </Text>
                    </View>
                    <Text
                      style={[
                        uiTextStyles.bodySmall,
                        { color: colors.primary, fontWeight: '800' },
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
                  borderRadius: 18,
                  padding: 22,
                  alignItems: 'center',
                  gap: 12,
                }}
              >
                <StatusBadge label="Fokus 25 Menit · Istirahat 5 Menit" tone="success" />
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
                    { color: 'rgba(248, 250, 252, 0.8)' },
                  ]}
                >
                  Suara latar: {previewSound}
                </Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {(['Suara Hujan', 'Suasana Kafe', 'Hening'] as const).map(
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
              <View
                style={{
                  backgroundColor: colors.surface,
                  borderWidth: 1,
                  borderColor: colors.border,
                  borderRadius: 18,
                  padding: 18,
                  gap: 12,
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
                    Daftar Tugas Kelas TI-4A
                  </Text>
                  <StatusBadge label="4 Tugas" tone="info" />
                </View>
                <Text
                  style={[
                    uiTextStyles.bodySmall,
                    { color: colors.inkSecondary, lineHeight: 20 },
                  ]}
                >
                  Cukup satu orang yang mencatat tugas kelas, lalu bagikan
                  tautannya ke grup WA. Teman lain tinggal klik untuk langsung
                  masuk ke jadwal mereka.
                </Text>
                <View
                  style={{
                    backgroundColor: colors.primarySoft,
                    padding: 12,
                    borderRadius: 12,
                  }}
                >
                  <Text
                    style={[
                      uiTextStyles.bodySmall,
                      { color: colors.onPrimarySoft, fontWeight: '700' },
                    ]}
                  >
                    Tugas yang sudah kamu punya tidak akan dobel otomatis.
                  </Text>
                </View>
              </View>
            )}
          </View>
        </View>
      </View>

      {/* 3. 4 Manfaat Utama — Grid 2x2 Simetris & Lega */}
      <View style={{ marginBottom: 36 }}>
        <Text
          style={{
            fontFamily: AppFonts.sans,
            fontSize: 24,
            fontWeight: '800',
            color: colors.ink,
            marginBottom: 6,
          }}
        >
          Apa yang bisa dibantu WaktuTugas?
        </Text>
        <Text
          style={[
            uiTextStyles.bodyMedium,
            { color: colors.inkSecondary, marginBottom: 18 },
          ]}
        >
          Empat hal sederhana supaya tugas kuliah selesai tepat waktu tanpa panik.
        </Text>

        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            gap: 16,
          }}
        >
          {BENEFITS.map((item) => (
            <PaperCard
              key={item.title}
              style={{
                flexBasis: '48.5%',
                flexGrow: 1,
                padding: 20,
                marginBottom: 0,
              }}
            >
              <View
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 21,
                  backgroundColor: colors[item.bgKey],
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: 14,
                }}
              >
                <DesignIcon
                  name={item.icon}
                  size={20}
                  color={colors[item.fgKey]}
                />
              </View>
              <Text
                style={[
                  uiTextStyles.titleMedium,
                  { color: colors.ink, fontWeight: '800', marginBottom: 6 },
                ]}
              >
                {item.title}
              </Text>
              <Text
                style={[
                  uiTextStyles.bodyMedium,
                  { color: colors.inkSecondary, lineHeight: 22 },
                ]}
              >
                {item.body}
              </Text>
            </PaperCard>
          ))}
        </View>
      </View>

      {/* 4. Cara Pakai (3 Langkah Singkat) */}
      <View style={{ marginBottom: 36 }}>
        <Text
          style={{
            fontFamily: AppFonts.sans,
            fontSize: 24,
            fontWeight: '800',
            color: colors.ink,
            marginBottom: 16,
          }}
        >
          Cara pakainya gampang
        </Text>
        <View style={{ flexDirection: 'row', gap: 16 }}>
          {SIMPLE_STEPS.map((step) => (
            <PaperCard
              key={step.num}
              style={{ flex: 1, padding: 20, marginBottom: 0 }}
            >
              <View
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 16,
                  backgroundColor: colors.primarySoft,
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: 12,
                }}
              >
                <Text
                  style={{
                    fontFamily: AppFonts.sans,
                    fontSize: 15,
                    fontWeight: '800',
                    color: colors.onPrimarySoft,
                  }}
                >
                  {step.num}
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

      {/* 5. Ajakan Masuk Sederhana */}
      <View
        style={{
          backgroundColor: colors.panel,
          borderRadius: 24,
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
              fontSize: 26,
              lineHeight: 34,
              fontWeight: '800',
              color: colors.onPanel,
              marginBottom: 6,
            }}
          >
            Yuk mulai atur tugasmu hari ini.
          </Text>
          <Text
            style={[
              uiTextStyles.bodyMedium,
              { color: 'rgba(248, 250, 252, 0.8)' },
            ]}
          >
            Gratis dipakai. Bisa langsung masuk pakai akun Google atau coba dulu
            tanpa login.
          </Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <AppButton
            label="Masuk Pakai Google"
            icon="arrowRight"
            onPress={() => router.push('/login')}
          />
          <AppButton
            label="Coba Dulu"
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
          WaktuTugas · Pengatur jadwal tugas kuliah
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
    borderRadius: 18,
    borderWidth: 1,
    marginBottom: 24,
  },
  heroBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 24,
    borderWidth: 1,
    padding: 32,
    marginBottom: 36,
    gap: 28,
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
