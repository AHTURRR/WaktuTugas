import React from 'react';
import { Platform, Pressable, Text, View, ViewStyle } from 'react-native';
import { Tabs, useRouter } from 'expo-router';
import { DesignIcon } from '../../src/components/DesignIcon';
import { useAppTheme } from '../../src/theme/ThemeContext';
import { AppFonts, AppLayout } from '../../src/theme/tokens';

function BrandHeaderTitle() {
  const { colors } = useAppTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <View
        style={{
          backgroundColor: colors.panel,
          borderRadius: AppLayout.controlRadius,
          padding: 7,
          marginRight: 8,
        }}
      >
        <DesignIcon name="clock" size={18} color={colors.onPanel} />
      </View>
      <Text
        style={{
          fontFamily: AppFonts.sans,
          fontWeight: '700',
          fontSize: 18,
          color: colors.ink,
        }}
      >
        WaktuTugas
      </Text>
    </View>
  );
}

export default function TabsLayout() {
  const { colors } = useAppTheme();
  const router = useRouter();

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.canvas },
        headerShadowVisible: false,
        headerTitle: () => <BrandHeaderTitle />,
        headerRight: () => (
          <Pressable
            onPress={() => router.push('/account')}
            accessibilityRole="button"
            accessibilityLabel="Akun Anda"
            style={[
              { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10 },
              Platform.OS === 'web' ? ({ cursor: 'pointer' } as ViewStyle) : null,
            ]}
          >
            <DesignIcon name="user" size={22} color={colors.inkSecondary} />
          </Pressable>
        ),
        tabBarStyle: {
          backgroundColor: colors.nav,
          borderTopColor: colors.border,
          height: 68,
          paddingBottom: 10,
          paddingTop: 6,
        },
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.onNav,
        tabBarLabelStyle: {
          fontFamily: AppFonts.sans,
          fontSize: 12,
          fontWeight: '600',
        },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: 'Ringkasan',
          tabBarIcon: ({ color }) => (
            <DesignIcon name="home" size={20} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="tasks"
        options={{
          title: 'Tugas',
          tabBarIcon: ({ color }) => (
            <DesignIcon name="tasks" size={20} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="time"
        options={{
          title: 'Waktu',
          tabBarIcon: ({ color }) => (
            <DesignIcon name="clock" size={20} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="schedule"
        options={{
          title: 'Jadwal',
          tabBarIcon: ({ color }) => (
            <DesignIcon name="calendar" size={20} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}
