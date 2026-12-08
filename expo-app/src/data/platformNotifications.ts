import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { LocalNotificationGateway } from './localReminderService';

const CHANNEL_ID = 'session_reminders';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export class ExpoNotificationGateway implements LocalNotificationGateway {
  private initialized = false;
  private subscription: Notifications.EventSubscription | null = null;

  async initialize(onTap: (payload: string | null) => void): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;
    if (Platform.OS === 'web') return;

    try {
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
          name: 'Pengingat Sesi Belajar',
          description:
            'Pengingat lokal sebelum sesi belajar yang dikonfirmasi dimulai.',
          importance: Notifications.AndroidImportance.HIGH,
        });
      }

      this.subscription = Notifications.addNotificationResponseReceivedListener(
        (response) => {
          const data = response.notification.request.content.data as
            | Record<string, unknown>
            | undefined;
          const payload = typeof data?.payload === 'string' ? data.payload : null;
          onTap(payload);
        },
      );

      const last = await Notifications.getLastNotificationResponseAsync();
      const lastData = last?.notification.request.content.data as
        | Record<string, unknown>
        | undefined;
      if (typeof lastData?.payload === 'string') {
        onTap(lastData.payload);
      }
    } catch {
      // Expo Go tertentu atau perangkat tanpa dukungan notifikasi: tetap aman.
    }
  }

  async requestPermission(): Promise<boolean> {
    if (Platform.OS === 'web') return true;
    try {
      const existing = await Notifications.getPermissionsAsync();
      if (existing.granted) return true;
      const asked = await Notifications.requestPermissionsAsync();
      return asked.granted;
    } catch {
      return false;
    }
  }

  async scheduleSessionReminder(params: {
    id: string;
    fireAtUtc: Date;
    title: string;
    body: string;
    payload: string;
  }): Promise<void> {
    if (Platform.OS === 'web') return;
    try {
      await Notifications.scheduleNotificationAsync({
        identifier: params.id,
        content: {
          title: params.title,
          body: params.body,
          data: { payload: params.payload },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: params.fireAtUtc,
          channelId: Platform.OS === 'android' ? CHANNEL_ID : undefined,
        },
      });
    } catch {
      // Abaikan kegagalan penjadwalan pada lingkungan tanpa izin/dukungan.
    }
  }

  async cancelAll(): Promise<void> {
    if (Platform.OS === 'web') return;
    try {
      await Notifications.cancelAllScheduledNotificationsAsync();
    } catch {}
  }

  dispose(): void {
    this.subscription?.remove();
    this.subscription = null;
  }
}
