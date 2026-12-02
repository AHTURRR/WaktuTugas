import React from 'react';
import { Switch, Text, View } from 'react-native';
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

  return (
    <PageContent>
      <FocusPanel
        useBrandLogo
        eyebrow="RUANG PRIBADI"
        icon="user"
        title={auth.userName ?? 'Mahasiswa demo'}
        description={
          auth.email ?? 'Coba, atur, dan jelajahi perencanaan lokal.'
        }
        footer={
          <StatusBadge
            label={auth.isCloud ? 'Akun daring' : 'Demo lokal'}
            tone={auth.isCloud ? 'success' : 'neutral'}
            icon="user"
          />
        }
      />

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

      {auth.signedIn && auth.isCloud && planner.whatsappApi ? (
        <View style={{ marginBottom: AppLayout.space16 }}>
          <AppButton
            label="Pengingat WhatsApp"
            icon="messageCircle"
            secondary
            onPress={() => router.push('/whatsapp')}
          />
        </View>
      ) : null}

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
            await planner.fetchSnapshot();
            showToast({
              message: planner.isOfflineSnapshot
                ? 'Masih luring — membaca dari cache lokal'
                : 'Data berhasil disinkronkan',
              tone: planner.isOfflineSnapshot ? 'warning' : 'success',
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
    </PageContent>
  );
}
