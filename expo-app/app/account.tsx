import React, { useEffect, useState } from 'react';
import { Pressable, Switch, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { TimePickerField } from '../src/components/DateTimePickerField';
import { useToast } from '../src/components/ToastProvider';
import {
  AppButton,
  Divider,
  ErrorNotice,
  FocusPanel,
  Notice,
  PageContent,
  PaperCard,
  SectionHeader,
  SelectChip,
  StatusBadge,
  uiTextStyles,
} from '../src/components/ui';
import {
  fetchEmailReminderPrefs,
  saveEmailReminderPrefs,
} from '../src/data/emailReminderApi';
import { ALLOWED_REMINDER_LEAD_MINUTES } from '../src/data/localReminderService';
import { timeLabel } from '../src/planner/time';
import { useAuth } from '../src/state/AuthContext';
import { usePlanner } from '../src/state/PlannerContext';
import { useAppTheme } from '../src/theme/ThemeContext';
import { AppLayout, ThemePreference } from '../src/theme/tokens';

const THEME_OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: 'Ikuti sistem' },
  { value: 'light', label: 'Terang' },
  { value: 'dark', label: 'Gelap' },
];

export default function AccountScreen() {
  const auth = useAuth();
  const planner = usePlanner();
  const router = useRouter();
  const { showToast } = useToast();
  const { colors, preference, setPreference } = useAppTheme();

  const prefs = planner.localReminderPrefs;
  const [emailReminderEnabled, setEmailReminderEnabled] = useState(false);
  const [morningBriefEnabled, setMorningBriefEnabled] = useState(true);
  const [emailReminderBusy, setEmailReminderBusy] = useState(false);
  const [accountTab, setAccountTab] = useState<'reminders' | 'general'>('reminders');

  useEffect(() => {
    let active = true;
    if (!auth.signedIn || !auth.isCloud || !auth.client || !auth.userId) {
      setEmailReminderEnabled(false);
      setMorningBriefEnabled(true);
      return;
    }
    setEmailReminderBusy(true);
    fetchEmailReminderPrefs(auth.client, auth.userId)
      .then((res) => {
        if (active) {
          setEmailReminderEnabled(res.enabled);
          setMorningBriefEnabled(res.morningBriefEnabled);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setEmailReminderBusy(false);
      });
    return () => {
      active = false;
    };
  }, [auth.signedIn, auth.isCloud, auth.client, auth.userId]);

  const handleSaveEmailPrefs = async (next: {
    enabled: boolean;
    morningBriefEnabled: boolean;
  }, toastMsg: string) => {
    if (!auth.client || !auth.userId || emailReminderBusy) return;
    const prev = { enabled: emailReminderEnabled, morningBriefEnabled };
    setEmailReminderEnabled(next.enabled);
    setMorningBriefEnabled(next.morningBriefEnabled);
    setEmailReminderBusy(true);
    try {
      const saved = await saveEmailReminderPrefs(auth.client, auth.userId, next);
      setEmailReminderEnabled(saved.enabled);
      setMorningBriefEnabled(saved.morningBriefEnabled);
      showToast({ message: toastMsg, tone: 'success' });
    } catch {
      setEmailReminderEnabled(prev.enabled);
      setMorningBriefEnabled(prev.morningBriefEnabled);
      showToast({
        message: 'Gagal menyimpan pengingat email. Coba lagi.',
        tone: 'warning',
      });
    } finally {
      setEmailReminderBusy(false);
    }
  };

  return (
    <PageContent>
      <FocusPanel
        useBrandLogo
        eyebrow="AKUN"
        icon="user"
        title={auth.userName ?? 'Mahasiswa demo'}
        description={
          auth.email ?? 'Mode lokal.'
        }
        footer={
          <StatusBadge
            label={auth.isCloud ? 'Daring' : 'Lokal'}
            tone={auth.isCloud ? 'success' : 'neutral'}
            icon="user"
          />
        }
      />

      {/* Midnight Pill 2-Tab Switcher for Zero-Scroll Account Screen */}
      <View
        style={{
          flexDirection: 'row',
          backgroundColor: colors.panel,
          borderRadius: 999,
          padding: 4,
          gap: 4,
          marginBottom: AppLayout.space12,
        }}
      >
        {(
          [
            { id: 'reminders', label: 'Pengingat' },
            { id: 'general', label: 'Akun & Tema' },
          ] as const
        ).map((tab) => {
          const selected = accountTab === tab.id;
          return (
            <Pressable
              key={tab.id}
              onPress={() => setAccountTab(tab.id)}
              style={{
                flex: 1,
                paddingVertical: 8,
                borderRadius: 999,
                alignItems: 'center',
                backgroundColor: selected ? colors.accent : 'transparent',
              }}
            >
              <Text
                style={{
                  fontSize: 12.5,
                  fontWeight: '800',
                  color: selected ? colors.onAccent : 'rgba(255,255,255,0.78)',
                }}
              >
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {accountTab === 'general' ? (
        <>
          <SectionHeader title="Tampilan" />
          <PaperCard>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {THEME_OPTIONS.map((opt) => (
                <SelectChip
                  key={opt.value}
                  label={opt.label}
                  selected={preference === opt.value}
                  onPress={() => setPreference(opt.value)}
                />
              ))}
            </View>
          </PaperCard>
        </>
      ) : null}

      {accountTab === 'reminders' ? (
      <>
      <SectionHeader
        title="Pengingat sesi lokal"
        subtitle="Notifikasi perangkat terpisah dari pengingat WhatsApp."
      />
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
              Pengingat {prefs.leadMinutes} menit sebelum sesi
            </Text>
            <Text
              style={[
                uiTextStyles.bodySmall,
                { color: colors.inkSecondary, marginTop: 2 },
              ]}
            >
              Aktifkan notifikasi lokal perangkat untuk sesi yang dikonfirmasi.
            </Text>
          </View>
          <Switch
            value={planner.localReminderEnabled}
            onValueChange={(v) => void planner.setLocalReminderEnabled(v)}
            trackColor={{ false: colors.border, true: colors.primary }}
          />
        </View>

        {planner.localReminderEnabled ? (
          <>
            <Divider />
            <Text
              style={[
                uiTextStyles.bodySmall,
                {
                  color: colors.inkSecondary,
                  fontWeight: '700',
                  marginBottom: 8,
                },
              ]}
            >
              Waktu pengingat sebelum sesi
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {ALLOWED_REMINDER_LEAD_MINUTES.map((minutes) => (
                <SelectChip
                  key={minutes}
                  label={`${minutes} mnt`}
                  selected={prefs.leadMinutes === minutes}
                  onPress={() =>
                    void planner.updateLocalReminderPrefs({
                      ...prefs,
                      leadMinutes: minutes,
                    })
                  }
                />
              ))}
            </View>

            <Divider />
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <View style={{ flex: 1, marginRight: 12 }}>
                <Text style={[uiTextStyles.titleMedium, { color: colors.ink }]}>
                  Jam tenang (Quiet Hours)
                </Text>
                <Text
                  style={[
                    uiTextStyles.bodySmall,
                    { color: colors.inkSecondary, marginTop: 2 },
                  ]}
                >
                  {prefs.quietHoursEnabled
                    ? `Notifikasi tidak dikirim pukul ${timeLabel(prefs.quietStartMinute)}–${timeLabel(prefs.quietEndMinute)} WIB.`
                    : 'Jaga jam tidur Anda bebas dari notifikasi sesi.'}
                </Text>
              </View>
              <Switch
                value={prefs.quietHoursEnabled}
                onValueChange={(checked) =>
                  void planner.updateLocalReminderPrefs({
                    ...prefs,
                    quietHoursEnabled: checked,
                  })
                }
                trackColor={{ false: colors.border, true: colors.primary }}
              />
            </View>

            {prefs.quietHoursEnabled ? (
              <View style={{ marginTop: AppLayout.space12 }}>
                <TimePickerField
                  label="Mulai tenang (WIB)"
                  minuteOfDay={prefs.quietStartMinute}
                  onChange={(m) =>
                    void planner.updateLocalReminderPrefs({
                      ...prefs,
                      quietStartMinute: m,
                    })
                  }
                />
                <TimePickerField
                  label="Selesai tenang (WIB)"
                  minuteOfDay={prefs.quietEndMinute}
                  onChange={(m) =>
                    void planner.updateLocalReminderPrefs({
                      ...prefs,
                      quietEndMinute: m,
                    })
                  }
                />
              </View>
            ) : null}
          </>
        ) : null}
      </PaperCard>

      {planner.localReminderError ? (
        <Notice
          title="Izin notifikasi diperlukan"
          message={planner.localReminderError}
          tone="warning"
        />
      ) : null}

      {auth.signedIn && auth.isCloud && auth.client && auth.userId ? (
        <>
          <SectionHeader
            title="Pengingat tenggat cloud"
            subtitle="Kirim pengingat 24 jam sebelum tenggat lewat Email atau WhatsApp."
          />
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
                  Pengingat Email
                </Text>
                <Text
                  style={[
                    uiTextStyles.bodySmall,
                    { color: colors.inkSecondary, marginTop: 2 },
                  ]}
                >
                  {auth.email
                    ? `Dikirim ke ${auth.email} saat tugas mendekati 24 jam sebelum tenggat.`
                    : 'Aktifkan pengingat tenggat tugas melalui email akun Anda.'}
                </Text>
              </View>
              <Switch
                value={emailReminderEnabled}
                disabled={emailReminderBusy}
                onValueChange={(v) =>
                  void handleSaveEmailPrefs(
                    { enabled: v, morningBriefEnabled },
                    v
                      ? 'Pengingat tenggat lewat email diaktifkan'
                      : 'Pengingat tenggat lewat email dinonaktifkan',
                  )
                }
                trackColor={{ false: colors.border, true: colors.primary }}
              />
            </View>
            {emailReminderEnabled ? (
              <>
                <Divider />
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <View style={{ flex: 1, marginRight: 12 }}>
                    <Text style={[uiTextStyles.titleMedium, { color: colors.ink }]}>
                      Morning Brief 07.00 WIB
                    </Text>
                    <Text
                      style={[
                        uiTextStyles.bodySmall,
                        { color: colors.inkSecondary, marginTop: 2 },
                      ]}
                    >
                      Ringkasan sesi hari ini, tugas paling mendesak, dan catatan lanjut terakhir tiap pagi.
                    </Text>
                  </View>
                  <Switch
                    value={morningBriefEnabled}
                    disabled={emailReminderBusy}
                    onValueChange={(v) =>
                      void handleSaveEmailPrefs(
                        { enabled: emailReminderEnabled, morningBriefEnabled: v },
                        v
                          ? 'Morning Brief 07.00 WIB diaktifkan'
                          : 'Morning Brief 07.00 WIB dinonaktifkan',
                      )
                    }
                    trackColor={{ false: colors.border, true: colors.primary }}
                  />
                </View>
              </>
            ) : null}
          </PaperCard>
        </>
      ) : null}

      {auth.signedIn && auth.isCloud && planner.whatsappApi ? (
        <View style={{ marginBottom: AppLayout.space12 }}>
          <AppButton
            label="Pengingat WhatsApp"
            icon="messageCircle"
            secondary
            onPress={() => router.push('/whatsapp')}
          />
        </View>
      ) : null}
      </>
      ) : null}

      {accountTab === 'general' ? (
      <>
      <SectionHeader
        title="Status sinkronisasi"
        subtitle="Status koneksi, revisi jadwal, dan cache baca luring."
      />
      <PaperCard>
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 10,
          }}
        >
          <StatusBadge
            label={planner.isOfflineSnapshot ? 'Luring (cache SQLite)' : 'Terhubung'}
            tone={planner.isOfflineSnapshot ? 'warning' : 'success'}
            icon={planner.isOfflineSnapshot ? 'alertCircle' : 'checkCircle'}
          />
          <Text
            style={[
              uiTextStyles.mono,
              { color: colors.inkMuted, fontSize: 12 },
            ]}
          >
            Revisi #{planner.snapshot.revision}
          </Text>
        </View>
        <Text
          style={[
            uiTextStyles.bodySmall,
            { color: colors.inkSecondary, marginBottom: 12 },
          ]}
        >
          {planner.pendingOfflineDrafts.length > 0
            ? `${planner.pendingOfflineDrafts.length} draf progres menunggu sinkronisasi.`
            : 'Semua catatan tugas, waktu, dan sesi telah tersinkron.'}
        </Text>
        <AppButton
          label="Sinkronkan sekarang"
          icon="refresh"
          secondary
          compact
          loading={planner.isPending}
          onPress={async () => {
            const ok = await planner.fetchSnapshot();
            const stillOffline = planner.isOfflineNow();
            showToast({
              message: stillOffline
                ? 'Masih luring — membaca dari cache lokal'
                : ok
                  ? 'Data berhasil disinkronkan'
                  : 'Gagal menyinkronkan data. Coba lagi.',
              tone: stillOffline ? 'warning' : ok ? 'success' : 'danger',
            });
          }}
        />
      </PaperCard>

      <SectionHeader
        title="Akun & penyimpanan"
        subtitle="Kejelasan tentang data yang Anda gunakan."
      />
      <Notice
        title={auth.isCloud ? 'Data terikat ke akun ini' : 'Data contoh sementara'}
        message={
          auth.isCloud
            ? 'Cache akun lain tidak ditampilkan. Setelah keluar, masuk kembali untuk memuat data Anda.'
            : 'Perubahan demo hanya tersimpan selama aplikasi terbuka.'
        }
        tone={auth.isCloud ? 'info' : 'warning'}
        icon={auth.isCloud ? 'checkCircle' : 'alertCircle'}
      />

      <ErrorNotice message={auth.error} />

      <View style={{ marginTop: AppLayout.space8 }}>
        <AppButton
          label="Keluar"
          icon="logOut"
          secondary
          onPress={async () => {
            const ok = await auth.logout();
            if (ok) router.replace('/login');
          }}
        />
      </View>
      </>
      ) : null}
    </PageContent>
  );
}
