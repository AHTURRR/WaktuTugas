import React from 'react';
import { View } from 'react-native';
import { AppTextButton, Notice } from './ui';
import { dateTimeLabel } from '../planner/time';
import { useAuth } from '../state/AuthContext';
import { usePlanner } from '../state/PlannerContext';

export function OfflineBanner() {
  const auth = useAuth();
  const planner = usePlanner();

  if (!planner.isOfflineSnapshot) return null;

  return (
    <Notice
      title="Luring · hanya baca"
      message={`Cache akun yang sama.${planner.fetchedAt ? ` Pembaruan terakhir: ${dateTimeLabel(planner.fetchedAt)}` : ''}`}
      tone="warning"
      action={
        <View style={{ alignItems: 'flex-end' }}>
          <AppTextButton
            label="Coba sambungkan lagi"
            disabled={planner.isPending}
            onPress={() => void planner.fetchSnapshot({ userId: auth.userId })}
          />
        </View>
      }
    />
  );
}
