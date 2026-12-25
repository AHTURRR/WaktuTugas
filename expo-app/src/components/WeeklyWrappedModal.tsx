import React, { useEffect, useMemo, useState } from 'react';
import {
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { DesignIcon } from './DesignIcon';
import { useToast } from './ToastProvider';
import { AppButton } from './ui';
import {
  SessionPhoto,
  listSessionPhotos,
} from '../data/sessionDocumentationApi';
import { downloadWrappedStoryPngWeb } from '../data/wrappedImageExporter';
import {
  WrappedThemeId,
  buildWeeklyWrappedStats,
  formatWrappedShareCaption,
} from '../planner/weeklyWrapped';
import { useAuth } from '../state/AuthContext';
import { usePlanner } from '../state/PlannerContext';
import { useAppTheme } from '../theme/ThemeContext';
import { AppFonts } from '../theme/tokens';

const CARD_THEMES: Record<
  WrappedThemeId,
  {
    label: string;
    bg: string;
    accentShape: string;
    cardBg: string;
    ink: string;
    inkSub: string;
    badgeBg: string;
    badgeFg: string;
    statBg: string;
  }
> = {
  cobalt: {
    label: 'Cobalt',
    bg: '#3B49FF',
    accentShape: 'rgba(255, 212, 38, 0.22)',
    cardBg: '#131229',
    ink: '#FFFFFF',
    inkSub: 'rgba(255,255,255,0.82)',
    badgeBg: '#FFD426',
    badgeFg: '#131229',
    statBg: 'rgba(19, 18, 41, 0.32)',
  },
  midnight: {
    label: 'Midnight',
    bg: '#131229',
    accentShape: 'rgba(59, 73, 255, 0.25)',
    cardBg: '#222044',
    ink: '#FFFFFF',
    inkSub: 'rgba(255,255,255,0.78)',
    badgeBg: '#FFD426',
    badgeFg: '#131229',
    statBg: 'rgba(59, 73, 255, 0.28)',
  },
  butter: {
    label: 'Butter',
    bg: '#FFD426',
    accentShape: 'rgba(59, 73, 255, 0.16)',
    cardBg: '#131229',
    ink: '#131229',
    inkSub: 'rgba(19,18,41,0.76)',
    badgeBg: '#131229',
    badgeFg: '#FFD426',
    statBg: 'rgba(255,255,255,0.68)',
  },
};

export function WeeklyWrappedModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const auth = useAuth();
  const planner = usePlanner();
  const { colors } = useAppTheme();
  const { showToast } = useToast();

  const [themeId, setThemeId] = useState<WrappedThemeId>('cobalt');
  const [photos, setPhotos] = useState<SessionPhoto[]>([]);
  const [totalPhotoCount, setTotalPhotoCount] = useState(0);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (!visible) return;
    let mounted = true;
    void listSessionPhotos({ isDemoMode: planner.isDemoMode })
      .then((list) => {
        if (mounted) {
          setTotalPhotoCount(list.length);
          setPhotos(list.slice(0, 3));
        }
      })
      .catch(() => {
        // Ignore photo load failures; card still renders cleanly
      });
    return () => {
      mounted = false;
    };
  }, [visible, planner.isDemoMode]);

  useEffect(() => {
    if (!visible || Platform.OS !== 'web' || typeof window === 'undefined') {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible, onClose]);

  const stats = useMemo(
    () =>
      buildWeeklyWrappedStats({
        snapshot: planner.snapshot,
        now: planner.now,
        photoCount: totalPhotoCount,
        userName: auth.userName ?? null,
      }),
    [planner.snapshot, planner.now, totalPhotoCount, auth.userName],
  );

  const palette = CARD_THEMES[themeId];
  const caption = useMemo(() => formatWrappedShareCaption(stats), [stats]);

  const handleDownloadPng = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const ok = await downloadWrappedStoryPngWeb({
        stats,
        theme: themeId,
        photoUrls: photos.map((p) => p.imageUrl).filter(Boolean),
      });
      if (ok) {
        showToast({
          message: 'Kartu IG Story (1080×1920 PNG) berhasil diunduh!',
          tone: 'success',
        });
      } else {
        showToast({
          message: 'Unduh PNG hanya tersedia di browser web.',
          tone: 'info',
        });
      }
    } catch {
      showToast({
        message: 'Gagal membuat gambar PNG. Coba lagi beberapa saat.',
        tone: 'danger',
      });
    } finally {
      setExporting(false);
    }
  };

  const handleShareCaption = async () => {
    try {
      if (Platform.OS === 'web') {
        await Clipboard.setStringAsync(caption);
        showToast({
          message: 'Caption Wrapped disalin — siap tempel ke WA / IG!',
          tone: 'success',
        });
        return;
      }
      await Share.share({ message: caption });
    } catch {
      showToast({
        message: 'Gagal membagikan caption. Coba salin ulang.',
        tone: 'danger',
      });
    }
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
            styles.shell,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}
        >
          {/* Modal Header */}
          <View style={styles.topBar}>
            <Text style={[styles.topTitle, { color: colors.ink }]}>
              Kartu Progres Mingguan
            </Text>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Tutup"
              style={[
                styles.closeBtn,
                { backgroundColor: colors.surfaceMuted },
              ]}
            >
              <DesignIcon name="x" size={17} color={colors.ink} />
            </Pressable>
          </View>

          {/* Theme Switcher */}
          <View style={styles.themeRow}>
            {(['cobalt', 'midnight', 'butter'] as const).map((tid) => {
              const active = themeId === tid;
              return (
                <Pressable
                  key={tid}
                  onPress={() => setThemeId(tid)}
                  style={({ pressed }) => [
                    styles.themeChip,
                    {
                      backgroundColor: active
                        ? colors.panel
                        : colors.surfaceMuted,
                      transform: [{ scale: pressed ? 0.95 : 1 }],
                    },
                    Platform.OS === 'web'
                      ? ({ cursor: 'pointer' } as ViewStyle)
                      : null,
                  ]}
                >
                  <View
                    style={[
                      styles.themeDot,
                      { backgroundColor: CARD_THEMES[tid].bg },
                    ]}
                  />
                  <Text
                    style={[
                      styles.themeChipText,
                      { color: active ? '#FFFFFF' : colors.ink },
                    ]}
                  >
                    {CARD_THEMES[tid].label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollBody}
          >
            {/* Visual Story Card Preview */}
            <View
              style={[
                styles.storyCard,
                { backgroundColor: palette.bg },
              ]}
            >
              {/* Clean geometric accents (no strokes, no blur) */}
              <View
                pointerEvents="none"
                style={[
                  styles.shapeTopRight,
                  { backgroundColor: palette.accentShape },
                ]}
              />
              <View
                pointerEvents="none"
                style={[
                  styles.shapeBottomLeft,
                  { backgroundColor: palette.accentShape },
                ]}
              />

              <View
                style={[
                  styles.wrappedBadge,
                  { backgroundColor: palette.badgeBg },
                ]}
              >
                <Text
                  style={[styles.wrappedBadgeText, { color: palette.badgeFg }]}
                >
                  WAKTUTUGAS WRAPPED
                </Text>
              </View>

              <Text style={[styles.rangeText, { color: palette.inkSub }]}>
                {stats.userName} · {stats.rangeLabel}
              </Text>

              <Text style={[styles.heroLabel, { color: palette.inkSub }]}>
                TOTAL FOKUS MINGGU INI
              </Text>
              <Text style={[styles.heroMetric, { color: palette.ink }]}>
                {stats.focusDurationLabel}
              </Text>

              {/* Persona Block */}
              <View
                style={[
                  styles.personaBox,
                  { backgroundColor: palette.cardBg },
                ]}
              >
                <Text style={styles.personaTitle}>{stats.personaTitle}</Text>
                <Text style={styles.personaTagline}>
                  {stats.personaTagline}
                </Text>
              </View>

              {/* 3 Stat Tiles */}
              <View style={styles.kpiRow}>
                {[
                  { val: String(stats.completedSessions), label: 'Sesi' },
                  { val: `${stats.activeDays}/7`, label: 'Hari aktif' },
                  { val: String(stats.completedTasks), label: 'Tuntas' },
                ].map((item) => (
                  <View
                    key={item.label}
                    style={[styles.kpiBox, { backgroundColor: palette.statBg }]}
                  >
                    <Text style={[styles.kpiVal, { color: palette.ink }]}>
                      {item.val}
                    </Text>
                    <Text style={[styles.kpiLbl, { color: palette.inkSub }]}>
                      {item.label}
                    </Text>
                  </View>
                ))}
              </View>

              {stats.topCourse ? (
                <View
                  style={[
                    styles.courseBar,
                    { backgroundColor: palette.statBg },
                  ]}
                >
                  <Text style={[styles.courseLbl, { color: palette.inkSub }]}>
                    MATA KULIAH UTAMA
                  </Text>
                  <Text
                    numberOfLines={1}
                    style={[styles.courseVal, { color: palette.ink }]}
                  >
                    {stats.topCourse}
                  </Text>
                </View>
              ) : null}

              {/* Optional Photo Collage */}
              {photos.length > 0 ? (
                <View style={styles.collageRow}>
                  {photos.map((p) => (
                    <View key={p.id} style={styles.collageItem}>
                      <Image
                        source={{ uri: p.imageUrl }}
                        resizeMode="cover"
                        style={styles.collageImg}
                      />
                    </View>
                  ))}
                </View>
              ) : null}

              {/* Footer Watermark */}
              <View style={styles.watermarkRow}>
                <Text style={[styles.watermarkBrand, { color: palette.ink }]}>
                  WaktuTugas
                </Text>
                <Text
                  style={[styles.watermarkUrl, { color: palette.inkSub }]}
                >
                  waktutugas.vercel.app
                </Text>
              </View>
            </View>
          </ScrollView>

          {/* Bottom Actions */}
          <View style={[styles.footer, { borderTopColor: colors.border }]}>
            {Platform.OS === 'web' ? (
              <View style={{ flex: 1 }}>
                <AppButton
                  label={exporting ? 'Membuat PNG…' : 'Unduh Story (PNG)'}
                  icon="download"
                  highlighted
                  compact
                  loading={exporting}
                  disabled={exporting}
                  onPress={() => void handleDownloadPng()}
                />
              </View>
            ) : null}
            <View style={{ flex: 1 }}>
              <AppButton
                label={Platform.OS === 'web' ? 'Salin Caption' : 'Bagikan WA / IG'}
                icon="messageCircle"
                highlighted={Platform.OS !== 'web'}
                secondary={Platform.OS === 'web'}
                compact
                onPress={() => void handleShareCaption()}
              />
            </View>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(13, 12, 32, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 14,
  },
  shell: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '92%',
    borderRadius: 24,
    borderWidth: 1,
    overflow: 'hidden',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 8,
  },
  topTitle: {
    fontFamily: AppFonts.sans,
    fontSize: 15,
    fontWeight: '800',
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  themeRow: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  themeChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 6,
    borderRadius: 999,
  },
  themeDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  themeChipText: {
    fontFamily: AppFonts.sans,
    fontSize: 11.5,
    fontWeight: '700',
  },
  scrollBody: {
    paddingHorizontal: 16,
    paddingBottom: 14,
  },
  storyCard: {
    borderRadius: 22,
    padding: 18,
    overflow: 'hidden',
    position: 'relative',
    gap: 10,
  },
  shapeTopRight: {
    position: 'absolute',
    top: -40,
    right: -40,
    width: 140,
    height: 140,
    borderRadius: 46,
  },
  shapeBottomLeft: {
    position: 'absolute',
    bottom: -48,
    left: -40,
    width: 130,
    height: 130,
    borderRadius: 42,
  },
  wrappedBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  wrappedBadgeText: {
    fontFamily: AppFonts.sans,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  rangeText: {
    fontFamily: AppFonts.sans,
    fontSize: 11.5,
    fontWeight: '600',
  },
  heroLabel: {
    fontFamily: AppFonts.sans,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginTop: 4,
  },
  heroMetric: {
    fontFamily: AppFonts.sans,
    fontSize: 36,
    lineHeight: 40,
    fontWeight: '800',
    letterSpacing: -0.8,
  },
  personaBox: {
    borderRadius: 16,
    padding: 12,
    gap: 3,
  },
  personaTitle: {
    fontFamily: AppFonts.sans,
    fontSize: 15,
    fontWeight: '800',
    color: '#FFD426',
  },
  personaTagline: {
    fontFamily: AppFonts.sans,
    fontSize: 11.5,
    color: 'rgba(255,255,255,0.86)',
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 8,
  },
  kpiBox: {
    flex: 1,
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 10,
  },
  kpiVal: {
    fontFamily: AppFonts.mono,
    fontSize: 18,
    fontWeight: '800',
  },
  kpiLbl: {
    fontFamily: AppFonts.sans,
    fontSize: 10.5,
    fontWeight: '600',
    marginTop: 2,
  },
  courseBar: {
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  courseLbl: {
    fontFamily: AppFonts.sans,
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  courseVal: {
    fontFamily: AppFonts.sans,
    fontSize: 13,
    fontWeight: '800',
    marginTop: 2,
  },
  collageRow: {
    flexDirection: 'row',
    gap: 8,
  },
  collageItem: {
    flex: 1,
    aspectRatio: 1,
    borderRadius: 12,
    overflow: 'hidden',
  },
  collageImg: {
    width: '100%',
    height: '100%',
  },
  watermarkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  watermarkBrand: {
    fontFamily: AppFonts.sans,
    fontSize: 13,
    fontWeight: '800',
  },
  watermarkUrl: {
    fontFamily: AppFonts.mono,
    fontSize: 10.5,
    fontWeight: '600',
  },
  footer: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
  },
});
