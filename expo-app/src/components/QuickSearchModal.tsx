import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  ViewStyle,
} from 'react-native';
import { Href, useRouter } from 'expo-router';
import { DesignIcon, DesignIconName } from './DesignIcon';
import { clockLabel, dateLabel } from '../planner/time';
import { usePlanner } from '../state/PlannerContext';
import { useAppTheme } from '../theme/ThemeContext';
import { AppFonts } from '../theme/tokens';

interface SearchEntry {
  id: string;
  group: 'Aksi' | 'Tugas' | 'Sesi';
  title: string;
  subtitle: string;
  icon: DesignIconName;
  route: Href;
}

const QUICK_NAV_ITEMS: readonly SearchEntry[] = [
  {
    id: 'nav-auto-input',
    group: 'Aksi',
    title: 'Auto-Input dari Chat / Foto',
    subtitle: 'Ekstrak tugas otomatis dari chat WA atau foto dosen',
    icon: 'camera',
    route: '/(tabs)/tasks?autoInput=1' as Href,
  },
  {
    id: 'nav-new-task',
    group: 'Aksi',
    title: 'Tambah tugas baru',
    subtitle: 'Buka form & template kuliah sekali klik',
    icon: 'plus',
    route: '/task/new' as Href,
  },
  {
    id: 'nav-home',
    group: 'Aksi',
    title: 'Ringkasan',
    subtitle: 'Halaman utama hari ini',
    icon: 'home',
    route: '/(tabs)/home' as Href,
  },
  {
    id: 'nav-tasks',
    group: 'Aksi',
    title: 'Daftar tugas',
    subtitle: 'Tampilan List, Board & Table',
    icon: 'tasks',
    route: '/(tabs)/tasks' as Href,
  },
  {
    id: 'nav-time',
    group: 'Aksi',
    title: 'Waktu & kapasitas',
    subtitle: 'Jam luang dan kegiatan tetap',
    icon: 'clock',
    route: '/(tabs)/time' as Href,
  },
  {
    id: 'nav-schedule',
    group: 'Aksi',
    title: 'Jadwal 14 hari',
    subtitle: 'Kalender & sesi terjadwal',
    icon: 'calendar',
    route: '/(tabs)/schedule' as Href,
  },
  {
    id: 'nav-gallery',
    group: 'Aksi',
    title: 'Galeri dokumentasi',
    subtitle: 'Semua foto catatan & progres jadwal',
    icon: 'image',
    route: '/gallery' as Href,
  },
  {
    id: 'nav-wrapped',
    group: 'Aksi',
    title: 'Kartu Wrapped Mingguan',
    subtitle: 'Unduh & bagikan progres belajar ke IG Story / WA',
    icon: 'upload',
    route: '/insights?wrapped=1' as Href,
  },
  {
    id: 'nav-insights',
    group: 'Aksi',
    title: 'Wawasan belajar',
    subtitle: 'Refleksi fokus & konsistensi',
    icon: 'barChart',
    route: '/insights' as Href,
  },
  {
    id: 'nav-whatsapp',
    group: 'Aksi',
    title: 'Pengingat WhatsApp',
    subtitle: 'Atur notifikasi & bot WhatsApp',
    icon: 'messageCircle',
    route: '/whatsapp' as Href,
  },
  {
    id: 'nav-account',
    group: 'Aksi',
    title: 'Akun & preferensi',
    subtitle: 'Profil, mode gelap & pengingat email',
    icon: 'user',
    route: '/account' as Href,
  },
];

