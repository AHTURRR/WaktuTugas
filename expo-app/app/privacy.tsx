import React from 'react';
import { Text, View } from 'react-native';
import { PageContent, PageHeading, PaperCard, uiTextStyles } from '../src/components/ui';
import { useAppTheme } from '../src/theme/ThemeContext';
import { AppLayout } from '../src/theme/tokens';

export default function PrivacyPolicyScreen() {
  const { colors } = useAppTheme();

  return (
    <PageContent>
      <PageHeading
        title="Kebijakan Privasi WaktuTugas"
        subtitle="Terakhir diperbarui: 5 Desember 2026"
      />
      <PaperCard>
        <View style={{ gap: AppLayout.space12 }}>
          <Text style={[uiTextStyles.bodyMedium, { color: colors.ink }]}>
            WaktuTugas menghargai privasi pengguna. Halaman ini menjelaskan data yang dikumpulkan dan bagaimana data tersebut digunakan di aplikasi web dan mobile WaktuTugas (https://waktutugas.vercel.app).
          </Text>

          <Text style={[uiTextStyles.titleMedium, { color: colors.ink }]}>
            1. Data yang Dikumpulkan
          </Text>
          <Text style={[uiTextStyles.bodySmall, { color: colors.inkSecondary }]}>
            • Informasi akun (nama, alamat email, dan ID pengguna) melalui pendaftaran email atau Google Sign-In.{'\n'}
            • Data tugas kuliah, waktu luang, kegiatan, dan sesi fokus yang Anda simpan di akun Anda.{'\n'}
            • Nomor WhatsApp (opsional, hanya jika Anda mengaktifkan pengingat atau chatbot WhatsApp).{'\n'}
            • Akses baca Google Calendar (opsional, hanya jika Anda menekan tombol Hubungkan Google Calendar untuk menampilkan acara kalender Anda di WaktuTugas).
          </Text>

          <Text style={[uiTextStyles.titleMedium, { color: colors.ink }]}>
            2. Penggunaan Data
          </Text>
          <Text style={[uiTextStyles.bodySmall, { color: colors.inkSecondary }]}>
            Data hanya digunakan untuk menyusun jadwal belajar pribadi Anda, menyimpan progres di Supabase Cloud, serta mengirim pengingat tenggat melalui notifikasi perangkat, email, atau WhatsApp sesuai pilihan Anda. WaktuTugas tidak menjual atau membagikan data Anda kepada pihak ketiga untuk keperluan iklan.
          </Text>

          <Text style={[uiTextStyles.titleMedium, { color: colors.ink }]}>
            3. Kontrol & Penghapusan Data
          </Text>
          <Text style={[uiTextStyles.bodySmall, { color: colors.inkSecondary }]}>
            Anda dapat memutus koneksi Google Calendar kapan saja melalui tombol Batalkan sinkronisasi di tab Jadwal, menonaktifkan pengingat email/WhatsApp di halaman Akun, atau menghubungi pengembang di turmudia946@gmail.com untuk permintaan penghapusan akun.
          </Text>
        </View>
      </PaperCard>
    </PageContent>
  );
}
