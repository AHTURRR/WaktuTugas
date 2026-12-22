import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  ViewStyle,
} from 'react-native';
import { Href, useRouter } from 'expo-router';
import { DesignIcon } from './DesignIcon';
import { PhotoLightboxModal } from './PhotoLightboxModal';
import { useToast } from './ToastProvider';
import { AppButton, PaperCard, uiTextStyles } from './ui';
import { pickDocumentationPhoto } from '../data/photoPicker';
import {
  MAX_CAPTION_LENGTH,
  SessionPhoto,
  deleteSessionPhoto,
  listSessionPhotos,
  updateSessionPhotoCaption,
  uploadSessionPhoto,
} from '../data/sessionDocumentationApi';
import { useAppTheme } from '../theme/ThemeContext';
import { AppFonts, AppLayout } from '../theme/tokens';

interface SessionPhotoSectionProps {
  sessionId: string;
  taskId: string | null;
  taskTitle: string;
  sessionStartsAt: Date;
  isDemoMode: boolean;
  disabled?: boolean;
}

export function SessionPhotoSection({
  sessionId,
  taskId,
  taskTitle,
  sessionStartsAt,
  isDemoMode,
  disabled = false,
}: SessionPhotoSectionProps) {
  const { colors } = useAppTheme();
  const { showToast } = useToast();
  const router = useRouter();

  const [photos, setPhotos] = useState<SessionPhoto[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [caption, setCaption] = useState('');
  const [selectedPhoto, setSelectedPhoto] = useState<SessionPhoto | null>(null);

  const loadPhotos = useCallback(async () => {
    setLoading(true);
    try {
      const data = await listSessionPhotos({ isDemoMode, sessionId });
      setPhotos(data);
    } catch (err) {
      showToast({
        message:
          err instanceof Error
            ? err.message
            : 'Gagal memuat dokumentasi sesi.',
        tone: 'danger',
      });
    } finally {
      setLoading(false);
    }
  }, [isDemoMode, sessionId, showToast]);

  useEffect(() => {
    void loadPhotos();
  }, [loadPhotos]);

  const handleAddPhoto = async () => {
    if (uploading || disabled) return;
    setUploading(true);
    try {
      const picked = await pickDocumentationPhoto();
      if (!picked) return;
      const created = await uploadSessionPhoto({
        sessionId,
        taskId,
        taskTitle,
        sessionStartsAt,
        caption,
        photo: picked,
        isDemoMode,
      });
      setPhotos((prev) => [created, ...prev]);
      setCaption('');
      showToast({
        message: 'Foto dokumentasi berhasil disimpan!',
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
    const clean = await updateSessionPhotoCaption({
      id: photo.id,
      caption: nextCaption,
      isDemoMode,
    });
    setPhotos((prev) =>
      prev.map((p) => (p.id === photo.id ? { ...p, caption: clean } : p)),
    );
    setSelectedPhoto((prev) =>
      prev && prev.id === photo.id ? { ...prev, caption: clean } : prev,
    );
    showToast({ message: 'Catatan foto diperbarui.', tone: 'success' });
  };

  const handleDelete = async (photo: SessionPhoto) => {
    await deleteSessionPhoto({ photo, isDemoMode });
    setPhotos((prev) => prev.filter((p) => p.id !== photo.id));
    showToast({ message: 'Foto dokumentasi dihapus.', tone: 'info' });
  };

  return (
    <>
      <PaperCard>
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={[uiTextStyles.titleMedium, { color: colors.ink }]}>
              Dokumentasi sesi
            </Text>
            <Text
              style={[
                uiTextStyles.bodySmall,
                { color: colors.inkSecondary, marginTop: 2 },
              ]}
            >
              {photos.length > 0
                ? `${photos.length} foto tersimpan untuk jadwal ini`
                : 'Simpan foto catatan, hasil kerja, atau bukti belajar.'}
            </Text>
          </View>
          <Pressable
            onPress={() => router.push('/gallery' as Href)}
            accessibilityRole="button"
            accessibilityLabel="Buka galeri dokumentasi"
            style={({ pressed }) => [
              styles.galleryPill,
              {
                backgroundColor: colors.primarySoft,
                transform: [{ scale: pressed ? 0.95 : 1 }],
              },
              Platform.OS === 'web'
                ? ({ cursor: 'pointer' } as ViewStyle)
                : null,
            ]}
          >
            <DesignIcon name="image" size={14} color={colors.primary} />
            <Text style={[styles.galleryPillText, { color: colors.primary }]}>
              Galeri
            </Text>
          </Pressable>
        </View>

        {/* Caption + Upload button */}
        <View style={styles.uploadRow}>
          <TextInput
            value={caption}
            onChangeText={setCaption}
            maxLength={MAX_CAPTION_LENGTH}
            editable={!uploading && !disabled}
            placeholder="Catatan foto (opsional, mis. catatan papan tulis)"
            placeholderTextColor={colors.inkMuted}
            style={[
              styles.captionInput,
              {
                backgroundColor: colors.canvas,
                color: colors.ink,
                borderColor: colors.border,
              },
            ]}
          />
          <View style={{ minWidth: 126 }}>
            <AppButton
              label={uploading ? 'Mengunggah…' : 'Tambah foto'}
              icon="camera"
              compact
              loading={uploading}
              disabled={uploading || disabled}
              onPress={() => void handleAddPhoto()}
            />
          </View>
        </View>

        {loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="small" color={colors.primary} />
          </View>
        ) : photos.length === 0 ? (
          <View
            style={[
              styles.emptyBox,
              { backgroundColor: colors.surfaceMuted },
            ]}
          >
            <DesignIcon name="camera" size={22} color={colors.inkMuted} />
            <Text
              style={[
                uiTextStyles.bodySmall,
                { color: colors.inkSecondary, textAlign: 'center' },
              ]}
            >
              Belum ada foto dokumentasi di sesi ini. Semua foto yang diunggah
              otomatis masuk ke Galeri Dokumentasi.
            </Text>
          </View>
        ) : (
          <View style={styles.thumbGrid}>
            {photos.map((photo) => (
              <Pressable
                key={photo.id}
                onPress={() => setSelectedPhoto(photo)}
                accessibilityRole="button"
                accessibilityLabel={
                  photo.caption || 'Lihat foto dokumentasi sesi'
                }
                style={({ pressed }) => [
                  styles.thumbCard,
                  {
                    backgroundColor: colors.surfaceMuted,
                    transform: [{ scale: pressed ? 0.96 : 1 }],
                  },
                  Platform.OS === 'web'
                    ? ({ cursor: 'pointer' } as ViewStyle)
                    : null,
                ]}
              >
                {photo.imageUrl ? (
                  <Image
                    source={{ uri: photo.imageUrl }}
                    resizeMode="cover"
                    style={styles.thumbImage}
                  />
                ) : (
                  <View style={styles.thumbFallback}>
                    <DesignIcon name="image" size={20} color={colors.inkMuted} />
                  </View>
                )}
                {photo.caption ? (
                  <View style={styles.thumbCaptionBar}>
                    <Text
                      numberOfLines={1}
                      style={styles.thumbCaptionText}
                    >
                      {photo.caption}
                    </Text>
                  </View>
                ) : null}
              </Pressable>
            ))}
          </View>
        )}
      </PaperCard>

      <PhotoLightboxModal
        photo={selectedPhoto}
        onClose={() => setSelectedPhoto(null)}
        onSaveCaption={handleSaveCaption}
        onDelete={handleDelete}
      />
    </>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: AppLayout.space12,
  },
  galleryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  galleryPillText: {
    fontFamily: AppFonts.sans,
    fontSize: 12,
    fontWeight: '700',
  },
  uploadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: AppLayout.space12,
  },
  captionInput: {
    flex: 1,
    minWidth: 180,
    height: 42,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    fontFamily: AppFonts.sans,
    fontSize: 13,
  },
  loadingWrap: {
    paddingVertical: 18,
    alignItems: 'center',
  },
  emptyBox: {
    borderRadius: 14,
    paddingVertical: 16,
    paddingHorizontal: 14,
    alignItems: 'center',
    gap: 6,
  },
  thumbGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  thumbCard: {
    width: '31%',
    minWidth: 96,
    aspectRatio: 1,
    borderRadius: 14,
    overflow: 'hidden',
  },
  thumbImage: {
    width: '100%',
    height: '100%',
  },
  thumbFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbCaptionBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(19, 18, 41, 0.78)',
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  thumbCaptionText: {
    fontFamily: AppFonts.sans,
    fontSize: 10,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});
