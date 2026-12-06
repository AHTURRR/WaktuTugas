import React from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { Link, useRouter } from 'expo-router';
import { DesignIcon, DesignIconName } from '../src/components/DesignIcon';
import {
  AppButton,
  PageContent,
  PaperCard,
  ResponsiveColumns,
  StatusBadge,
  uiTextStyles,
  useIsDesktopWeb,
} from '../src/components/ui';
import { useAuth } from '../src/state/AuthContext';
import { useAppTheme } from '../src/theme/ThemeContext';
import { AppFonts, AppLayout } from '../src/theme/tokens';

interface FeatureHighlight {
  readonly icon: DesignIconName;
  readonly title: string;
  readonly description: string;
  readonly bgKey: 'pastelGreenBg' | 'pastelSkyBg' | 'pastelAmberBg' | 'pastelIndigoBg';
  readonly fgKey: 'pastelGreenFg' | 'pastelSkyFg' | 'pastelAmberFg' | 'pastelIndigoFg';
}

const FEATURES: readonly FeatureHighlight[] = [
  {
    icon: 'clock',
    title: 'Setup 30 Detik',
    description:
      'Pilih jam luang mingguan dan tugas pertamamu, jadwal 14 hari langsung tersusun otomatis.',
    bgKey: 'pastelGreenBg',
    fgKey: 'pastelGreenFg',
  },
  {
    icon: 'play',
    title: 'Pomodoro + Ambient',
    description:
      'Fokus dengan ritme 25/5 atau 50/10, suara hujan tenang, deep focus, dan bel transisi.',
    bgKey: 'pastelSkyBg',
    fgKey: 'pastelSkyFg',
  },
  {
    icon: 'refresh',
    title: 'Zero-Guilt Reschedule',
    description:
      'Hari ini lagi padat atau lelah? Geser sesi belajar hari ini ke slot aman tanpa rasa bersalah.',
    bgKey: 'pastelAmberBg',
    fgKey: 'pastelAmberFg',
  },
  {
    icon: 'upload',
    title: 'Impor Tugas Sekelas',
    description:
      'Satu orang catat deadline kelas, kirim ke grup WA, teman lain tinggal impor dalam 1 klik.',
    bgKey: 'pastelIndigoBg',
    fgKey: 'pastelIndigoFg',
  },
];

const STEPS = [
  {
    num: '01',
    title: 'Catat atau impor tugas',
    body: 'Tambah deadline cepat, impor paket tugas dari teman sekelas, atau sinkronkan jadwal kuliah dari Google Calendar.',
  },
  {
    num: '02',
    title: 'Jadwal otomatis bebas bentrok',
    body: 'Tugas besar dipecah jadi langkah kecil dan ditempatkan di slot waktu kosongmu selama 14 hari ke depan.',
  },
  {
    num: '03',
    title: 'Fokus tenang + pengingat 24/7',
    body: 'Kerjakan di Studio Fokus dengan suara ambient, plus Morning Brief otomatis pukul 07.00 WIB via Email & WhatsApp.',
  },
] as const;

