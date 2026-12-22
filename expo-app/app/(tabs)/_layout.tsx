import React, { useEffect, useState } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  ViewStyle,
} from 'react-native';
import { Href, Tabs, usePathname, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BrandLogo } from '../../src/components/BrandLogo';
import { DesignIcon, DesignIconName } from '../../src/components/DesignIcon';
import { QuickSearchModal } from '../../src/components/QuickSearchModal';
import { useAppTheme } from '../../src/theme/ThemeContext';
import { AppFonts, AppLayout } from '../../src/theme/tokens';

type DockTabBarProps = Parameters<
  NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>
>[0];

const NAV_ITEMS: ReadonlyArray<{
  name: 'home' | 'tasks' | 'time' | 'schedule';
  href: '/(tabs)/home' | '/(tabs)/tasks' | '/(tabs)/time' | '/(tabs)/schedule';
  label: string;
  icon: DesignIconName;
}> = [
  { name: 'home', href: '/(tabs)/home', label: 'Ringkasan', icon: 'home' },
  { name: 'tasks', href: '/(tabs)/tasks', label: 'Tugas', icon: 'tasks' },
  { name: 'time', href: '/(tabs)/time', label: 'Waktu', icon: 'clock' },
  { name: 'schedule', href: '/(tabs)/schedule', label: 'Jadwal', icon: 'calendar' },
];

function BrandHeaderTitle() {
  const { colors } = useAppTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <BrandLogo size={26} style={{ borderWidth: 0 }} />
      <Text
        style={{
          fontFamily: AppFonts.sans,
          fontWeight: '800',
          fontSize: 17,
          letterSpacing: -0.35,
          color: colors.ink,
        }}
      >
        WaktuTugas
      </Text>
    </View>
  );
}

function MobileBottomBar({ state, descriptors }: DockTabBarProps) {
  const { colors, isDark } = useAppTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const renderTab = (routeIndex: number) => {
    const route = state.routes[routeIndex];
    if (!route) return null;
    const isFocused = state.index === routeIndex;
    const item = NAV_ITEMS.find((n) => n.name === route.name);
    const label =
      item?.label ??
      (descriptors[route.key]?.options.title as string | undefined) ??
      route.name;
    const iconName: DesignIconName = item?.icon ?? 'home';

    return (
      <Pressable
        key={route.key}
        accessibilityRole="button"
        accessibilityState={isFocused ? { selected: true } : {}}
        accessibilityLabel={label}
        onPress={() => {
          if (!isFocused && item) {
            router.replace(item.href);
          }
        }}
        style={({ pressed }) => [
          styles.navSlot,
          isFocused && { backgroundColor: 'rgba(255, 212, 38, 0.16)' },
          { transform: [{ scale: pressed ? 0.95 : 1 }] },
          Platform.OS === 'web' ? ({ cursor: 'pointer' } as ViewStyle) : null,
        ]}
      >
        <DesignIcon
          name={iconName}
          size={20}
          color={isFocused ? colors.accent : colors.onNav}
          filled={isFocused}
        />
        <Text
          numberOfLines={1}
          style={[
            styles.navLabel,
            {
              color: isFocused ? colors.accent : colors.onNav,
              fontWeight: isFocused ? '700' : '500',
              opacity: isFocused ? 1 : 0.78,
            },
          ]}
        >
          {label}
        </Text>
      </Pressable>
    );
  };

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.bottomBarWrap,
        {
          paddingBottom: Math.max(14, insets.bottom + 8),
        },
      ]}
    >
      <View pointerEvents="box-none" style={styles.floatingDockRow}>
        <View
          style={[
            styles.bottomBar,
            styles.bottomBarFloatingShadow,
            {
              backgroundColor: colors.nav,
              shadowOpacity: isDark ? 0.45 : 0.24,
            },
            Platform.OS === 'web'
              ? ({
                  boxShadow: isDark
                    ? '0 14px 32px rgba(0, 0, 0, 0.55)'
                    : '0 12px 28px rgba(19, 18, 41, 0.24)',
                } as unknown as ViewStyle)
              : null,
          ]}
        >
          <View style={styles.bottomBarInner}>
            {renderTab(0)}
            {renderTab(1)}
            {renderTab(2)}
            {renderTab(3)}
          </View>
        </View>

        <Pressable
          onPress={() => router.push('/task/new')}
          accessibilityRole="button"
          accessibilityLabel="Tambah tugas baru"
          style={({ pressed }) => [
            styles.floatingFab,
            styles.bottomBarFloatingShadow,
            {
              backgroundColor: colors.accent,
              transform: [{ scale: pressed ? 0.93 : 1 }],
              shadowOpacity: isDark ? 0.45 : 0.26,
            },
            Platform.OS === 'web'
              ? ({
                  cursor: 'pointer',
                  boxShadow: '0 10px 24px rgba(19, 18, 41, 0.26)',
                } as unknown as ViewStyle)
              : null,
          ]}
        >
          <DesignIcon name="plus" size={24} color={colors.onAccent} />
        </Pressable>
      </View>
    </View>
  );
}

