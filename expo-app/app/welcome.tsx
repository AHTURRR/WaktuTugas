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

const COBALT = '#3B49FF';
const YELLOW = '#FFD426';
const MIDNIGHT = '#131229';
const BLUSH = '#FFD6EC';
const MINT = '#C6F6D5';

const BENEFITS: ReadonlyArray<{
  icon: DesignIconName;
  title: string;
  body: string;
  bg: string;
  fg: string;
}> = [
  {
    icon: 'calendar',
    title: 'Jadwal otomatis bebas bentrok',
    body: 'Tulis deadline tugas dan jam kosongmu. WaktuTugas otomatis mengatur jam belajar agar tidak bertabrakan dengan kelas.',
    bg: '#DCE2FF',
    fg: '#2B38D6',
  },
  {
    icon: 'play',
    title: 'Timer belajar + suara penenang',
    body: 'Fokus 25 menit, istirahat 5 menit, ditemani suara hujan lembut atau suasana kafe langsung di dalam aplikasi.',
    bg: '#FFF4C2',
    fg: '#8A6100',
  },
  {
    icon: 'refresh',
    title: 'Lagi capek? Geser jadwal sekali klik',
    body: 'Kalau hari ini mendadak sibuk atau lelah, pindahkan jadwal belajar hari ini ke besok tanpa merusak deadline.',
    bg: '#FFD6EC',
    fg: '#B81450',
  },
  {
    icon: 'bell',
    title: 'Pengingat jam 7 pagi & bagi tugas',
    body: 'Terima pesan pengingat tiap pagi lewat Email atau WhatsApp, dan kirim daftar tugas ke grup WA kelas dalam 1 tautan.',
    bg: '#C6F6D5',
    fg: '#0F6E3C',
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
    title: 'Jadwal belajar langsung jadi',
    body: 'Tugas besar otomatis dibagi jadi sesi belajar singkat agar tidak menumpuk di akhir.',
  },
  {
    num: '3',
    title: 'Fokus belajar & terima pengingat',
    body: 'Nyalakan timer belajar saat waktunya tiba, plus terima pengingat otomatis lewat Email atau WA.',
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
    const clamped = Math.max(0, Math.min(2, idx));
    setSlideIndex(clamped);
    scrollRef.current?.scrollTo({ x: clamped * width, animated: true });
  };

  const handleMobileScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const page = Math.round(e.nativeEvent.contentOffset.x / Math.max(1, width));
    if (page !== slideIndex && page >= 0 && page <= 2) {
      setSlideIndex(page);
    }
  };

  // =========================================================================
  // MOBILE VIEW: 3-Slide Swipe (Cobalt Splash -> Light Glass -> Midnight Dark)
  // =========================================================================
  if (!isDesktop) {
    const isSlideCobalt = slideIndex === 0;
    const isSlideDark = slideIndex === 2;
    const isDarkBackdrop = isSlideCobalt || isSlideDark;
    const screenBg = isSlideCobalt
      ? COBALT
      : isSlideDark
        ? MIDNIGHT
        : colors.canvas;

    return (
      <View
        style={{
          flex: 1,
          backgroundColor: screenBg,
          paddingTop: Math.max(14, insets.top + 8),
          paddingBottom: Math.max(18, insets.bottom + 10),
        }}
      >
        {/* Top Bar */}
        <View style={styles.mobileHeader}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
            <View
              style={{
                width: 34,
                height: 34,
                borderRadius: 11,
                backgroundColor: YELLOW,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <DesignIcon name="clock" size={18} color={MIDNIGHT} />
            </View>
            <Text
              style={{
                fontFamily: AppFonts.sans,
                fontSize: 18,
                fontWeight: '800',
                color: isDarkBackdrop ? '#FFFFFF' : colors.ink,
                letterSpacing: -0.4,
              }}
            >
              WaktuTugas
            </Text>
          </View>

          <Pressable
            onPress={() => router.push('/login')}
            style={{
              paddingHorizontal: 14,
              paddingVertical: 7,
              borderRadius: 999,
              borderWidth: 1,
              borderColor: isDarkBackdrop
                ? 'rgba(255,255,255,0.28)'
                : colors.border,
              backgroundColor: isDarkBackdrop
                ? 'rgba(255,255,255,0.12)'
                : colors.surface,
            }}
          >
            <Text
              style={{
                fontFamily: AppFonts.sans,
                fontSize: 13,
                fontWeight: '700',
                color: isDarkBackdrop ? '#FFFFFF' : colors.ink,
              }}
            >
              Masuk
            </Text>
          </Pressable>
        </View>

        {/* Step Progress Bars (reference style) */}
        <View
          style={{
            flexDirection: 'row',
            gap: 6,
            paddingHorizontal: 22,
            marginBottom: 8,
          }}
        >
          {[0, 1, 2].map((i) => (
            <Pressable
              key={i}
              onPress={() => goToSlide(i)}
              style={{
                flex: 1,
                height: 4,
                borderRadius: 999,
                backgroundColor:
                  i <= slideIndex
                    ? isDarkBackdrop
                      ? YELLOW
                      : COBALT
                    : isDarkBackdrop
                      ? 'rgba(255,255,255,0.22)'
                      : colors.border,
              }}
            />
          ))}
        </View>

        {/* Horizontal Swipeable Slides */}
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
          {/* SLIDE 1: Electric Cobalt with Playful Tilted Cards */}
          <View
            style={{
              width,
              paddingHorizontal: 24,
              justifyContent: 'center',
            }}
          >
            <View style={{ marginBottom: 28, gap: 10 }}>
              {/* Tilted White Card */}
              <View
                style={{
                  backgroundColor: '#FFFFFF',
                  borderRadius: 20,
                  padding: 15,
                  width: '86%',
                  transform: [{ rotate: '-2.5deg' }],
                  shadowColor: MIDNIGHT,
                  shadowOpacity: 0.2,
                  shadowRadius: 16,
                  shadowOffset: { width: 0, height: 8 },
                  elevation: 5,
                }}
              >
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    marginBottom: 4,
                  }}
                >
                  <View
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: 4,
                      backgroundColor: COBALT,
                    }}
                  />
                  <Text
                    style={{
                      fontFamily: AppFonts.sans,
                      fontSize: 11,
                      fontWeight: '700',
                      color: '#636285',
                    }}
                  >
                    WaktuTugas · baru saja
                  </Text>
                </View>
                <Text
                  style={{
                    fontFamily: AppFonts.sans,
                    fontSize: 15,
                    fontWeight: '800',
                    color: MIDNIGHT,
                  }}
                >
                  3 tugas minggu ini sudah dibagi ke jam kosongmu.
                </Text>
              </View>

              {/* Tilted Butter Yellow Card */}
              <View
                style={{
                  backgroundColor: YELLOW,
                  borderRadius: 22,
                  padding: 16,
                  width: '88%',
                  alignSelf: 'flex-end',
                  transform: [{ rotate: '2deg' }],
                  shadowColor: MIDNIGHT,
                  shadowOpacity: 0.22,
                  shadowRadius: 18,
                  shadowOffset: { width: 0, height: 8 },
                  elevation: 6,
                }}
              >
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    marginBottom: 6,
                  }}
                >
                  <View
                    style={{
                      backgroundColor: MIDNIGHT,
                      paddingHorizontal: 8,
                      paddingVertical: 3,
                      borderRadius: 999,
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: AppFonts.mono,
                        fontSize: 11,
                        fontWeight: '700',
                        color: '#FFFFFF',
                      }}
                    >
                      19.00 WIB
                    </Text>
                  </View>
                  <Text
                    style={{
                      fontFamily: AppFonts.sans,
                      fontSize: 11,
                      fontWeight: '700',
                      color: MIDNIGHT,
                    }}
                  >
                    60 menit
                  </Text>
                </View>
                <Text
                  style={{
                    fontFamily: AppFonts.sans,
                    fontSize: 17,
                    fontWeight: '800',
                    color: MIDNIGHT,
                  }}
                >
                  Laporan Praktikum Basis Data
                </Text>
                <Text
                  style={{
                    fontFamily: AppFonts.sans,
                    fontSize: 12,
                    fontWeight: '600',
                    color: '#473B00',
                    marginTop: 2,
                  }}
                >
                  Bebas bentrok · Timer 25 menit siap
                </Text>
              </View>

              {/* Floating Blush & Mint Badges */}
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  marginTop: 4,
                }}
              >
                <View
                  style={{
                    backgroundColor: BLUSH,
                    paddingHorizontal: 12,
                    paddingVertical: 7,
                    borderRadius: 999,
                    transform: [{ rotate: '-2deg' }],
                  }}
                >
                  <Text
                    style={{
                      fontFamily: AppFonts.sans,
                      fontSize: 12,
                      fontWeight: '800',
                      color: MIDNIGHT,
                    }}
                  >
                    Timer + Suara Hujan
                  </Text>
                </View>
                <View
                  style={{
                    backgroundColor: MINT,
                    paddingHorizontal: 12,
                    paddingVertical: 7,
                    borderRadius: 999,
                    transform: [{ rotate: '2deg' }],
                  }}
                >
                  <Text
                    style={{
                      fontFamily: AppFonts.sans,
                      fontSize: 12,
                      fontWeight: '800',
                      color: '#0F5132',
                    }}
                  >
                    0 tugas terlambat
                  </Text>
                </View>
              </View>
            </View>

            <Text
              style={{
                fontFamily: AppFonts.sans,
                fontSize: 30,
                lineHeight: 37,
                fontWeight: '800',
                letterSpacing: -0.6,
                color: '#FFFFFF',
                marginBottom: 10,
              }}
            >
              Biar tugas kuliah nggak numpuk di malam deadline.
            </Text>
            <Text
              style={{
                fontFamily: AppFonts.sans,
                fontSize: 15,
                lineHeight: 22,
                color: 'rgba(255, 255, 255, 0.86)',
              }}
            >
              Catat deadline dan jam kosongmu, jadwal belajar langsung jadi
              otomatis. Geser ke kiri untuk lihat caranya.
            </Text>
          </View>

          {/* SLIDE 2: Crisp iOS 27 Light Glass */}
          <View
            style={{
              width,
              paddingHorizontal: 24,
              justifyContent: 'center',
            }}
          >
            <Text
              style={{
                fontFamily: AppFonts.sans,
                fontSize: 27,
                lineHeight: 34,
                fontWeight: '800',
                letterSpacing: -0.5,
                color: colors.ink,
                marginBottom: 8,
              }}
            >
              Semua rapi di satu tempat.
            </Text>
            <Text
              style={[
                uiTextStyles.bodyMedium,
                { color: colors.inkSecondary, marginBottom: 20 },
              ]}
            >
              Fokus belajar pakai timer 25 menit, ditemani suara hujan biar
              nggak terdistraksi HP.
            </Text>

            <View style={{ gap: 10 }}>
              {[
                {
                  title: 'Timer Belajar 25/5',
                  sub: 'Fokus 25 menit, istirahat otomatis 5 menit',
                  bg: '#DCE2FF',
                  fg: '#2B38D6',
                  icon: 'play' as DesignIconName,
                },
                {
                  title: 'Suara Hujan & Kafe',
                  sub: 'Putar suara penenang langsung di dalam sesi',
                  bg: '#FFD6EC',
                  fg: '#B81450',
                  icon: 'bell' as DesignIconName,
                },
                {
                  title: 'Bagi Tugas ke Grup WA Kelas',
                  sub: 'Teman sekelas tinggal klik 1 tautan untuk impor',
                  bg: '#C6F6D5',
                  fg: '#0F6E3C',
                  icon: 'upload' as DesignIconName,
                },
              ].map((card) => (
                <View
                  key={card.title}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    backgroundColor: colors.surface,
                    borderWidth: 1.5,
                    borderColor: colors.border,
                    borderRadius: 20,
                    padding: 14,
                    gap: 12,
                  }}
                >
                  <View
                    style={{
                      width: 42,
                      height: 42,
                      borderRadius: 14,
                      backgroundColor: card.bg,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <DesignIcon name={card.icon} size={20} color={card.fg} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[
                        uiTextStyles.bodyMedium,
                        { color: colors.ink, fontWeight: '800' },
                      ]}
                    >
                      {card.title}
                    </Text>
                    <Text
                      style={[
                        uiTextStyles.bodySmall,
                        { color: colors.inkSecondary, marginTop: 2 },
                      ]}
                    >
                      {card.sub}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          </View>

          {/* SLIDE 3: Deep Midnight Dark with Cobalt & Yellow Bubbles */}
          <View
            style={{
              width,
              paddingHorizontal: 24,
              justifyContent: 'center',
            }}
          >
            <Text
              style={{
                fontFamily: AppFonts.sans,
                fontSize: 28,
                lineHeight: 35,
                fontWeight: '800',
                letterSpacing: -0.5,
                color: '#FFFFFF',
                marginBottom: 18,
              }}
            >
              Ada pengingat pagi & jadwal bisa digeser.
            </Text>

            <View style={{ gap: 12, marginBottom: 18 }}>
              <View
                style={{
                  backgroundColor: COBALT,
                  borderRadius: 20,
                  borderBottomLeftRadius: 6,
                  padding: 14,
                  width: '88%',
                }}
              >
                <Text
                  style={{
                    fontFamily: AppFonts.sans,
                    fontSize: 13.5,
                    lineHeight: 20,
                    fontWeight: '600',
                    color: '#FFFFFF',
                  }}
                >
                  Selamat pagi! Hari ini ada 2 jadwal belajar (19.00 WIB) dan 1
                  deadline besok.
                </Text>
              </View>

              <View
                style={{
                  backgroundColor: YELLOW,
                  borderRadius: 20,
                  borderBottomRightRadius: 6,
                  padding: 14,
                  width: '82%',
                  alignSelf: 'flex-end',
                }}
              >
                <Text
                  style={{
                    fontFamily: AppFonts.sans,
                    fontSize: 13.5,
                    lineHeight: 20,
                    fontWeight: '700',
                    color: MIDNIGHT,
                  }}
                >
                  Hari ini lagi capek banget — geser jadwal hari ini ke besok ya!
                </Text>
              </View>

              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {[
                  { label: 'Email 07.00', bg: BLUSH, fg: MIDNIGHT },
                  { label: 'WhatsApp 24/7', bg: YELLOW, fg: MIDNIGHT },
                  { label: 'Geser 1 Klik', bg: MINT, fg: '#0F5132' },
                ].map((chip) => (
                  <View
                    key={chip.label}
                    style={{
                      backgroundColor: chip.bg,
                      paddingHorizontal: 12,
                      paddingVertical: 6,
                      borderRadius: 999,
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: AppFonts.sans,
                        fontSize: 12,
                        fontWeight: '800',
                        color: chip.fg,
                      }}
                    >
                      {chip.label}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          </View>
        </ScrollView>

        {/* Bottom Action Bar */}
        <View style={{ paddingHorizontal: 24, gap: 10 }}>
          {slideIndex === 2 ? (
            <>
              <Pressable
                onPress={() => router.push('/login')}
                style={{
                  height: 52,
                  borderRadius: 999,
                  backgroundColor: YELLOW,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text
                  style={{
                    fontFamily: AppFonts.sans,
                    fontSize: 15,
                    fontWeight: '800',
                    color: MIDNIGHT,
                  }}
                >
                  Mulai Pakai Gratis
                </Text>
              </Pressable>
              <Pressable
                onPress={handleTryDemo}
                style={{
                  height: 46,
                  borderRadius: 999,
                  backgroundColor: 'rgba(255,255,255,0.12)',
                  borderWidth: 1,
                  borderColor: 'rgba(255,255,255,0.2)',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text
                  style={{
                    fontFamily: AppFonts.sans,
                    fontSize: 14,
                    fontWeight: '700',
                    color: '#FFFFFF',
                  }}
                >
                  Coba Tanpa Login
                </Text>
              </Pressable>
            </>
          ) : (
            <Pressable
              onPress={() => goToSlide(slideIndex + 1)}
              style={{
                height: 52,
                borderRadius: 999,
                backgroundColor: isSlideCobalt ? YELLOW : MIDNIGHT,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text
                style={{
                  fontFamily: AppFonts.sans,
                  fontSize: 15,
                  fontWeight: '800',
                  color: isSlideCobalt ? MIDNIGHT : '#FFFFFF',
                }}
              >
                {slideIndex === 0 ? 'Lanjut →' : 'Lihat Pengingat →'}
              </Text>
            </Pressable>
          )}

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
                {
                  color: isDarkBackdrop
                    ? 'rgba(255,255,255,0.72)'
                    : colors.inkMuted,
                  textDecorationLine: 'underline',
                },
              ]}
            >
              Kebijakan Privasi
            </Link>
            <Text
              style={[
                uiTextStyles.bodySmall,
                {
                  color: isDarkBackdrop
                    ? 'rgba(255,255,255,0.5)'
                    : colors.inkMuted,
                },
              ]}
            >
              ·
            </Text>
            <Link
              href="/terms"
              style={[
                uiTextStyles.bodySmall,
                {
                  color: isDarkBackdrop
                    ? 'rgba(255,255,255,0.72)'
                    : colors.inkMuted,
                  textDecorationLine: 'underline',
                },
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
  // DESKTOP WEB VIEW: iOS 27 Liquid Glass + Electric Cobalt / Yellow Showcase
  // =========================================================================
  return (
    <PageContent wide>
      {/* Floating iOS 27 Glass Navbar */}
      <View
        style={[
          styles.desktopNav,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
          },
          Platform.OS === 'web'
            ? ({
                backgroundColor: isDark
                  ? 'rgba(23, 22, 49, 0.82)'
                  : 'rgba(255, 255, 255, 0.84)',
                backdropFilter: 'blur(20px) saturate(180%)',
                boxShadow:
                  '0 8px 28px rgba(19, 18, 41, 0.06), inset 0 1px 0 rgba(255,255,255,0.85)',
              } as unknown as ViewStyle)
            : null,
        ]}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View
            style={{
              width: 38,
              height: 38,
              borderRadius: 12,
              backgroundColor: YELLOW,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <DesignIcon name="clock" size={20} color={MIDNIGHT} />
          </View>
          <Text
            style={{
              fontFamily: AppFonts.sans,
              fontSize: 19,
              fontWeight: '800',
              color: colors.ink,
              letterSpacing: -0.4,
            }}
          >
            WaktuTugas
          </Text>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Pressable
            onPress={() => setPreference(isDark ? 'light' : 'dark')}
            accessibilityRole="button"
            accessibilityLabel="Ubah tema"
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
              { backgroundColor: MIDNIGHT },
              Platform.OS === 'web' ? ({ cursor: 'pointer' } as ViewStyle) : null,
            ]}
          >
            <Text
              style={{
                fontFamily: AppFonts.sans,
                fontSize: 14,
                fontWeight: '700',
                color: '#FFFFFF',
              }}
            >
              Masuk
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Electric Cobalt Hero Banner (Reference DNA) */}
      <View
        style={[
          styles.heroBanner,
          {
            backgroundColor: COBALT,
          },
          Platform.OS === 'web'
            ? ({
                backgroundImage:
                  'linear-gradient(135deg, #3B49FF 0%, #2E3BE6 62%, #1C2399 100%)',
                boxShadow:
                  '0 24px 48px rgba(59, 73, 255, 0.28), inset 0 1px 0 rgba(255,255,255,0.28)',
              } as unknown as ViewStyle)
            : null,
        ]}
      >
        <View style={{ flex: 1.05, justifyContent: 'center', paddingRight: 18 }}>
          <View
            style={{
              alignSelf: 'flex-start',
              backgroundColor: 'rgba(255,255,255,0.16)',
              borderWidth: 1,
              borderColor: 'rgba(255,255,255,0.28)',
              paddingHorizontal: 12,
              paddingVertical: 5,
              borderRadius: 999,
              marginBottom: 16,
            }}
          >
            <Text
              style={{
                fontFamily: AppFonts.sans,
                fontSize: 12,
                fontWeight: '700',
                color: '#FFFFFF',
              }}
            >
              Pengatur jadwal tugas untuk mahasiswa Indonesia
            </Text>
          </View>

          <Text
            style={{
              fontFamily: AppFonts.sans,
              fontSize: 44,
              lineHeight: 52,
              fontWeight: '800',
              letterSpacing: -1.1,
              color: '#FFFFFF',
              marginBottom: 16,
            }}
          >
            Biar tugas kuliah nggak numpuk di{' '}
            <Text style={{ color: YELLOW }}>malam deadline.</Text>
          </Text>

          <Text
            style={{
              fontFamily: AppFonts.sans,
              fontSize: 16,
              lineHeight: 26,
              color: 'rgba(255, 255, 255, 0.86)',
              marginBottom: 28,
              maxWidth: 480,
            }}
          >
            Catat tugas dan jam kosongmu. WaktuTugas otomatis membagi kapan kamu
            harus mulai mencicil, lengkap dengan timer belajar, suara hujan, dan
            pengingat Email atau WhatsApp.
          </Text>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
            <Pressable
              onPress={() => router.push('/login')}
              style={[
                {
                  height: 50,
                  paddingHorizontal: 26,
                  borderRadius: 999,
                  backgroundColor: YELLOW,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 8,
                },
                Platform.OS === 'web'
                  ? ({
                      cursor: 'pointer',
                      boxShadow: '0 10px 24px rgba(255, 212, 38, 0.35)',
                    } as unknown as ViewStyle)
                  : null,
              ]}
            >
              <Text
                style={{
                  fontFamily: AppFonts.sans,
                  fontSize: 15,
                  fontWeight: '800',
                  color: MIDNIGHT,
                }}
              >
                Mulai Pakai Gratis
              </Text>
              <DesignIcon name="arrowRight" size={18} color={MIDNIGHT} />
            </Pressable>

            <Pressable
              onPress={handleTryDemo}
              style={[
                {
                  height: 50,
                  paddingHorizontal: 22,
                  borderRadius: 999,
                  backgroundColor: 'rgba(255, 255, 255, 0.16)',
                  borderWidth: 1,
                  borderColor: 'rgba(255, 255, 255, 0.3)',
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 8,
                },
                Platform.OS === 'web'
                  ? ({ cursor: 'pointer' } as ViewStyle)
                  : null,
              ]}
            >
              <DesignIcon name="play" size={16} color="#FFFFFF" />
              <Text
                style={{
                  fontFamily: AppFonts.sans,
                  fontSize: 15,
                  fontWeight: '700',
                  color: '#FFFFFF',
                }}
              >
                Coba Tanpa Login
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Interactive iOS 27 Frosted Glass Preview Card */}
        <View style={{ flex: 0.95 }}>
          <View
            style={[
              {
                backgroundColor: 'rgba(255, 255, 255, 0.94)',
                borderRadius: 24,
                padding: 18,
                gap: 14,
              },
              Platform.OS === 'web'
                ? ({
                    backdropFilter: 'blur(22px) saturate(180%)',
                    boxShadow:
                      '0 18px 40px rgba(19, 18, 41, 0.24), inset 0 1px 0 rgba(255,255,255,1)',
                  } as unknown as ViewStyle)
                : null,
            ]}
          >
            {/* Segmented Pill Toggle (Midnight + Butter Yellow active!) */}
            <View
              style={{
                flexDirection: 'row',
                backgroundColor: MIDNIGHT,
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
                        backgroundColor: active ? YELLOW : 'transparent',
                      },
                      Platform.OS === 'web'
                        ? ({ cursor: 'pointer' } as ViewStyle)
                        : null,
                    ]}
                  >
                    <Text
                      style={{
                        fontFamily: AppFonts.sans,
                        fontSize: 12.5,
                        fontWeight: '800',
                        color: active ? MIDNIGHT : 'rgba(255,255,255,0.78)',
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
                    backgroundColor: YELLOW,
                    borderRadius: 18,
                    padding: 16,
                  }}
                >
                  <View
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: 6,
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: AppFonts.mono,
                        fontSize: 11,
                        fontWeight: '700',
                        color: MIDNIGHT,
                      }}
                    >
                      19.00 – 20.00 WIB · 60 MENIT
                    </Text>
                    <View
                      style={{
                        backgroundColor: MIDNIGHT,
                        paddingHorizontal: 9,
                        paddingVertical: 3,
                        borderRadius: 999,
                      }}
                    >
                      <Text
                        style={{
                          fontFamily: AppFonts.sans,
                          fontSize: 11,
                          fontWeight: '700',
                          color: '#FFFFFF',
                        }}
                      >
                        Berikutnya
                      </Text>
                    </View>
                  </View>
                  <Text
                    style={{
                      fontFamily: AppFonts.sans,
                      fontSize: 18,
                      fontWeight: '800',
                      color: MIDNIGHT,
                    }}
                  >
                    Laporan Praktikum Basis Data
                  </Text>
                </View>

                {[
                  {
                    title: 'Bab 2 Metodologi Penelitian',
                    sub: 'Deadline besok 23.59',
                    dur: '45 mnt',
                    bg: BLUSH,
                  },
                  {
                    title: 'Ringkasan Jurnal Etika Profesi',
                    sub: 'Deadline 2 hari lagi',
                    dur: '30 mnt',
                    bg: MINT,
                  },
                ].map((row) => (
                  <View
                    key={row.title}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      backgroundColor: row.bg,
                      borderRadius: 16,
                      padding: 13,
                    }}
                  >
                    <View>
                      <Text
                        style={{
                          fontFamily: AppFonts.sans,
                          fontSize: 14,
                          fontWeight: '800',
                          color: MIDNIGHT,
                        }}
                      >
                        {row.title}
                      </Text>
                      <Text
                        style={{
                          fontFamily: AppFonts.sans,
                          fontSize: 12,
                          color: '#3B3A57',
                        }}
                      >
                        {row.sub}
                      </Text>
                    </View>
                    <Text
                      style={{
                        fontFamily: AppFonts.mono,
                        fontSize: 12,
                        fontWeight: '800',
                        color: MIDNIGHT,
                      }}
                    >
                      {row.dur}
                    </Text>
                  </View>
                ))}
              </View>
            ) : showcaseTab === 'focus' ? (
              <View
                style={{
                  backgroundColor: MIDNIGHT,
                  borderRadius: 18,
                  padding: 22,
                  alignItems: 'center',
                  gap: 12,
                }}
              >
                <StatusBadge
                  label="Fokus 25 Menit · Istirahat 5 Menit"
                  tone="warning"
                />
                <Text
                  style={[
                    uiTextStyles.mono,
                    {
                      fontSize: 48,
                      lineHeight: 54,
                      fontWeight: '800',
                      color: '#FFFFFF',
                      fontVariant: ['tabular-nums'],
                    },
                  ]}
                >
                  25:00
                </Text>
                <Text
                  style={[
                    uiTextStyles.bodySmall,
                    { color: 'rgba(255, 255, 255, 0.78)' },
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
                            backgroundColor: active ? YELLOW : '#222044',
                          }}
                        >
                          <Text
                            style={{
                              fontFamily: AppFonts.sans,
                              fontSize: 12,
                              fontWeight: '700',
                              color: active ? MIDNIGHT : '#FFFFFF',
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
                  backgroundColor: '#F6F7FB',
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
                    style={{
                      fontFamily: AppFonts.sans,
                      fontSize: 16,
                      fontWeight: '800',
                      color: MIDNIGHT,
                    }}
                  >
                    Daftar Tugas Kelas TI-4A
                  </Text>
                  <StatusBadge label="4 Tugas" tone="info" />
                </View>
                <Text
                  style={{
                    fontFamily: AppFonts.sans,
                    fontSize: 13,
                    lineHeight: 20,
                    color: '#4B4A68',
                  }}
                >
                  Cukup satu orang yang mencatat tugas kelas, lalu bagikan
                  tautannya ke grup WA. Teman lain tinggal klik untuk langsung
                  masuk ke jadwal mereka.
                </Text>
                <View
                  style={{
                    backgroundColor: MINT,
                    padding: 12,
                    borderRadius: 12,
                  }}
                >
                  <Text
                    style={{
                      fontFamily: AppFonts.sans,
                      fontSize: 12.5,
                      fontWeight: '700',
                      color: '#0F5132',
                    }}
                  >
                    Tugas yang sudah kamu punya tidak akan dobel otomatis.
                  </Text>
                </View>
              </View>
            )}
          </View>
        </View>
      </View>

      {/* 4 Manfaat Utama — Grid 2x2 Simetris & Lega */}
      <View style={{ marginBottom: 34 }}>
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

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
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
                  width: 44,
                  height: 44,
                  borderRadius: 15,
                  backgroundColor: item.bg,
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: 14,
                }}
              >
                <DesignIcon name={item.icon} size={21} color={item.fg} />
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

      {/* Cara Pakai (3 Langkah Singkat) */}
      <View style={{ marginBottom: 34 }}>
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
                  width: 34,
                  height: 34,
                  borderRadius: 12,
                  backgroundColor: YELLOW,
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
                    color: MIDNIGHT,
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

      {/* Final Midnight CTA Banner */}
      <View
        style={{
          backgroundColor: MIDNIGHT,
          borderRadius: 26,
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
              color: '#FFFFFF',
              marginBottom: 6,
            }}
          >
            Yuk mulai atur tugasmu hari ini.
          </Text>
          <Text
            style={[
              uiTextStyles.bodyMedium,
              { color: 'rgba(255, 255, 255, 0.78)' },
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
            highlighted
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
    paddingBottom: 12,
  },
  desktopNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 999,
    borderWidth: 1,
    marginBottom: 24,
  },
  heroBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 28,
    padding: 34,
    marginBottom: 34,
    gap: 28,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 999,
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