export default function WelcomeScreen() {
  const router = useRouter();
  const auth = useAuth();
  const { colors, isDark, setPreference } = useAppTheme();
  const isDesktop = useIsDesktopWeb();

  const handleTryDemo = () => {
    auth.enterDemo();
    router.replace('/(tabs)/home');
  };

  const heroLeft = (
    <View style={{ justifyContent: 'center', paddingVertical: isDesktop ? 12 : 0 }}>
      <View style={{ alignSelf: 'flex-start', marginBottom: 14 }}>
        <StatusBadge
          label="Dirancang untuk mahasiswa Indonesia"
          tone="success"
        />
      </View>

      <Text
        style={{
          fontFamily: AppFonts.sans,
          fontSize: isDesktop ? 38 : 30,
          lineHeight: isDesktop ? 46 : 38,
          fontWeight: '800',
          letterSpacing: -0.6,
          color: colors.ink,
          marginBottom: 14,
        }}
      >
        Ubah tumpukan deadline jadi jadwal belajar yang tenang.
      </Text>

      <Text
        style={[
          uiTextStyles.bodyLarge,
          {
            color: colors.inkSecondary,
            lineHeight: 25,
            marginBottom: 22,
          },
        ]}
      >
        WaktuTugas membantu kamu memecah tugas besar, menyusun sesi belajar bebas
        bentrok, menjaga fokus dengan Pomodoro & suara ambient, serta mengirim
        pengingat pagi otomatis lewat Email dan WhatsApp.
      </Text>

      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          gap: 10,
          marginBottom: 18,
        }}
      >
        <View style={{ flexGrow: isDesktop ? 0 : 1, minWidth: 168 }}>
          <AppButton
            label="Mulai Gratis"
            icon="arrowRight"
            onPress={() => router.push('/login')}
          />
        </View>
        <View style={{ flexGrow: isDesktop ? 0 : 1, minWidth: 158 }}>
          <AppButton
            label="Coba Mode Demo"
            icon="play"
            secondary
            onPress={handleTryDemo}
          />
        </View>
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
        {[
          'Gratis dipakai',
          'Sinkron Google Calendar',
          'Morning Brief 07.00 WIB',
        ].map((item) => (
          <View
            key={item}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}
          >
            <DesignIcon name="checkCircle" size={15} color={colors.primary} />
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
  );

  const heroPreview = (
    <PaperCard
      style={{
        padding: 18,
        borderRadius: 24,
        borderColor: colors.border,
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 14,
        }}
      >
        <View>
          <Text
            style={[
              uiTextStyles.bodySmall,
              { color: colors.inkMuted, fontWeight: '600' },
            ]}
          >
            PRATINJAU HARI INI
          </Text>
          <Text
            style={[
              uiTextStyles.titleMedium,
              { color: colors.ink, fontWeight: '700', marginTop: 2 },
            ]}
          >
            3 sesi terjadwal · 0 terlambat
          </Text>
        </View>
        <StatusBadge label="Terkendali" tone="success" />
      </View>

      {/* Mini Navy Focus Studio Card */}
      <View
        style={{
          backgroundColor: colors.panel,
          borderRadius: 18,
          padding: 16,
          marginBottom: 14,
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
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
            STUDIO FOKUS · POMODORO 25/5
          </Text>
          <View
            style={{
              backgroundColor: colors.panelMuted,
              paddingHorizontal: 10,
              paddingVertical: 4,
              borderRadius: 999,
            }}
          >
            <Text
              style={[
                uiTextStyles.mono,
                {
                  color: colors.onPanel,
                  fontSize: 13,
                  fontWeight: '700',
                  fontVariant: ['tabular-nums'],
                },
              ]}
            >
              25:00
            </Text>
          </View>
        </View>

        <Text
          style={{
            fontFamily: AppFonts.sans,
            fontSize: 17,
            fontWeight: '700',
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
          19.00 – 20.00 WIB · Suara: Hujan Tenang
        </Text>

        <View
          style={{
            height: 7,
            borderRadius: 999,
            backgroundColor: colors.panelMuted,
            overflow: 'hidden',
            marginTop: 12,
          }}
        >
          <View
            style={{
              width: '68%',
              height: '100%',
              borderRadius: 999,
              backgroundColor: colors.accent,
            }}
          />
        </View>
      </View>

      {/* Upcoming Tasks Preview */}
      <View style={{ gap: 10 }}>
        {[
          {
            title: 'Bab 2 Landasan Teori',
            meta: 'Metodologi Penelitian · Besok 23.59 WIB',
            duration: '45 mnt',
            bg: colors.pastelGreenBg,
            fg: colors.pastelGreenFg,
            icon: 'tasks' as DesignIconName,
          },
          {
            title: 'Ringkasan Jurnal Etika Profesi',
            meta: 'Etika Profesi · 2 hari lagi',
            duration: '30 mnt',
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
              backgroundColor: colors.surfaceMuted,
              borderRadius: 14,
              padding: 12,
              gap: 12,
            }}
          >
            <View
              style={{
                width: 36,
                height: 36,
                borderRadius: 18,
                backgroundColor: row.bg,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <DesignIcon name={row.icon} size={18} color={row.fg} />
            </View>
            <View style={{ flex: 1 }}>
              <Text
                numberOfLines={1}
                style={[
                  uiTextStyles.bodyMedium,
                  { color: colors.ink, fontWeight: '700' },
                ]}
              >
                {row.title}
              </Text>
              <Text
                numberOfLines={1}
                style={[uiTextStyles.bodySmall, { color: colors.inkSecondary }]}
              >
                {row.meta}
              </Text>
            </View>
            <Text
              style={[
                uiTextStyles.bodySmall,
                {
                  color: colors.ink,
                  fontWeight: '700',
                  fontVariant: ['tabular-nums'],
                },
              ]}
            >
              {row.duration}
            </Text>
          </View>
        ))}
      </View>
    </PaperCard>
  );

  return (
    <PageContent wide>
      {/* Top Navbar */}
      <View style={styles.navbar}>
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
          <View>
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
            <Text
              style={{
                fontFamily: AppFonts.sans,
                fontSize: 11,
                fontWeight: '600',
                color: colors.inkMuted,
              }}
            >
              Perencana Tugas Kuliah
            </Text>
          </View>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Pressable
            onPress={() => setPreference(isDark ? 'light' : 'dark')}
            accessibilityRole="button"
            accessibilityLabel="Ubah tema terang atau gelap"
            style={[
              styles.iconBtn,
              {
                backgroundColor: colors.surface,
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
              Masuk
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Hero */}
      <View style={{ marginTop: isDesktop ? 24 : 8, marginBottom: 28 }}>
        <ResponsiveColumns primary={heroLeft} secondary={heroPreview} />
      </View>

      {/* Feature Bento Grid */}
      <View style={{ marginBottom: 28 }}>
        <Text
          style={[
            uiTextStyles.bodySmall,
            {
              color: colors.primary,
              fontWeight: '700',
              letterSpacing: 0.6,
              marginBottom: 4,
            },
          ]}
        >
          KENAPA WAKTUTUGAS?
        </Text>
        <Text
          style={{
            fontFamily: AppFonts.sans,
            fontSize: 22,
            fontWeight: '800',
            color: colors.ink,
            marginBottom: 14,
          }}
        >
          Dibuat untuk realita jadwal kuliah yang dinamis
        </Text>

        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            gap: 12,
          }}
        >
          {FEATURES.map((feat) => (
            <PaperCard
              key={feat.title}
              style={{
                flexBasis: isDesktop ? '23.5%' : '47.5%',
                flexGrow: 1,
                minWidth: isDesktop ? 210 : 155,
                marginBottom: 0,
              }}
            >
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 20,
                  backgroundColor: colors[feat.bgKey],
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: 12,
                }}
              >
                <DesignIcon
                  name={feat.icon}
                  size={20}
                  color={colors[feat.fgKey]}
                />
              </View>
              <Text
                style={[
                  uiTextStyles.titleMedium,
                  { color: colors.ink, fontWeight: '700', marginBottom: 6 },
                ]}
              >
                {feat.title}
              </Text>
              <Text
                style={[
                  uiTextStyles.bodySmall,
                  { color: colors.inkSecondary, lineHeight: 20 },
                ]}
              >
                {feat.description}
              </Text>
            </PaperCard>
          ))}
        </View>
      </View>

      {/* 3-Step Flow */}
      <View style={{ marginBottom: 28 }}>
        <Text
          style={{
            fontFamily: AppFonts.sans,
            fontSize: 20,
            fontWeight: '800',
            color: colors.ink,
            marginBottom: 12,
          }}
        >
          Cara kerja dalam 3 langkah
        </Text>
        <View
          style={{
            flexDirection: isDesktop ? 'row' : 'column',
            gap: 12,
          }}
        >
          {STEPS.map((step) => (
            <PaperCard key={step.num} style={{ flex: 1, marginBottom: 0 }}>
              <View
                style={{
                  alignSelf: 'flex-start',
                  backgroundColor: colors.primarySoft,
                  paddingHorizontal: 10,
                  paddingVertical: 4,
                  borderRadius: 999,
                  marginBottom: 10,
                }}
              >
                <Text
                  style={[
                    uiTextStyles.mono,
                    {
                      color: colors.onPrimarySoft,
                      fontSize: 12,
                      fontWeight: '700',
                    },
                  ]}
                >
                  LANGKAH {step.num}
                </Text>
              </View>
              <Text
                style={[
                  uiTextStyles.titleMedium,
                  { color: colors.ink, fontWeight: '700', marginBottom: 6 },
                ]}
              >
                {step.title}
              </Text>
              <Text
                style={[
                  uiTextStyles.bodySmall,
                  { color: colors.inkSecondary, lineHeight: 20 },
                ]}
              >
                {step.body}
              </Text>
            </PaperCard>
          ))}
        </View>
      </View>

      {/* Bottom CTA Banner */}
      <View
        style={{
          backgroundColor: colors.panel,
          borderRadius: 24,
          padding: isDesktop ? 28 : 20,
          marginBottom: 24,
        }}
      >
        <Text
          style={{
            fontFamily: AppFonts.sans,
            fontSize: isDesktop ? 26 : 22,
            lineHeight: isDesktop ? 34 : 30,
            fontWeight: '800',
            color: colors.onPanel,
            marginBottom: 8,
          }}
        >
          Siap kuliah lebih teratur tanpa sistem kebut semalam?
        </Text>
        <Text
          style={[
            uiTextStyles.bodyMedium,
            {
              color: 'rgba(248, 250, 252, 0.78)',
              marginBottom: 18,
              maxWidth: 620,
            },
          ]}
        >
          Masuk dengan akun Google untuk sinkronisasi cloud & pengingat otomatis,
          atau coba dulu mode demo lokal tanpa perlu mendaftar.
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          <View style={{ minWidth: 180 }}>
            <AppButton
              label="Masuk ke WaktuTugas"
              icon="arrowRight"
              onPress={() => router.push('/login')}
            />
          </View>
          <View style={{ minWidth: 150 }}>
            <AppButton
              label="Coba Demo"
              icon="play"
              secondary
              onPress={handleTryDemo}
            />
          </View>
        </View>
      </View>

      {/* Footer with Privacy & Terms */}
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 12,
          paddingVertical: 12,
          borderTopWidth: 1,
          borderTopColor: colors.border,
        }}
      >
        <Text style={[uiTextStyles.bodySmall, { color: colors.inkMuted }]}>
          WaktuTugas · Perencana jadwal belajar mahasiswa
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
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
  navbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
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
