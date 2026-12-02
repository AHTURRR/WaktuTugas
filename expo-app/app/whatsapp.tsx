import React, { useCallback, useEffect, useState } from 'react';
import { Switch, Text, View } from 'react-native';
import { ListCardSkeleton } from '../src/components/SkeletonLoader';
import { useToast } from '../src/components/ToastProvider';
import {
  AppButton,
  AppTextButton,
  AppTextField,
  ErrorNotice,
  Notice,
  PageContent,
  PageHeading,
  PaperCard,
  SectionHeader,
  StatusBadge,
  uiTextStyles,
} from '../src/components/ui';
import {
  WhatsAppApiException,
  WhatsAppSettings,
  mapWhatsAppErrorMessage,
} from '../src/data/whatsappApi';
import { useAuth } from '../src/state/AuthContext';
import { usePlanner } from '../src/state/PlannerContext';
import { useAppTheme } from '../src/theme/ThemeContext';
import { AppLayout } from '../src/theme/tokens';

export default function WhatsAppScreen() {
  const auth = useAuth();
  const planner = usePlanner();
  const { showToast } = useToast();
  const { colors } = useAppTheme();

  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [settings, setSettings] = useState<WhatsAppSettings | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canUseCloud = auth.isCloud && auth.signedIn && planner.whatsappApi !== null;

  const runAction = useCallback(
    async (
      action: 'status' | 'request_code' | 'verify_code' | 'resend_code' | 'enable',
      opts?: { enabled?: boolean },
    ) => {
      const api = planner.whatsappApi;
      if (!api || !canUseCloud) return;
      setBusy(true);
      setError(null);
      try {
        const result = await api.update(action, {
          phone: action === 'request_code' ? phone.trim() : undefined,
          code: action === 'verify_code' ? code.trim() : undefined,
          enabled: opts?.enabled,
        });
        setSettings(result);
        if (action !== 'status') {
          setCode('');
          showToast({
            message:
              action === 'verify_code'
                ? 'Nomor WhatsApp berhasil diverifikasi'
                : action === 'enable'
                  ? opts?.enabled
                    ? 'Pengingat WhatsApp diaktifkan'
                    : 'Pengingat WhatsApp dijeda'
                  : 'Kode verifikasi dikirim ke WhatsApp',
            tone: 'success',
          });
        }
        if (action === 'request_code') setPhone('');
      } catch (e) {
        if (e instanceof WhatsAppApiException) {
          if (e.settings) setSettings(e.settings);
          setError(mapWhatsAppErrorMessage(e.code));
        } else {
          setError(
            'Koneksi terputus. Muat ulang untuk memeriksa status terbaru.',
          );
        }
      } finally {
        setBusy(false);
      }
    },
    [canUseCloud, code, phone, planner.whatsappApi],
  );

  useEffect(() => {
    if (canUseCloud) {
      void runAction('status');
    } else {
      setSettings(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canUseCloud, auth.userId]);

  return (
    <PageContent>
      <PageHeading
        title="Pengingat tenggat"
        subtitle="Terima pesan WhatsApp sekitar 24 jam sebelum tenggat tugas yang belum selesai."
      />

      {!canUseCloud ? (
        <Notice
          title="Masuk dengan akun daring untuk menggunakan pengingat."
          message="Pengingat WhatsApp terhubung ke Edge Function Supabase Cloud dan hanya tersedia pada akun daring."
          tone="info"
        />
      ) : (
        <>
          {busy && settings === null ? (
            <ListCardSkeleton rows={2} />
          ) : null}

          <ErrorNotice message={error} />

          {!busy && (settings === null || error !== null) ? (
            <View style={{ alignItems: 'flex-start', marginBottom: 8 }}>
              <AppTextButton
                label="Muat ulang status"
                icon="refresh"
                onPress={() => void runAction('status')}
              />
            </View>
          ) : null}

          {settings ? (
            <>
              <PaperCard>
                <SectionHeader title="Nomor penerima" />
                <StatusBadge
                  label={
                    settings.verified ? 'Terverifikasi' : 'Belum terverifikasi'
                  }
                  tone={settings.verified ? 'success' : 'warning'}
                />
                {settings.phone ? (
                  <Text
                    style={[
                      uiTextStyles.mono,
                      { color: colors.ink, marginTop: AppLayout.space8 },
                    ]}
                  >
                    {settings.phone}
                  </Text>
                ) : null}

                <View style={{ marginTop: AppLayout.space16 }}>
                  <AppTextField
                    label={
                      settings.phone
                        ? 'Ganti nomor WhatsApp'
                        : 'Nomor WhatsApp'
                    }
                    value={phone}
                    onChangeText={setPhone}
                    editable={!busy}
                    keyboardType="phone-pad"
                    maxLength={40}
                    placeholder="08… atau +628…"
                    helperText={
                      settings.verified
                        ? 'Mengganti nomor akan mematikan pengingat sampai nomor baru diverifikasi.'
                        : 'Kode dikirim ke nomor ini melalui WhatsApp.'
                    }
                  />
                  <AppButton
                    label="Kirim kode"
                    disabled={busy}
                    onPress={() => void runAction('request_code')}
                  />
                </View>

                {settings.awaitingCode ? (
                  <View style={{ marginTop: AppLayout.space16 }}>
                    <AppTextField
                      label="Kode verifikasi"
                      value={code}
                      onChangeText={setCode}
                      editable={!busy}
                      keyboardType="number-pad"
                      maxLength={6}
                      placeholder="6 digit"
                    />
                    <AppButton
                      label="Verifikasi nomor"
                      disabled={busy}
                      onPress={() => void runAction('verify_code')}
                    />
                  </View>
                ) : null}

                {!settings.verified && settings.phone ? (
                  <View style={{ marginTop: AppLayout.space8, alignItems: 'center' }}>
                    <AppTextButton
                      label="Kirim ulang kode"
                      disabled={busy}
                      onPress={() => void runAction('resend_code')}
                    />
                  </View>
                ) : null}
              </PaperCard>

              <PaperCard>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <View style={{ flex: 1, marginRight: 12 }}>
                    <Text style={[uiTextStyles.titleMedium, { color: colors.ink }]}>
                      Aktifkan pengingat
                    </Text>
                    <Text
                      style={[
                        uiTextStyles.bodySmall,
                        { color: colors.inkSecondary, marginTop: 2 },
                      ]}
                    >
                      {settings.enabled ? 'Aktif' : 'Nonaktif'}
                    </Text>
                  </View>
                  <Switch
                    value={settings.enabled}
                    disabled={busy || !settings.verified}
                    onValueChange={(next) =>
                      void runAction('enable', { enabled: next })
                    }
                    trackColor={{ false: colors.border, true: colors.primary }}
                  />
                </View>
              </PaperCard>
            </>
          ) : null}
        </>
      )}
    </PageContent>
  );
}
