import React from 'react';
import { Text, View } from 'react-native';
import { PageContent, PageHeading, PaperCard, uiTextStyles } from '../src/components/ui';
import { useAppTheme } from '../src/theme/ThemeContext';
import { AppLayout } from '../src/theme/tokens';

export default function TermsOfServiceScreen() {
  const { colors } = useAppTheme();

  return (
    <PageContent>
      <PageHeading
        title="Ketentuan Layanan WaktuTugas"
        subtitle="Terakhir diperbarui: 5 Desember 2026"
      />
      <PaperCard>
        <View style={{ gap: AppLayout.space12 }}>
          <Text style={[uiTextStyles.bodyMedium, { color: colors.ink }]}>
            Dengan menggunakan aplikasi WaktuTugas (https://waktutugas.vercel.app), Anda menyetujui ketentuan penggunaan berikut:
          </Text>

          <Text style={[uiTextStyles.titleMedium, { color: colors.ink }]}>
            1. Penggunaan Layanan
          </Text>
          <Text style={[uiTextStyles.bodySmall, { color: colors.inkSecondary }]}>
            WaktuTugas disediakan sebagai alat bantu perencanaan tugas kuliah dan manajemen waktu pribadi. Anda bertanggung jawab atas keakuratan jadwal, tenggat, dan keamanan kredensial akun Anda sendiri.
          </Text>

          <Text style={[uiTextStyles.titleMedium, { color: colors.ink }]}>
            2. Integrasi Pihak Ketiga
          </Text>
          <Text style={[uiTextStyles.bodySmall, { color: colors.inkSecondary }]}>
            Penggunaan Google Sign-In, sinkronisasi Google Calendar, pengingat Email, dan pengingat WhatsApp bersifat opsional dan bergantung pada izin yang Anda berikan.
          </Text>

          <Text style={[uiTextStyles.titleMedium, { color: colors.ink }]}>
            3. Kontak
          </Text>
          <Text style={[uiTextStyles.bodySmall, { color: colors.inkSecondary }]}>
            Untuk pertanyaan atau bantuan teknis, hubungi pengembang melalui email: turmudia946@gmail.com.
          </Text>
        </View>
      </PaperCard>
    </PageContent>
  );
}
