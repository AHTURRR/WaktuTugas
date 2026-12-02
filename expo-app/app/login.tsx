import React, { useState } from 'react';
import { Platform, Pressable, Text, View, ViewStyle } from 'react-native';
import { DesignIcon } from '../src/components/DesignIcon';
import {
  AppButton,
  AppTextButton,
  AppTextField,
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

type LoginView = 'login' | 'register' | 'demo' | 'confirmation';

export default function LoginScreen() {
  const auth = useAuth();
  const { colors, isDark, setPreference } = useAppTheme();
  const isDesktop = useIsDesktopWeb();

  const [view, setView] = useState<LoginView>(
    auth.isCloudConfigured ? 'login' : 'demo',
  );
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [obscure, setObscure] = useState(true);
  const [pending, setPending] = useState(false);
  const [resent, setResent] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{
    name?: string;
    email?: string;
    password?: string;
  }>({});

  const changeView = (next: LoginView) => {
    setView(next);
    auth.clearError();
    setFieldErrors({});
    setResent(false);
  };

  const validate = (): boolean => {
    const errs: { name?: string; email?: string; password?: string } = {};
    if (view === 'register' && name.trim().length === 0) {
      errs.name = 'Nama wajib diisi.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errs.email = 'Masukkan alamat email yang valid.';
    }
    if (password.length === 0) {
      errs.password = 'Kata sandi wajib diisi.';
    } else if (view === 'register' && password.length < 8) {
      errs.password = 'Minimal 8 karakter.';
    }
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const submit = async () => {
    if (!validate() || pending) return;
    setPending(true);
    if (view === 'register') {
      const outcome = await auth.register(name.trim(), email.trim(), password);
      setPending(false);
      if (outcome === 'needs_confirmation') {
        setView('confirmation');
      }
      return;
    }
    await auth.signIn(email.trim(), password);
    setPending(false);
  };

  const isDemo = view === 'demo';
  const isRegister = view === 'register';
  const isConfirmation = view === 'confirmation';

  const brandSide = (
    <View>
      <FocusPanel
        useBrandLogo
        eyebrow="WAKTUTUGAS · WIB"
        icon="calendar"
        title={
          isDemo
            ? 'Coba ritme belajar Anda.'
            : isRegister
              ? 'Buka ruang untuk fokus.'
              : isConfirmation
                ? 'Periksa kotak masuk.'
                : 'Tugas tertata. Pikiran lega.'
        }
        description={
          isDemo
            ? 'Jelajahi penjadwalan 14 hari dengan data contoh langsung tanpa membuat akun.'
            : isRegister
              ? 'Satu ruang tenang untuk tugas kuliah, rentang belajar, dan sesi pengerjaan.'
              : isConfirmation
                ? 'Buka tautan konfirmasi yang kami kirim ke email sebelum masuk.'
                : 'Susun sesi belajar otomatis dari slot waktu yang benar-benar tersedia.'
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
          marginBottom: 16,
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
              { key: 'login', label: 'Masuk' },
              { key: 'register', label: 'Daftar' },
              { key: 'demo', label: 'Demo' },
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
            message="Perubahan disimpan selama sesi terbuka tanpa akun daring."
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
      ) : isConfirmation ? (
        <>
          <Notice
            title="Konfirmasi email diperlukan"
            message={`Buka tautan yang dikirim ke ${email.trim()} sebelum masuk.`}
            tone="info"
          />
          <Text
            style={[
              uiTextStyles.bodyMedium,
              { color: colors.inkSecondary, marginBottom: AppLayout.space12 },
            ]}
          >
            Belum menerima email? Periksa folder spam.
          </Text>
          <ErrorNotice message={auth.error} />
          <AppButton
            label={
              pending
                ? 'Mengirim…'
                : resent
                  ? 'Email dikirim ulang'
                  : 'Kirim ulang email'
            }
            secondary
            disabled={pending}
            onPress={async () => {
              setPending(true);
              const ok = await auth.resendConfirmation(email.trim());
              setPending(false);
              if (ok) setResent(true);
            }}
          />
          <View style={{ alignItems: 'center', marginTop: AppLayout.space8 }}>
            <AppTextButton
              label="Kembali ke masuk"
              disabled={pending}
              onPress={() => changeView('login')}
            />
          </View>
        </>
      ) : (
        <>
          {!auth.isCloudConfigured ? (
            <Notice
              title="Akun daring belum terhubung"
              message="Isi EXPO_PUBLIC_SUPABASE_URL & EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY pada .env, atau gunakan tab Demo."
              tone="warning"
            />
          ) : null}

          {isRegister ? (
            <AppTextField
              label="Nama"
              value={name}
              onChangeText={setName}
              placeholder="Nama lengkap Anda"
              editable={!pending && auth.isCloudConfigured}
              maxLength={120}
              autoCapitalize="words"
              errorText={fieldErrors.name}
            />
          ) : null}

          <AppTextField
            label="Email"
            value={email}
            onChangeText={setEmail}
            placeholder="nama@kampus.ac.id"
            editable={!pending && auth.isCloudConfigured}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            errorText={fieldErrors.email}
            trailing={<DesignIcon name="mail" size={18} color={colors.inkSecondary} />}
          />

          <AppTextField
            label="Kata sandi"
            value={password}
            onChangeText={setPassword}
            placeholder="Masukkan kata sandi"
            editable={!pending && auth.isCloudConfigured}
            secureTextEntry={obscure}
            helperText={isRegister ? 'Minimal 8 karakter.' : undefined}
            errorText={fieldErrors.password}
            onSubmitEditing={() => {
              if (!pending && auth.isCloudConfigured) void submit();
            }}
            trailing={
              <Pressable
                onPress={() => setObscure((v) => !v)}
                accessibilityLabel={
                  obscure ? 'Tampilkan kata sandi' : 'Sembunyikan kata sandi'
                }
                style={{ padding: 6 }}
              >
                <DesignIcon
                  name={obscure ? 'eyeOff' : 'eye'}
                  size={18}
                  color={colors.inkSecondary}
                />
              </Pressable>
            }
          />

          {pending ? (
            <Notice
              title="Sedang memproses…"
              message="Menunggu jawaban layanan. Jangan kirim ulang."
              tone="info"
            />
          ) : null}

          <ErrorNotice message={auth.error} />

          <AppButton
            label={
              pending
                ? 'Memeriksa akun…'
                : isRegister
                  ? 'Daftar akun'
                  : 'Masuk'
            }
            loading={pending}
            disabled={pending || !auth.isCloudConfigured}
            onPress={() => void submit()}
          />
        </>
      )}
    </PaperCard>
  );

  return (
    <PageContent wide>
      <View style={{ marginTop: isDesktop ? 36 : 8 }}>
        <ResponsiveColumns primary={brandSide} secondary={authCardSide} />
      </View>
    </PageContent>
  );
}
