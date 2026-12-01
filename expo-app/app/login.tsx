import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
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
  uiTextStyles,
} from '../src/components/ui';
import { useAuth } from '../src/state/AuthContext';
import { useAppTheme } from '../src/theme/ThemeContext';
import { AppLayout } from '../src/theme/tokens';

type LoginView = 'login' | 'register' | 'demo' | 'confirmation';

export default function LoginScreen() {
  const auth = useAuth();
  const { colors } = useAppTheme();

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

  return (
    <PageContent>
      <FocusPanel
        eyebrow="WAKTUTUGAS / STUDIO FOKUS"
        icon="calendar"
        title={
          isDemo
            ? 'Coba ritme\nbelajar Anda.'
            : isRegister
              ? 'Buka ruang\nuntuk fokus.'
              : isConfirmation
                ? 'Periksa\nkotak masuk.'
                : 'Tugas tertata.\nPikiran lega.'
        }
        description={
          isDemo
            ? 'Jelajahi perencanaan dengan data contoh, tanpa membuat akun.'
            : isRegister
              ? 'Satu tempat untuk tugas kuliah, waktu luang, dan sesi pengerjaan.'
              : isConfirmation
                ? 'Buka tautan konfirmasi yang kami kirim sebelum masuk.'
                : 'Atur yang perlu dikerjakan. Temukan waktu yang benar-benar tersedia.'
        }
      />

      {isDemo ? (
        <>
          <Notice
            title="Demo lokal · data contoh"
            message="Perubahan hanya disimpan selama aplikasi terbuka. Akun daring belum terhubung."
            tone="warning"
          />
          <PaperCard>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 12,
                  backgroundColor: colors.primarySoft,
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginRight: AppLayout.space12,
                }}
              >
                <DesignIcon name="user" size={20} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text
                  style={[
                    uiTextStyles.bodyLarge,
                    { fontWeight: '700', color: colors.ink },
                  ]}
                >
                  Mahasiswa demo
                </Text>
                <Text
                  style={[
                    uiTextStyles.bodyMedium,
                    { fontWeight: '600', color: colors.onPrimarySoft },
                  ]}
                >
                  3 tugas · 540 menit tersisa
                </Text>
              </View>
            </View>
            <Divider />
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <DesignIcon name="calendar" size={16} color={colors.inkMuted} />
              <Text
                style={[
                  uiTextStyles.bodyMedium,
                  { color: colors.inkSecondary, marginLeft: 8 },
                ]}
              >
                Senin, 9 November 2026 · 18:00 WIB
              </Text>
            </View>
          </PaperCard>

          <Text
            style={[
              uiTextStyles.bodySmall,
              { color: colors.inkSecondary, marginBottom: AppLayout.space16 },
            ]}
          >
            Kontrol memajukan jam hanya ada di Jadwal demo. Bukan waktu perangkat.
          </Text>

          <AppButton
            label="Buka demo lokal"
            icon="arrowRight"
            onPress={auth.enterDemo}
          />
          <View style={{ alignItems: 'center', marginTop: AppLayout.space8 }}>
            <AppTextButton
              label="Kembali ke masuk"
              onPress={() => changeView('login')}
            />
          </View>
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
              message="Isi EXPO_PUBLIC_SUPABASE_URL & EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY pada file .env, atau gunakan Demo lokal."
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
                  ? 'Daftar'
                  : 'Masuk'
            }
            loading={pending}
            disabled={pending || !auth.isCloudConfigured}
            onPress={() => void submit()}
          />

          <View style={{ height: 10 }} />

          <AppButton
            label={
              isRegister
                ? 'Sudah punya akun? Masuk'
                : 'Belum punya akun? Daftar'
            }
            secondary
            disabled={pending}
            onPress={() => changeView(isRegister ? 'login' : 'register')}
          />

          {!isRegister ? (
            <PaperCard
              color={colors.surfaceMuted}
              style={{ marginTop: AppLayout.space16 }}
            >
              <Text
                style={[
                  uiTextStyles.bodyMedium,
                  { fontWeight: '700', color: colors.ink },
                ]}
              >
                Ingin melihat dulu?
              </Text>
              <Text
                style={[
                  uiTextStyles.bodyMedium,
                  { color: colors.inkSecondary, marginTop: 4, marginBottom: 12 },
                ]}
              >
                Coba contoh lokal. Tidak membuat akun daring dan tidak menyimpan
                data setelah ditutup.
              </Text>
              <AppButton
                label="Coba demo lokal"
                secondary
                disabled={pending}
                onPress={() => changeView('demo')}
              />
            </PaperCard>
          ) : null}
        </>
      )}
    </PageContent>
  );
}