export function QuickSearchModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const planner = usePlanner();
  const router = useRouter();
  const { colors } = useAppTheme();
  const [query, setQuery] = useState('');
  const inputRef = useRef<React.ComponentRef<typeof TextInput> | null>(null);

  useEffect(() => {
    if (visible) {
      setQuery('');
      const timer = setTimeout(() => inputRef.current?.focus(), 60);
      return () => clearTimeout(timer);
    }
  }, [visible]);

  const allEntries = useMemo<SearchEntry[]>(() => {
    const taskEntries: SearchEntry[] = planner.snapshot.tasks.map((t) => ({
      id: `task-${t.id}`,
      group: 'Tugas',
      title: t.title,
      subtitle: `${t.course ? `${t.course} · ` : ''}${t.remainingMinutes === 0 ? 'Selesai' : `${t.remainingMinutes}m`} · ${dateLabel(t.deadlineAt)}`,
      icon: t.remainingMinutes === 0 ? 'checkCircle' : 'tasks',
      route: `/task/${t.id}` as Href,
    }));

    const sessionEntries: SearchEntry[] = [...planner.snapshot.sessions]
      .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime())
      .slice(0, 20)
      .map((s) => {
        const task = planner.taskById(s.taskId);
        return {
          id: `sess-${s.id}`,
          group: 'Sesi',
          title: task?.title ?? s.taskId,
          subtitle: `${dateLabel(s.startsAt)} · ${clockLabel(s.startsAt)}–${clockLabel(s.endsAt)} WIB`,
          icon: 'clock',
          route: `/session/${s.id}` as Href,
        };
      });

    return [...QUICK_NAV_ITEMS, ...taskEntries, ...sessionEntries];
  }, [planner]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return QUICK_NAV_ITEMS.slice(0, 7);
    }
    return allEntries
      .filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          item.group.toLowerCase().includes(q),
      )
      .slice(0, 14);
  }, [allEntries, query]);

  const handleSelect = (item: SearchEntry) => {
    onClose();
    router.push(item.route);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          onPress={(e) => e.stopPropagation()}
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}
        >
          {/* Search Input Row */}
          <View
            style={[
              styles.inputRow,
              { borderBottomColor: colors.border },
            ]}
          >
            <DesignIcon name="search" size={18} color={colors.primary} />
            <TextInput
              ref={inputRef}
              value={query}
              onChangeText={setQuery}
              placeholder="Cari tugas, sesi jadwal, atau halaman…"
              placeholderTextColor={colors.inkMuted}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="go"
              onSubmitEditing={() => {
                if (results.length > 0) handleSelect(results[0]);
              }}
              style={[styles.input, { color: colors.ink }]}
            />
            {query.length > 0 ? (
              <Pressable onPress={() => setQuery('')} hitSlop={6}>
                <DesignIcon name="x" size={16} color={colors.inkMuted} />
              </Pressable>
            ) : Platform.OS === 'web' ? (
              <View
                style={[
                  styles.escBadge,
                  { backgroundColor: colors.surfaceMuted },
                ]}
              >
                <Text style={[styles.escText, { color: colors.inkMuted }]}>
                  ESC
                </Text>
              </View>
            ) : null}
          </View>

          {/* Results List */}
          <ScrollView
            keyboardShouldPersistTaps="handled"
            style={styles.list}
            contentContainerStyle={styles.listContent}
          >
            {results.length === 0 ? (
              <View style={styles.emptyWrap}>
                <Text style={[styles.emptyText, { color: colors.inkMuted }]}>
                  Tidak ditemukan hasil untuk "{query}"
                </Text>
              </View>
            ) : (
              results.map((item) => (
                <Pressable
                  key={item.id}
                  onPress={() => handleSelect(item)}
                  accessibilityRole="button"
                  accessibilityLabel={item.title}
                  style={({ pressed }) => [
                    styles.itemRow,
                    pressed && { backgroundColor: colors.surfaceMuted },
                    Platform.OS === 'web'
                      ? ({ cursor: 'pointer' } as ViewStyle)
                      : null,
                  ]}
                >
                  <View
                    style={[
                      styles.iconWrap,
                      {
                        backgroundColor:
                          item.group === 'Tugas'
                            ? colors.primarySoft
                            : item.group === 'Sesi'
                              ? colors.pastelAmberBg
                              : colors.surfaceMuted,
                      },
                    ]}
                  >
                    <DesignIcon
                      name={item.icon}
                      size={16}
                      color={
                        item.group === 'Tugas'
                          ? colors.primary
                          : item.group === 'Sesi'
                            ? colors.pastelAmberFg
                            : colors.inkSecondary
                      }
                    />
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text
                      numberOfLines={1}
                      style={[styles.itemTitle, { color: colors.ink }]}
                    >
                      {item.title}
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.itemSub,
                        { color: colors.inkSecondary },
                      ]}
                    >
                      {item.subtitle}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.groupPill,
                      { backgroundColor: colors.surfaceMuted },
                    ]}
                  >
                    <Text
                      style={[
                        styles.groupPillText,
                        { color: colors.inkMuted },
                      ]}
                    >
                      {item.group}
                    </Text>
                  </View>
                </Pressable>
              ))
            )}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(13, 12, 32, 0.58)',
    alignItems: 'center',
    paddingTop: 72,
    paddingHorizontal: 16,
  },
  card: {
    width: '100%',
    maxWidth: 520,
    maxHeight: '72%',
    borderRadius: 20,
    borderWidth: 1,
    overflow: 'hidden',
    shadowColor: '#131229',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.28,
    shadowRadius: 28,
    elevation: 14,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    height: 50,
    borderBottomWidth: 1,
  },
  input: {
    flex: 1,
    fontFamily: AppFonts.sans,
    fontSize: 14,
    paddingVertical: 6,
  },
  escBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  escText: {
    fontFamily: AppFonts.mono,
    fontSize: 10,
    fontWeight: '700',
  },
  list: {
    maxHeight: 360,
  },
  listContent: {
    padding: 6,
    gap: 2,
  },
  emptyWrap: {
    paddingVertical: 24,
    alignItems: 'center',
  },
  emptyText: {
    fontFamily: AppFonts.sans,
    fontSize: 12.5,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 12,
  },
  iconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemTitle: {
    fontFamily: AppFonts.sans,
    fontSize: 13,
    fontWeight: '700',
  },
  itemSub: {
    fontFamily: AppFonts.sans,
    fontSize: 11,
    marginTop: 1,
  },
  groupPill: {
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  groupPillText: {
    fontFamily: AppFonts.sans,
    fontSize: 10,
    fontWeight: '700',
  },
});
