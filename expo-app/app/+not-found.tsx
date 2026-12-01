import React from 'react';
import { Text } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { AppButton, PageContent, PaperCard, uiTextStyles } from '../src/components/ui';
import { useAppTheme } from '../src/theme/ThemeContext';

export default function NotFoundScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  return (
    <>
      <Stack.Screen options={{ title: 'Halaman tidak ditemukan' }} />
      <PageContent>
        <PaperCard>
          <Text style={[uiTextStyles.titleLarge, { color: colors.ink, marginBottom: 8 }]}>
            Halaman tidak ditemukan
          </Text>
          <Text style={[uiTextStyles.bodyMedium, { color: colors.inkSecondary, marginBottom: 16 }]}>
            Tautan yang dibuka tidak cocok dengan rute WaktuTugas.
          </Text>
          <AppButton
            label="Kembali ke Ringkasan"
            onPress={() => router.replace('/(tabs)/home')}
          />
        </PaperCard>
      </PageContent>
    </>
  );
}