function DesktopWebSidebar({
  onOpenSearch,
}: {
  onOpenSearch: () => void;
}) {
  const { colors, isDark, setPreference } = useAppTheme();
  const pathname = usePathname();
  const router = useRouter();

  return (
    <View
      style={[
        styles.sidebar,
        {
          backgroundColor: colors.surface,
          borderRightColor: colors.border,
        },
      ]}
    >
      <View style={styles.sidebarBrand}>
        <BrandHeaderTitle />
      </View>

      <Pressable
        onPress={() => router.push('/task/new')}
        accessibilityRole="button"
        accessibilityLabel="Tambah tugas baru"
        style={({ pressed }) => [
          styles.sidebarCta,
          {
            backgroundColor: pressed ? colors.primaryPressed : colors.primary,
            transform: [{ scale: pressed ? 0.985 : 1 }],
          },
          Platform.OS === 'web'
            ? ({
                cursor: 'pointer',
                backgroundImage: `linear-gradient(135deg, ${colors.gradientStart} 0%, ${colors.gradientMid} 65%, ${colors.gradientEnd} 100%)`,
                boxShadow: isDark
                  ? '0 4px 16px rgba(56, 189, 248, 0.20)'
                  : '0 4px 14px rgba(11, 94, 215, 0.25)',
              } as unknown as ViewStyle)
            : null,
        ]}
      >
        <DesignIcon name="plus" size={18} color={colors.onPrimary} />
        <Text style={[styles.sidebarCtaText, { color: colors.onPrimary }]}>
          Tugas baru
        </Text>
      </Pressable>

      <Pressable
        onPress={onOpenSearch}
        accessibilityRole="button"
        accessibilityLabel="Cari cepat"
        style={({ pressed }) => [
          {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            borderRadius: 10,
            borderWidth: 1,
            borderColor: colors.border,
            backgroundColor: pressed ? colors.surfaceMuted : colors.canvas,
            paddingHorizontal: 10,
            paddingVertical: 8,
            marginBottom: 14,
          },
          Platform.OS === 'web'
            ? ({ cursor: 'pointer' } as ViewStyle)
            : null,
        ]}
      >
        <DesignIcon name="search" size={15} color={colors.inkMuted} />
        <Text
          numberOfLines={1}
          style={{
            flex: 1,
            fontFamily: AppFonts.sans,
            fontSize: 12,
            fontWeight: '600',
            color: colors.inkSecondary,
          }}
        >
          Cari cepat
        </Text>
        <View
          style={{
            backgroundColor: colors.surfaceMuted,
            paddingHorizontal: 5,
            paddingVertical: 2,
            borderRadius: 5,
          }}
        >
          <Text
            style={{
              fontFamily: AppFonts.mono,
              fontSize: 9.5,
              fontWeight: '700',
              color: colors.inkMuted,
            }}
          >
            Ctrl+K
          </Text>
        </View>
      </Pressable>

      <Text style={[styles.sidebarSectionLabel, { color: colors.inkMuted }]}>
        RUANG KERJA
      </Text>
      <View style={{ gap: 4 }}>
        {NAV_ITEMS.map((item) => {
          const active =
            pathname === `/${item.name}` || pathname.endsWith(`/${item.name}`);
          return (
            <Pressable
              key={item.name}
              onPress={() => router.replace(item.href)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={item.label}
              style={({ pressed }) => [
                styles.sidebarNavItem,
                active && {
                  backgroundColor: colors.primarySoft,
                },
                pressed && !active && { backgroundColor: colors.surfaceMuted },
                Platform.OS === 'web'
                  ? ({ cursor: 'pointer' } as ViewStyle)
                  : null,
              ]}
            >
              <View
                style={[
                  styles.activeRail,
                  { backgroundColor: active ? colors.primary : 'transparent' },
                ]}
              />
              <DesignIcon
                name={item.icon}
                size={18}
                color={active ? colors.primary : colors.inkSecondary}
                filled={active}
              />
              <Text
                style={[
                  styles.sidebarNavLabel,
                  {
                    color: active ? colors.onPrimarySoft : colors.inkSecondary,
                    fontWeight: active ? '700' : '600',
                  },
                ]}
              >
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Text
        style={[
          styles.sidebarSectionLabel,
          { color: colors.inkMuted, marginTop: 24 },
        ]}
      >
        ALAT & AKUN
      </Text>
      <View style={{ gap: 4 }}>
        {[
          {
            label: 'Galeri dokumentasi',
            icon: 'image' as DesignIconName,
            route: '/gallery' as Href,
          },
          {
            label: 'Wawasan belajar',
            icon: 'barChart' as DesignIconName,
            route: '/insights' as const,
          },
          {
            label: 'Pengingat WhatsApp',
            icon: 'messageCircle' as DesignIconName,
            route: '/whatsapp' as const,
          },
          {
            label: 'Akun & Preferensi',
            icon: 'user' as DesignIconName,
            route: '/account' as const,
          },
        ].map((link) => (
          <Pressable
            key={link.label}
            onPress={() => router.push(link.route)}
            accessibilityRole="button"
            accessibilityLabel={link.label}
            style={({ pressed }) => [
              styles.sidebarNavItem,
              pressed && { backgroundColor: colors.surfaceMuted },
              Platform.OS === 'web' ? ({ cursor: 'pointer' } as ViewStyle) : null,
            ]}
          >
            <View style={styles.activeRail} />
            <DesignIcon name={link.icon} size={18} color={colors.inkSecondary} />
            <Text style={[styles.sidebarNavLabel, { color: colors.inkSecondary }]}>
              {link.label}
            </Text>
          </Pressable>
        ))}
      </View>

      <View style={{ flex: 1 }} />

      {/* Segmented Light / Dark Switcher */}
      <View
        style={[
          styles.themeSegment,
          {
            backgroundColor: colors.surfaceMuted,
            borderColor: colors.border,
          },
        ]}
      >
        <Pressable
          onPress={() => setPreference('light')}
          accessibilityRole="button"
          accessibilityLabel="Mode Terang"
          style={[
            styles.themeSegmentBtn,
            !isDark && {
              backgroundColor: colors.surface,
            },
            Platform.OS === 'web' ? ({ cursor: 'pointer' } as ViewStyle) : null,
          ]}
        >
          <DesignIcon
            name="sun"
            size={14}
            color={!isDark ? colors.ink : colors.inkMuted}
            filled={!isDark}
          />
          <Text
            style={[
              styles.themeSegmentText,
              { color: !isDark ? colors.ink : colors.inkMuted },
            ]}
          >
            Terang
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setPreference('dark')}
          accessibilityRole="button"
          accessibilityLabel="Mode Gelap"
          style={[
            styles.themeSegmentBtn,
            isDark && {
              backgroundColor: colors.surface,
            },
            Platform.OS === 'web' ? ({ cursor: 'pointer' } as ViewStyle) : null,
          ]}
        >
          <DesignIcon
            name="moon"
            size={14}
            color={isDark ? colors.ink : colors.inkMuted}
            filled={isDark}
          />
          <Text
            style={[
              styles.themeSegmentText,
              { color: isDark ? colors.ink : colors.inkMuted },
            ]}
          >
            Gelap
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

export default function TabsLayout() {
  const { colors, isDark, setPreference } = useAppTheme();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isDesktop =
    Platform.OS === 'web' && width >= AppLayout.desktopBreakpoint;
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((open) => !open);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <View style={[styles.shellRoot, { backgroundColor: colors.canvas }]}>
      {isDesktop ? (
        <DesktopWebSidebar onOpenSearch={() => setSearchOpen(true)} />
      ) : null}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Tabs
          tabBar={(props) =>
            isDesktop ? null : <MobileBottomBar {...props} />
          }
          screenOptions={{
            headerShown: !isDesktop,
            headerStyle: { backgroundColor: colors.canvas },
            headerShadowVisible: false,
            headerTitleAlign: 'left',
            headerTitle: () => <BrandHeaderTitle />,
            headerRight: () => (
              <View style={styles.headerActions}>
                <Pressable
                  onPress={() => setSearchOpen(true)}
                  accessibilityRole="button"
                  accessibilityLabel="Cari cepat"
                  style={[
                    styles.headerIconBtn,
                    {
                      backgroundColor: colors.surface,
                      borderWidth: 0,
                    },
                    Platform.OS === 'web'
                      ? ({ cursor: 'pointer' } as ViewStyle)
                      : null,
                  ]}
                >
                  <DesignIcon name="search" size={17} color={colors.ink} />
                </Pressable>
                <Pressable
                  onPress={() => setPreference(isDark ? 'light' : 'dark')}
                  accessibilityRole="button"
                  accessibilityLabel="Ubah tema"
                  style={[
                    styles.headerIconBtn,
                    {
                      backgroundColor: colors.surface,
                      borderWidth: 0,
                    },
                    Platform.OS === 'web'
                      ? ({ cursor: 'pointer' } as ViewStyle)
                      : null,
                  ]}
                >
                  <DesignIcon
                    name={isDark ? 'sun' : 'moon'}
                    size={18}
                    color={colors.ink}
                    filled
                  />
                </Pressable>
                <Pressable
                  onPress={() => router.push('/account')}
                  accessibilityRole="button"
                  accessibilityLabel="Akun Anda"
                  style={[
                    styles.headerIconBtn,
                    {
                      backgroundColor: colors.surface,
                      borderWidth: 0,
                    },
                    Platform.OS === 'web'
                      ? ({ cursor: 'pointer' } as ViewStyle)
                      : null,
                  ]}
                >
                  <DesignIcon name="user" size={19} color={colors.ink} />
                </Pressable>
              </View>
            ),
          }}
        >
          <Tabs.Screen name="home" options={{ title: 'Ringkasan' }} />
          <Tabs.Screen name="tasks" options={{ title: 'Tugas' }} />
          <Tabs.Screen name="time" options={{ title: 'Waktu' }} />
          <Tabs.Screen name="schedule" options={{ title: 'Jadwal' }} />
        </Tabs>
      </View>
      <QuickSearchModal
        visible={searchOpen}
        onClose={() => setSearchOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  shellRoot: {
    flex: 1,
    flexDirection: 'row',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginRight: 16,
  },
  headerIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#131229',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  bottomBarWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'transparent',
    paddingHorizontal: 16,
    paddingTop: 4,
    alignItems: 'center',
  },
  floatingDockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    width: '100%',
    maxWidth: 460,
  },
  bottomBar: {
    flex: 1,
    borderRadius: 999,
    paddingVertical: 6,
    paddingHorizontal: 6,
  },
  bottomBarFloatingShadow: {
    shadowColor: '#131229',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.24,
    shadowRadius: 22,
    elevation: 14,
  },
  bottomBarInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 2,
    width: '100%',
  },
  navSlot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 46,
    borderRadius: 999,
    paddingVertical: 6,
    paddingHorizontal: 4,
    gap: 3,
  },
  navLabel: {
    fontFamily: AppFonts.sans,
    fontSize: 10,
    lineHeight: 12,
  },
  floatingFab: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sidebar: {
    width: AppLayout.sidebarWidth,
    borderRightWidth: 1,
    paddingHorizontal: 14,
    paddingTop: 22,
    paddingBottom: 18,
  },
  sidebarBrand: {
    paddingHorizontal: 6,
    marginBottom: 20,
  },
  sidebarCta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    height: 44,
    paddingHorizontal: 16,
    marginBottom: 22,
    gap: 8,
  },
  sidebarCtaText: {
    fontFamily: AppFonts.sans,
    fontSize: 14,
    fontWeight: '700',
  },
  sidebarSectionLabel: {
    fontFamily: AppFonts.sans,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
    paddingHorizontal: 10,
    marginBottom: 8,
  },
  sidebarNavItem: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 11,
    paddingVertical: 10,
    paddingRight: 12,
    paddingLeft: 8,
    gap: 10,
  },
  activeRail: {
    width: 3,
    height: 18,
    borderRadius: 2,
  },
  sidebarNavLabel: {
    fontFamily: AppFonts.sans,
    fontSize: 13.5,
    fontWeight: '600',
  },
  themeSegment: {
    flexDirection: 'row',
    borderRadius: 12,
    borderWidth: 1,
    padding: 3,
    gap: 3,
  },
  themeSegmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 9,
    paddingVertical: 8,
    gap: 6,
  },
  themeSegmentText: {
    fontFamily: AppFonts.sans,
    fontSize: 12,
    fontWeight: '600',
  },
});
