import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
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
import * as Clipboard from 'expo-clipboard';
import { DesignIcon } from './DesignIcon';
import { useToast } from './ToastProvider';
import { AppButton, StatusBadge } from './ui';
import { extractTextFromAnnouncementPhoto } from '../data/announcementOcr';
import { PickedPhoto, pickDocumentationPhoto } from '../data/photoPicker';
import {
  ParsedAnnouncementTask,
  SAMPLE_WA_ANNOUNCEMENT,
  parseAnnouncementTasks,
} from '../planner/announcementParser';
import { FocusMode } from '../planner/models';
import { dateTimeLabel } from '../planner/time';
import { useAppTheme } from '../theme/ThemeContext';
import { AppFonts } from '../theme/tokens';

export interface SmartImportTaskPayload {
  title: string;
  course: string | null;
  deadline: Date;
  remaining: number;
  focusMode: FocusMode;
  notes: string | null;
  referenceUrl: string | null;
}

interface SmartImportModalProps {
  visible: boolean;
  now: Date;
  onClose: () => void;
  onImport: (items: SmartImportTaskPayload[]) => Promise<number>;
}

export function SmartImportModal({
  visible,
  now,
  onClose,
  onImport,
}: SmartImportModalProps) {
  const { colors } = useAppTheme();
  const { showToast } = useToast();

  const [mode, setMode] = useState<'chat' | 'photo'>('chat');
  const [rawText, setRawText] = useState('');
  const [photo, setPhoto] = useState<PickedPhoto | null>(null);
  const [ocrBusy, setOcrBusy] = useState(false);
  const [ocrNote, setOcrNote] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [titleOverrides, setTitleOverrides] = useState<Record<string, string>>(
    {},
  );
  const [saving, setSaving] = useState(false);
  const [anchoredNow, setAnchoredNow] = useState<Date>(() => now);

  useEffect(() => {
    if (visible) {
      setAnchoredNow(now);
    }
    // Anchor clock once per modal open so parent ticks do not reset selections
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  useEffect(() => {
    if (!visible || Platform.OS !== 'web' || typeof window === 'undefined') {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible, saving, onClose]);

  const parsedTasks = useMemo<ParsedAnnouncementTask[]>(
    () => parseAnnouncementTasks(rawText, anchoredNow),
    [rawText, anchoredNow],
  );

  // Auto-select all parsed tasks whenever text changes
  useEffect(() => {
    setSelectedIds(new Set(parsedTasks.map((t) => t.id)));
  }, [parsedTasks]);

  useEffect(() => {
    if (!visible) {
      setOcrBusy(false);
      setSaving(false);
    }
  }, [visible]);

  const handlePasteClipboard = async () => {
    try {
      const clip = await Clipboard.getStringAsync();
      if (clip && clip.trim().length > 0) {
        setRawText(clip.trim());
        showToast({ message: 'Teks dari clipboard ditempel.', tone: 'success' });
      } else {
        showToast({ message: 'Clipboard masih kosong.', tone: 'info' });
      }
    } catch {
      showToast({
        message: 'Tidak dapat membaca clipboard. Tempel manual di kotak teks.',
        tone: 'warning',
      });
    }
  };

  const handlePickPhoto = async () => {
    if (ocrBusy) return;
    setOcrNote(null);
    try {
      const picked = await pickDocumentationPhoto();
      if (!picked) return;
      setPhoto(picked);
      setOcrBusy(true);
      const res = await extractTextFromAnnouncementPhoto(picked);
      if (res.text) {
        setRawText(res.text);
        showToast({
          message: 'Teks pengumuman berhasil dibaca dari foto!',
          tone: 'success',
        });
      } else if (res.error) {
        setOcrNote(res.error);
      }
    } catch (err) {
      setOcrNote(
        err instanceof Error ? err.message : 'Gagal memilih foto pengumuman.',
      );
    } finally {
      setOcrBusy(false);
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectedTasks = parsedTasks.filter((t) => selectedIds.has(t.id));

  const handleConfirmImport = async () => {
    if (saving || selectedTasks.length === 0) return;
    setSaving(true);
    try {
      const payloads: SmartImportTaskPayload[] = selectedTasks.map((t) => ({
        title: (titleOverrides[t.id] ?? t.title).trim() || t.title,
        course: t.course,
        deadline: t.deadlineAt,
        remaining: t.estimatedMinutes,
        focusMode: t.focusMode,
        notes: t.notes,
        referenceUrl: t.referenceUrl,
      }));
      const count = await onImport(payloads);
      if (count > 0) {
        setRawText('');
        setPhoto(null);
        setTitleOverrides({});
        setOcrNote(null);
        onClose();
      } else {
        showToast({
          message: 'Tidak ada tugas yang tersimpan. Periksa koneksi lalu coba lagi.',
          tone: 'danger',
        });
      }
    } catch (err) {
      showToast({
        message:
          err instanceof Error
            ? err.message
            : 'Gagal menyimpan tugas hasil impor.',
        tone: 'danger',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!saving) onClose();
      }}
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
              <Text style={[styles.title, { color: colors.ink }]}>
                Auto-Input Tugas
              </Text>
              <Text style={[styles.sub, { color: colors.inkSecondary }]}>
                Tempel chat WA atau foto pengumuman dosen.
              </Text>
            </View>
            <Pressable
              onPress={() => {
                if (!saving) onClose();
              }}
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

          {/* Compact Mode Switcher */}
          <View
            style={[
              styles.modeTabs,
              { backgroundColor: colors.panel },
            ]}
          >
            {(
              [
                { id: 'chat', label: 'Tempel Chat WA' },
                { id: 'photo', label: 'Foto Pengumuman' },
              ] as const
            ).map((tab) => {
              const active = mode === tab.id;
              return (
                <Pressable
                  key={tab.id}
                  onPress={() => setMode(tab.id)}
                  style={[
                    styles.modeTabBtn,
                    active && { backgroundColor: colors.accent },
                    Platform.OS === 'web'
                      ? ({ cursor: 'pointer' } as ViewStyle)
                      : null,
                  ]}
                >
                  <Text
                    style={[
                      styles.modeTabText,
                      {
                        color: active
                          ? colors.onAccent
                          : 'rgba(255,255,255,0.78)',
                      },
                    ]}
                  >
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.body}
          >
            {/* Photo OCR Zone */}
            {mode === 'photo' ? (
              <View style={styles.photoZone}>
                {photo ? (
                  <View
                    style={[
                      styles.photoPreviewWrap,
                      { backgroundColor: colors.surfaceMuted },
                    ]}
                  >
                    <Image
                      source={{ uri: photo.previewDataUrl }}
                      resizeMode="contain"
                      style={styles.photoPreview}
                    />
                  </View>
                ) : null}
                <AppButton
                  label={
                    ocrBusy
                      ? 'Membaca teks dari foto…'
                      : photo
                        ? 'Ganti foto pengumuman'
                        : 'Pilih foto / screenshot'
                  }
                  icon="camera"
                  compact
                  loading={ocrBusy}
                  disabled={ocrBusy || saving}
                  onPress={() => void handlePickPhoto()}
                />
                {ocrBusy ? (
                  <View style={styles.ocrRow}>
                    <ActivityIndicator size="small" color={colors.primary} />
                    <Text
                      style={[styles.ocrText, { color: colors.inkSecondary }]}
                    >
                      Mengekstrak teks pengumuman…
                    </Text>
                  </View>
                ) : null}
                {ocrNote ? (
                  <Text style={[styles.ocrWarn, { color: colors.warningInk }]}>
                    {ocrNote}
                  </Text>
                ) : null}
              </View>
            ) : (
              <View style={styles.quickActionRow}>
                <Pressable
                  onPress={() => void handlePasteClipboard()}
                  style={({ pressed }) => [
                    styles.tinyChip,
                    {
                      backgroundColor: colors.primarySoft,
                      transform: [{ scale: pressed ? 0.94 : 1 }],
                    },
                    Platform.OS === 'web'
                      ? ({ cursor: 'pointer' } as ViewStyle)
                      : null,
                  ]}
                >
                  <DesignIcon name="copy" size={13} color={colors.primary} />
                  <Text
                    style={[styles.tinyChipText, { color: colors.primary }]}
                  >
                    Tempel clipboard
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setRawText(SAMPLE_WA_ANNOUNCEMENT)}
                  style={({ pressed }) => [
                    styles.tinyChip,
                    {
                      backgroundColor: colors.surfaceMuted,
                      transform: [{ scale: pressed ? 0.94 : 1 }],
                    },
                    Platform.OS === 'web'
                      ? ({ cursor: 'pointer' } as ViewStyle)
                      : null,
                  ]}
                >
                  <Text
                    style={[
                      styles.tinyChipText,
                      { color: colors.inkSecondary },
                    ]}
                  >
                    Isi contoh
                  </Text>
                </Pressable>
                {rawText.length > 0 ? (
                  <Pressable
                    onPress={() => setRawText('')}
                    style={styles.tinyChip}
                  >
                    <Text
                      style={[styles.tinyChipText, { color: colors.inkMuted }]}
                    >
                      Bersihkan
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            )}

            {/* Text Input */}
            <TextInput
              value={rawText}
              onChangeText={setRawText}
              multiline
              editable={!saving}
              placeholder="Tempel chat pengumuman tugas dari dosen di sini… (mendukung daftar bernomor 1. 2. 3.)"
              placeholderTextColor={colors.inkMuted}
              style={[
                styles.textArea,
                {
                  backgroundColor: colors.canvas,
                  color: colors.ink,
                  borderColor: colors.border,
                },
              ]}
            />

            {/* Live Detected Tasks */}
            {parsedTasks.length > 0 ? (
              <View style={styles.resultsSection}>
                <View style={styles.resultsHeader}>
                  <Text style={[styles.resultsTitle, { color: colors.ink }]}>
                    Terdeteksi ({parsedTasks.length} tugas)
                  </Text>
                  <StatusBadge
                    label={`${selectedTasks.length} dipilih`}
                    tone="success"
                  />
                </View>

                {parsedTasks.map((item) => {
                  const checked = selectedIds.has(item.id);
                  const displayTitle = titleOverrides[item.id] ?? item.title;
                  return (
                    <View
                      key={item.id}
                      style={[
                        styles.resultCard,
                        {
                          backgroundColor: colors.canvas,
                          borderColor: checked
                            ? colors.primary
                            : colors.border,
                        },
                      ]}
                    >
                      <View style={styles.resultTop}>
                        <Pressable
                          onPress={() => toggleSelect(item.id)}
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked }}
                          style={[
                            styles.checkbox,
                            {
                              backgroundColor: checked
                                ? colors.primary
                                : colors.surface,
                              borderColor: checked
                                ? colors.primary
                                : colors.outline,
                            },
                          ]}
                        >
                          {checked ? (
                            <DesignIcon
                              name="check"
                              size={11}
                              color={colors.onPrimary}
                            />
                          ) : null}
                        </Pressable>
                        <TextInput
                          value={displayTitle}
                          onChangeText={(txt) =>
                            setTitleOverrides((prev) => ({
                              ...prev,
                              [item.id]: txt,
                            }))
                          }
                          style={[styles.resultTitleInput, { color: colors.ink }]}
                        />
                      </View>
                      <View style={styles.resultMeta}>
                        {item.course ? (
                          <View
                            style={[
                              styles.metaPill,
                              { backgroundColor: colors.primarySoft },
                            ]}
                          >
                            <Text
                              style={[
                                styles.metaPillText,
                                { color: colors.onPrimarySoft },
                              ]}
                            >
                              {item.course}
                            </Text>
                          </View>
                        ) : null}
                        <Text
                          style={[
                            styles.metaMono,
                            { color: colors.inkSecondary },
                          ]}
                        >
                          DL: {dateTimeLabel(item.deadlineAt)}
                        </Text>
                        <Text
                          style={[styles.metaMono, { color: colors.primary }]}
                        >
                          ~{item.estimatedMinutes}m
                        </Text>
                        {item.referenceUrl ? (
                          <Text
                            style={[
                              styles.metaMono,
                              { color: colors.successInk },
                            ]}
                          >
                            + Link
                          </Text>
                        ) : null}
                      </View>
                    </View>
                  );
                })}
              </View>
            ) : rawText.trim().length > 0 ? (
              <View
                style={{
                  padding: 12,
                  borderRadius: 12,
                  backgroundColor: colors.surfaceMuted,
                }}
              >
                <Text
                  style={{
                    fontFamily: AppFonts.sans,
                    fontSize: 12,
                    color: colors.inkSecondary,
                  }}
                >
                  Belum ada tugas yang terdeteksi dari teks ini. Tambahkan judul
                  tugas atau tanggal tenggat (mis. "Tugas Basis Data deadline
                  besok 23:59").
                </Text>
              </View>
            ) : null}
          </ScrollView>

          {/* Footer CTA */}
          <View
            style={[styles.footer, { borderTopColor: colors.border }]}
          >
            <View style={{ flex: 1 }}>
              <AppButton
                label="Batal"
                secondary
                compact
                disabled={saving}
                onPress={onClose}
              />
            </View>
            <View style={{ flex: 2 }}>
              <AppButton
                label={
                  saving
                    ? 'Menyimpan…'
                    : selectedTasks.length > 0
                      ? `Simpan ${selectedTasks.length} tugas`
                      : 'Simpan tugas'
                }
                icon="check"
                highlighted
                compact
                loading={saving}
                disabled={saving || selectedTasks.length === 0}
                onPress={() => void handleConfirmImport()}
              />
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(13, 12, 32, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 14,
  },
  card: {
    width: '100%',
    maxWidth: 520,
    maxHeight: '88%',
    borderRadius: 22,
    borderWidth: 1,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 10,
  },
  title: {
    fontFamily: AppFonts.sans,
    fontSize: 16,
    fontWeight: '800',
  },
  sub: {
    fontFamily: AppFonts.sans,
    fontSize: 11.5,
    marginTop: 1,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeTabs: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginBottom: 10,
    borderRadius: 999,
    padding: 3,
    gap: 3,
  },
  modeTabBtn: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: 999,
    alignItems: 'center',
  },
  modeTabText: {
    fontFamily: AppFonts.sans,
    fontSize: 11.5,
    fontWeight: '800',
  },
  body: {
    paddingHorizontal: 16,
    paddingBottom: 14,
    gap: 10,
  },
  photoZone: {
    gap: 8,
  },
  photoPreviewWrap: {
    width: '100%',
    height: 140,
    borderRadius: 12,
    overflow: 'hidden',
  },
  photoPreview: {
    width: '100%',
    height: '100%',
  },
  ocrRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  ocrText: {
    fontFamily: AppFonts.sans,
    fontSize: 11.5,
  },
  ocrWarn: {
    fontFamily: AppFonts.sans,
    fontSize: 11,
  },
  quickActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  tinyChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  tinyChipText: {
    fontFamily: AppFonts.sans,
    fontSize: 11.5,
    fontWeight: '700',
  },
  textArea: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 84,
    maxHeight: 150,
    fontFamily: AppFonts.sans,
    fontSize: 13,
    textAlignVertical: 'top',
  },
  resultsSection: {
    gap: 8,
  },
  resultsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  resultsTitle: {
    fontFamily: AppFonts.sans,
    fontSize: 12.5,
    fontWeight: '800',
  },
  resultCard: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    gap: 6,
  },
  resultTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultTitleInput: {
    flex: 1,
    fontFamily: AppFonts.sans,
    fontSize: 13,
    fontWeight: '700',
    paddingVertical: 2,
  },
  resultMeta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    paddingLeft: 26,
  },
  metaPill: {
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  metaPillText: {
    fontFamily: AppFonts.sans,
    fontSize: 10,
    fontWeight: '700',
  },
  metaMono: {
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
