import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  ViewStyle,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { DesignIcon } from '../src/components/DesignIcon';
import { PhotoLightboxModal } from '../src/components/PhotoLightboxModal';
import { WeeklyWrappedModal } from '../src/components/WeeklyWrappedModal';
import { useToast } from '../src/components/ToastProvider';
import {
  AppButton,
  EmptyState,
  PageContent,
  PaperCard,
  SelectChip,
  uiTextStyles,
  useIsDesktopWeb,
} from '../src/components/ui';
import { pickDocumentationPhoto } from '../src/data/photoPicker';
import {
  MAX_CAPTION_LENGTH,
  SessionPhoto,
  computeGalleryStats,
  deleteSessionPhoto,
  extractGalleryTaskFilters,
  filterGalleryPhotos,
  listSessionPhotos,
  updateSessionPhotoCaption,
  uploadSessionPhoto,
} from '../src/data/sessionDocumentationApi';
import { clockLabel, dateLabel, wibDateKey } from '../src/planner/time';
import { usePlanner } from '../src/state/PlannerContext';
import { useAppTheme } from '../src/theme/ThemeContext';
import { AppFonts, AppLayout } from '../src/theme/tokens';

export default function GalleryScreen() {
  const planner = usePlanner();
  const router = useRouter();
  const { showToast } = useToast();
  const { colors, isDark } = useAppTheme();
  const isDesktop = useIsDesktopWeb();

  const [photos, setPhotos] = useState<SessionPhoto[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [taskFilter, setTaskFilter] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [selectedPhoto, setSelectedPhoto] = useState<SessionPhoto | null>(null);

  // Quick upload modal from gallery
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [wrappedOpen, setWrappedOpen] = useState(false);
  const [chosenSessionId, setChosenSessionId] = useState<string>('');
  const [captionDraft, setCaptionDraft] = useState('');
  const [uploading, setUploading] = useState(false);

  const sortedSessions = useMemo(
    () =>
      [...planner.snapshot.sessions].sort(
        (a, b) => b.startsAt.getTime() - a.startsAt.getTime(),
      ),
    [planner.snapshot.sessions],
  );

  useEffect(() => {
    if (!chosenSessionId) {
      if (sortedSessions.length > 0) {
        setChosenSessionId(sortedSessions[0].id);
      } else {
        setChosenSessionId(`cal-${wibDateKey(planner.now)}`);
      }
    }
  }, [chosenSessionId, sortedSessions, planner.now]);

  const loadGallery = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const data = await listSessionPhotos({
          isDemoMode: planner.isDemoMode,
        });
        setPhotos(data);
      } catch (err) {
        showToast({
          message:
            err instanceof Error
              ? err.message
              : 'Gagal memuat galeri dokumentasi.',
          tone: 'danger',
        });
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [planner.isDemoMode, showToast],
  );

  const hasLoadedRef = React.useRef(false);
  useFocusEffect(
    useCallback(() => {
      void loadGallery(hasLoadedRef.current).finally(() => {
        hasLoadedRef.current = true;
      });
    }, [loadGallery]),
  );

  const stats = useMemo(() => computeGalleryStats(photos), [photos]);
  const taskFilters = useMemo(
    () => extractGalleryTaskFilters(photos),
    [photos],
  );
  const filteredPhotos = useMemo(
    () =>
      filterGalleryPhotos(photos, {
        taskTitleFilter: taskFilter,
        query,
      }),
    [photos, taskFilter, query],
  );

  const handleUploadFromGallery = async () => {
    if (uploading) return;
    const session = sortedSessions.find((s) => s.id === chosenSessionId);
    const fallbackDateKey = wibDateKey(planner.now);
    const task = session ? planner.taskById(session.taskId) : undefined;
    setUploading(true);
    try {
      const picked = await pickDocumentationPhoto();
      if (!picked) return;
      const created = await uploadSessionPhoto({
        sessionId: session ? session.id : `cal-${fallbackDateKey}`,
        taskId: session ? (task?.id ?? session.taskId) : null,
        taskTitle: session
          ? (task?.title ?? session.taskId)
          : `Dokumentasi ${dateLabel(planner.now)}`,
        sessionStartsAt: session ? session.startsAt : planner.now,
        caption: captionDraft,
        photo: picked,
        isDemoMode: planner.isDemoMode,
      });
      setPhotos((prev) => [created, ...prev]);
      setCaptionDraft('');
      setUploadModalOpen(false);
      showToast({
        message: 'Foto dokumentasi berhasil ditambahkan ke galeri!',
        tone: 'success',
      });
    } catch (err) {
      showToast({
        message:
          err instanceof Error
            ? err.message
            : 'Gagal mengunggah foto dokumentasi.',
        tone: 'danger',
      });
    } finally {
      setUploading(false);
    }
  };

  const handleSaveCaption = async (
    photo: SessionPhoto,
    nextCaption: string,
  ) => {
    try {
      const clean = await updateSessionPhotoCaption({
        id: photo.id,
        caption: nextCaption,
        isDemoMode: planner.isDemoMode,
      });
      setPhotos((prev) =>
        prev.map((p) => (p.id === photo.id ? { ...p, caption: clean } : p)),
      );
      setSelectedPhoto((prev) =>
        prev && prev.id === photo.id ? { ...prev, caption: clean } : prev,
      );
      showToast({ message: 'Catatan foto diperbarui.', tone: 'success' });
    } catch (err) {
      showToast({
        message:
          err instanceof Error
            ? err.message
            : 'Gagal memperbarui catatan foto.',
        tone: 'danger',
      });
      throw err;
    }
  };

  const handleDelete = async (photo: SessionPhoto) => {
    try {
      await deleteSessionPhoto({ photo, isDemoMode: planner.isDemoMode });
      setPhotos((prev) => prev.filter((p) => p.id !== photo.id));
      showToast({ message: 'Foto dokumentasi dihapus.', tone: 'info' });
    } catch (err) {
      showToast({
        message:
          err instanceof Error ? err.message : 'Gagal menghapus foto.',
        tone: 'danger',
      });
      throw err;
    }
  };

  const offline = planner.isOfflineSnapshot;

  return (
    <>
      <PageContent
        wide
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void loadGallery(true);
            }}
            tintColor={colors.primary}
          />
        }
      >
        {/* Compact Cobalt Header Bar */}
        <View
          style={[
            styles.heroCard,
            { backgroundColor: colors.primary },
          ]}
        >
          <View style={styles.heroFooterRow}>
            <View style={{ flex: 1, minWidth: 140 }}>
              <Text style={styles.heroTitle}>Galeri Jadwal</Text>
              <Text style={styles.heroSub}>
                {stats.totalPhotos} foto · {stats.documentedSessions} sesi · {stats.documentedTasks} tugas
              </Text>
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Pressable
                onPress={() => setWrappedOpen(true)}
                accessibilityRole="button"
                accessibilityLabel="Buka kartu Wrapped mingguan"
                style={({ pressed }) => [
                  styles.heroCta,
                  {
                    backgroundColor: 'rgba(19, 18, 41, 0.34)',
                    transform: [{ scale: pressed ? 0.95 : 1 }],
                  },
                  Platform.OS === 'web'
                    ? ({ cursor: 'pointer' } as ViewStyle)
                    : null,
                ]}
              >
                <DesignIcon name="upload" size={14} color="#FFFFFF" />
                <Text style={[styles.heroCtaText, { color: '#FFFFFF' }]}>
                  Wrapped
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setUploadModalOpen(true)}
                disabled={offline}
                accessibilityRole="button"
                accessibilityLabel="Tambah foto dokumentasi"
                style={({ pressed }) => [
                  styles.heroCta,
                  {
                    backgroundColor: colors.accent,
                    opacity: offline ? 0.5 : 1,
                    transform: [{ scale: pressed ? 0.95 : 1 }],
                  },
                  Platform.OS === 'web'
                    ? ({ cursor: 'pointer' } as ViewStyle)
                    : null,
                ]}
              >
                <DesignIcon name="camera" size={15} color={colors.onAccent} />
                <Text style={[styles.heroCtaText, { color: colors.onAccent }]}>
                  Foto
                </Text>
              </Pressable>
            </View>
          </View>
        </View>

        {/* Search & Task Filter */}
        <PaperCard style={{ marginBottom: AppLayout.space12 }}>
          <View
            style={[
              styles.searchRow,
              {
                backgroundColor: colors.canvas,
                borderColor: colors.border,
              },
            ]}
          >
            <DesignIcon name="search" size={16} color={colors.inkMuted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Cari catatan atau nama tugas..."
              placeholderTextColor={colors.inkMuted}
              style={[styles.searchInput, { color: colors.ink }]}
            />
            {query.length > 0 ? (
              <Pressable
                onPress={() => setQuery('')}
                accessibilityRole="button"
                accessibilityLabel="Bersihkan pencarian"
              >
                <DesignIcon name="x" size={16} color={colors.inkMuted} />
              </Pressable>
            ) : null}
          </View>

          {taskFilters.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterChipsRow}
            >
              <SelectChip
                label={`Semua (${photos.length})`}
                selected={taskFilter === null}
                onPress={() => setTaskFilter(null)}
              />
              {taskFilters.map((f) => (
                <SelectChip
                  key={f.title}
                  label={`${f.title} (${f.count})`}
                  selected={taskFilter === f.title}
                  onPress={() =>
                    setTaskFilter((cur) => (cur === f.title ? null : f.title))
                  }
                />
              ))}
            </ScrollView>
          ) : null}
        </PaperCard>

        {/* Gallery Grid */}
        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="small" color={colors.primary} />
            <Text
              style={[
                uiTextStyles.bodySmall,
                { color: colors.inkSecondary, marginTop: 8 },
              ]}
            >
              Memuat galeri dokumentasi…
            </Text>
          </View>
        ) : filteredPhotos.length === 0 ? (
          <EmptyState
            title={
              photos.length === 0
                ? 'Belum ada foto dokumentasi'
                : 'Tidak ada foto yang cocok'
            }
            message={
              photos.length === 0
                ? 'Tambahkan foto dokumentasi di setiap sesi jadwal agar seluruh progres belajarmu terkumpul rapi di galeri ini.'
                : 'Coba ubah kata kunci pencarian atau pilih filter tugas lain.'
            }
          />
        ) : (
          <View style={styles.galleryGrid}>
            {filteredPhotos.map((photo) => (
              <Pressable
                key={photo.id}
                onPress={() => setSelectedPhoto(photo)}
                accessibilityRole="button"
                accessibilityLabel={`${photo.taskTitle || 'Dokumentasi'} ${photo.caption}`}
                style={({ pressed }) => [
                  styles.photoCard,
                  !isDark && styles.photoCardShadow,
                  {
                    width: isDesktop ? '23.5%' : '48%',
                    backgroundColor: colors.surface,
                    borderWidth: isDark ? 1 : 0,
                    borderColor: colors.border,
                    transform: [{ scale: pressed ? 0.97 : 1 }],
                  },
                  Platform.OS === 'web'
                    ? ({ cursor: 'pointer' } as ViewStyle)
                    : null,
                ]}
              >
                <View
                  style={[
                    styles.photoThumbWrap,
                    { backgroundColor: colors.surfaceMuted },
                  ]}
                >
                  {photo.imageUrl ? (
                    <Image
                      source={{ uri: photo.imageUrl }}
                      resizeMode="cover"
                      style={styles.photoThumb}
                    />
                  ) : (
                    <View style={styles.photoFallback}>
                      <DesignIcon
                        name="image"
                        size={24}
                        color={colors.inkMuted}
                      />
                    </View>
                  )}
                  <View style={styles.datePill}>
                    <Text style={styles.datePillText} numberOfLines={1}>
                      {photo.sessionStartsAt
                        ? `${dateLabel(photo.sessionStartsAt)} · ${clockLabel(photo.sessionStartsAt)}`
                        : dateLabel(photo.createdAt)}
                    </Text>
                  </View>
                </View>

                <View style={styles.photoMeta}>
                  <Text
                    numberOfLines={1}
                    style={[
                      uiTextStyles.bodySmall,
                      { color: colors.ink, fontWeight: '700' },
                    ]}
                  >
                    {photo.taskTitle || 'Sesi belajar'}
                  </Text>
                  <Text
                    numberOfLines={2}
                    style={[
                      uiTextStyles.bodySmall,
                      {
                        color: photo.caption
                          ? colors.inkSecondary
                          : colors.inkMuted,
                        fontSize: 11,
                        marginTop: 2,
                      },
                    ]}
                  >
                    {photo.caption || 'Tanpa catatan'}
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
        )}
      </PageContent>

      {/* Lightbox Modal */}
      <PhotoLightboxModal
        photo={selectedPhoto}
        onClose={() => setSelectedPhoto(null)}
        onSaveCaption={handleSaveCaption}
        onDelete={handleDelete}
        onOpenSession={
          selectedPhoto && !selectedPhoto.sessionId.startsWith('cal-')
            ? (sessionId) => router.push(`/session/${sessionId}`)
            : undefined
        }
      />

      {/* Quick Upload Modal from Gallery */}
      <Modal
        visible={uploadModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!uploading) setUploadModalOpen(false);
        }}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={[uiTextStyles.titleMedium, { color: colors.ink }]}>
                Tambah dokumentasi jadwal
              </Text>
              <Pressable
                onPress={() => !uploading && setUploadModalOpen(false)}
                accessibilityRole="button"
                accessibilityLabel="Tutup"
              >
                <DesignIcon name="x" size={20} color={colors.inkSecondary} />
              </Pressable>
            </View>

            <Text
              style={[
                uiTextStyles.bodySmall,
                { color: colors.inkSecondary, marginBottom: 8 },
              ]}
            >
              Pilih sesi jadwal yang ingin didokumentasikan:
            </Text>

            <ScrollView
              style={styles.sessionPickerList}
              contentContainerStyle={{ gap: 6 }}
            >
              {sortedSessions.length === 0 ? (
                <View
                  style={[
                    styles.sessionOption,
                    {
                      backgroundColor: colors.primarySoft,
                      borderColor: colors.primary,
                    },
                  ]}
                >
                  <Text
                    style={[
                      uiTextStyles.bodySmall,
                      { color: colors.primary, fontWeight: '700' },
                    ]}
                  >
                    Dokumentasi {dateLabel(planner.now)}
                  </Text>
                  <Text
                    style={[
                      uiTextStyles.bodySmall,
                      { color: colors.inkSecondary, fontSize: 11 },
                    ]}
                  >
                    Foto akan langsung tertempel di kalender hari ini
                  </Text>
                </View>
              ) : null}
              {sortedSessions.slice(0, 20).map((s) => {
                const t = planner.taskById(s.taskId);
                const selected = s.id === chosenSessionId;
                return (
                  <Pressable
                    key={s.id}
                    onPress={() => setChosenSessionId(s.id)}
                    style={[
                      styles.sessionOption,
                      {
                        backgroundColor: selected
                          ? colors.primarySoft
                          : colors.canvas,
                        borderColor: selected ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text
                      numberOfLines={1}
                      style={[
                        uiTextStyles.bodySmall,
                        {
                          color: selected ? colors.primary : colors.ink,
                          fontWeight: '700',
                        },
                      ]}
                    >
                      {t?.title ?? s.taskId}
                    </Text>
                    <Text
                      style={[
                        uiTextStyles.bodySmall,
                        { color: colors.inkSecondary, fontSize: 11 },
                      ]}
                    >
                      {dateLabel(s.startsAt)} · {clockLabel(s.startsAt)}–
                      {clockLabel(s.endsAt)} WIB
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <TextInput
              value={captionDraft}
              onChangeText={setCaptionDraft}
              maxLength={MAX_CAPTION_LENGTH}
              editable={!uploading}
              placeholder="Catatan foto (opsional, mis. hasil latihan bab 2)"
              placeholderTextColor={colors.inkMuted}
              style={[
                styles.modalInput,
                {
                  backgroundColor: colors.canvas,
                  color: colors.ink,
                  borderColor: colors.border,
                },
              ]}
            />

            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <AppButton
                  label="Batal"
                  secondary
                  compact
                  disabled={uploading}
                  onPress={() => setUploadModalOpen(false)}
                />
              </View>
              <View style={{ flex: 1 }}>
                <AppButton
                  label={uploading ? 'Mengunggah…' : 'Pilih & Unggah'}
                  icon="camera"
                  compact
                  loading={uploading}
                  disabled={uploading || !chosenSessionId}
                  onPress={() => void handleUploadFromGallery()}
                />
              </View>
            </View>
          </View>
        </View>
      </Modal>
      <WeeklyWrappedModal
        visible={wrappedOpen}
        onClose={() => setWrappedOpen(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  heroCard: {
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: AppLayout.space12,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  heroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(19, 18, 41, 0.28)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    marginBottom: 8,
  },
  heroBadgeText: {
    fontFamily: AppFonts.sans,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: '#FFFFFF',
  },
  heroTitle: {
    fontFamily: AppFonts.sans,
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  heroSub: {
    fontFamily: AppFonts.mono,
    fontSize: 11,
    lineHeight: 16,
    color: 'rgba(255,255,255,0.84)',
    marginTop: 2,
  },
  heroFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 10,
  },
  statPillRow: {
    flexDirection: 'row',
    gap: 8,
  },
  statPill: {
    backgroundColor: 'rgba(19, 18, 41, 0.28)',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 6,
    alignItems: 'center',
    minWidth: 58,
  },
  statPillVal: {
    fontFamily: AppFonts.mono,
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  statPillLabel: {
    fontFamily: AppFonts.sans,
    fontSize: 10,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.8)',
  },
  heroCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
  },
  heroCtaText: {
    fontFamily: AppFonts.sans,
    fontSize: 13,
    fontWeight: '800',
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 42,
  },
  searchInput: {
    flex: 1,
    fontFamily: AppFonts.sans,
    fontSize: 13,
  },
  filterChipsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
    paddingRight: 8,
  },
  centerBox: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  galleryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  photoCard: {
    borderRadius: 18,
    overflow: 'hidden',
  },
  photoCardShadow: {
    shadowColor: '#131229',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 14,
    elevation: 4,
  },
  photoThumbWrap: {
    width: '100%',
    aspectRatio: 1,
    overflow: 'hidden',
  },
  photoThumb: {
    width: '100%',
    height: '100%',
  },
  photoFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  datePill: {
    position: 'absolute',
    left: 8,
    bottom: 8,
    maxWidth: '88%',
    backgroundColor: 'rgba(19, 18, 41, 0.82)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  datePillText: {
    fontFamily: AppFonts.mono,
    fontSize: 10,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  photoMeta: {
    padding: 10,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(13, 12, 32, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalCard: {
    width: '100%',
    maxWidth: 440,
    borderRadius: 22,
    borderWidth: 1,
    padding: 18,
    gap: 10,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sessionPickerList: {
    maxHeight: 200,
  },
  sessionOption: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  modalInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 42,
    fontFamily: AppFonts.sans,
    fontSize: 13,
  },
});
