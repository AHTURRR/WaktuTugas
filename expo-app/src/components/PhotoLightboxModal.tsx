import React, { useEffect, useState } from 'react';
import {
  Image,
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
import { DesignIcon } from './DesignIcon';
import { AppButton, uiTextStyles } from './ui';
import {
  MAX_CAPTION_LENGTH,
  SessionPhoto,
} from '../data/sessionDocumentationApi';
import { dateTimeLabel } from '../planner/time';
import { useAppTheme } from '../theme/ThemeContext';
import { AppFonts, AppLayout } from '../theme/tokens';

interface PhotoLightboxModalProps {
  photo: SessionPhoto | null;
  onClose: () => void;
  onSaveCaption: (photo: SessionPhoto, nextCaption: string) => Promise<void>;
  onDelete: (photo: SessionPhoto) => Promise<void>;
  onOpenSession?: (sessionId: string) => void;
}

export function PhotoLightboxModal({
  photo,
  onClose,
  onSaveCaption,
  onDelete,
  onOpenSession,
}: PhotoLightboxModalProps) {
  const { colors } = useAppTheme();
  const [editing, setEditing] = useState(false);
  const [captionDraft, setCaptionDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    setEditing(false);
    setConfirmDelete(false);
    setBusy(false);
    setCaptionDraft(photo?.caption ?? '');
  }, [photo?.id, photo?.caption]);

  useEffect(() => {
    if (!photo || Platform.OS !== 'web' || typeof window === 'undefined') {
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
  }, [photo, onClose]);

  if (!photo) return null;

  const handleSave = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await onSaveCaption(photo, captionDraft);
      setEditing(false);
    } catch {
      // Caller handles user-facing error toast
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await onDelete(photo);
      setConfirmDelete(false);
      onClose();
    } catch {
      // Caller handles user-facing error toast
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      visible={Boolean(photo)}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}
        >
          {/* Header */}
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text
                numberOfLines={1}
                style={[uiTextStyles.titleMedium, { color: colors.ink }]}
              >
                {photo.taskTitle || 'Dokumentasi jadwal'}
              </Text>
              <Text
                numberOfLines={1}
                style={[
                  uiTextStyles.bodySmall,
                  { color: colors.inkSecondary, marginTop: 2 },
                ]}
              >
                {photo.sessionStartsAt
                  ? `Jadwal: ${dateTimeLabel(photo.sessionStartsAt)}`
                  : `Diunggah: ${dateTimeLabel(photo.createdAt)}`}
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Tutup pratinjau foto"
              style={({ pressed }) => [
                styles.closeBtn,
                {
                  backgroundColor: colors.surfaceMuted,
                  transform: [{ scale: pressed ? 0.94 : 1 }],
                },
                Platform.OS === 'web'
                  ? ({ cursor: 'pointer' } as ViewStyle)
                  : null,
              ]}
            >
              <DesignIcon name="x" size={18} color={colors.ink} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.body}
          >
            {/* Full image */}
            <View
              style={[
                styles.imageFrame,
                { backgroundColor: colors.surfaceMuted },
              ]}
            >
              {photo.imageUrl ? (
                <Image
                  source={{ uri: photo.imageUrl }}
                  resizeMode="contain"
                  style={styles.image}
                />
              ) : (
                <View style={styles.imageFallback}>
                  <DesignIcon name="image" size={32} color={colors.inkMuted} />
                  <Text
                    style={[
                      uiTextStyles.bodySmall,
                      { color: colors.inkMuted, marginTop: 6 },
                    ]}
                  >
                    Foto tidak tersedia
                  </Text>
                </View>
              )}
            </View>

            {/* Caption view / edit */}
            {editing ? (
              <View style={styles.editBlock}>
                <TextInput
                  value={captionDraft}
                  onChangeText={setCaptionDraft}
                  maxLength={MAX_CAPTION_LENGTH}
                  multiline
                  placeholder="Tulis catatan dokumentasi (misal: hasil coretan bab 3, bukti submit)..."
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
                <View style={styles.actionRow}>
                  <View style={{ flex: 1 }}>
                    <AppButton
                      label="Batal"
                      secondary
                      compact
                      disabled={busy}
                      onPress={() => {
                        setCaptionDraft(photo.caption);
                        setEditing(false);
                      }}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <AppButton
                      label={busy ? 'Menyimpan…' : 'Simpan catatan'}
                      icon="check"
                      compact
                      loading={busy}
                      disabled={busy}
                      onPress={() => void handleSave()}
                    />
                  </View>
                </View>
              </View>
            ) : (
              <View
                style={[
                  styles.captionBox,
                  { backgroundColor: colors.surfaceMuted },
                ]}
              >
                <Text
                  style={[
                    uiTextStyles.bodyMedium,
                    {
                      color: photo.caption ? colors.ink : colors.inkMuted,
                      fontStyle: photo.caption ? 'normal' : 'italic',
                    },
                  ]}
                >
                  {photo.caption || 'Belum ada catatan dokumentasi.'}
                </Text>
              </View>
            )}

            {/* Delete confirmation */}
            {confirmDelete ? (
              <View
                style={[
                  styles.confirmBox,
                  { backgroundColor: colors.dangerBg },
                ]}
              >
                <Text
                  style={[
                    uiTextStyles.bodySmall,
                    { color: colors.dangerInk, fontWeight: '700' },
                  ]}
                >
                  Hapus foto dokumentasi ini secara permanen?
                </Text>
                <View style={styles.actionRow}>
                  <View style={{ flex: 1 }}>
                    <AppButton
                      label="Batal"
                      secondary
                      compact
                      disabled={busy}
                      onPress={() => setConfirmDelete(false)}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <AppButton
                      label={busy ? 'Menghapus…' : 'Ya, hapus'}
                      icon="trash"
                      destructive
                      compact
                      loading={busy}
                      disabled={busy}
                      onPress={() => void handleDelete()}
                    />
                  </View>
                </View>
              </View>
            ) : !editing ? (
              <View style={styles.actionRow}>
                <View style={{ flex: 1 }}>
                  <AppButton
                    label="Edit catatan"
                    icon="edit"
                    secondary
                    compact
                    onPress={() => setEditing(true)}
                  />
                </View>
                {onOpenSession ? (
                  <View style={{ flex: 1 }}>
                    <AppButton
                      label="Detail sesi"
                      icon="calendar"
                      secondary
                      compact
                      onPress={() => {
                        onClose();
                        onOpenSession(photo.sessionId);
                      }}
                    />
                  </View>
                ) : null}
                <Pressable
                  onPress={() => setConfirmDelete(true)}
                  accessibilityRole="button"
                  accessibilityLabel="Hapus foto"
                  style={({ pressed }) => [
                    styles.trashBtn,
                    {
                      backgroundColor: colors.dangerBg,
                      transform: [{ scale: pressed ? 0.94 : 1 }],
                    },
                    Platform.OS === 'web'
                      ? ({ cursor: 'pointer' } as ViewStyle)
                      : null,
                  ]}
                >
                  <DesignIcon name="trash" size={18} color={colors.dangerInk} />
                </Pressable>
              </View>
            ) : null}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(13, 12, 32, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  card: {
    width: '100%',
    maxWidth: 560,
    maxHeight: '90%',
    borderRadius: 24,
    borderWidth: 1,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 12,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    paddingHorizontal: 18,
    paddingBottom: 18,
    gap: 12,
  },
  imageFrame: {
    width: '100%',
    aspectRatio: 4 / 3,
    maxHeight: 380,
    borderRadius: 18,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  imageFallback: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  captionBox: {
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  editBlock: {
    gap: 10,
  },
  captionInput: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 72,
    fontFamily: AppFonts.sans,
    fontSize: 14,
    textAlignVertical: 'top',
  },
  confirmBox: {
    borderRadius: 16,
    padding: 12,
    gap: 10,
  },
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  trashBtn: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
