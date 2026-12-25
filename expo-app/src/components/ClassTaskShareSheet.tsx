import React, { useEffect, useMemo, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  Share,
  Text,
  View,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Href, useRouter } from 'expo-router';
import {
  LiveClassBoard,
  buildLiveClassUrl,
  extractLiveClassCode,
  fetchMyLiveClassBoards,
  formatLiveClassWaMessage,
  publishLiveClassBoard,
} from '../data/classBoardApi';
import {
  DEFAULT_CLASS_SHARE_BASE_URL,
  MAX_SHARED_CLASS_TASKS,
  buildClassShareUrl,
  buildClassTaskPack,
  decodeClassTaskInput,
  findDuplicateTaskIndices,
  formatClassShareMessage,
} from '../planner/classTaskShare';
import { FocusMode, Task } from '../planner/models';
import { dateTimeLabel } from '../planner/time';
import { useAuth } from '../state/AuthContext';
import { usePlanner } from '../state/PlannerContext';
import { useAppTheme } from '../theme/ThemeContext';
import { AppLayout } from '../theme/tokens';
import { BottomSheet } from './BottomSheet';
import { DesignIcon } from './DesignIcon';
import { useToast } from './ToastProvider';
import {
  AppButton,
  AppTextButton,
  AppTextField,
  ErrorNotice,
  SelectChip,
  StatusBadge,
  uiTextStyles,
} from './ui';

export type ClassShareSheetMode = 'import' | 'share';

interface ClassTaskShareSheetProps {
  visible: boolean;
  initialMode: ClassShareSheetMode;
  initialImportCode?: string | null;
  tasks: readonly Task[];
  locked: boolean;
  onClose: () => void;
  onImportTasks: (
    items: ReadonlyArray<{
      title: string;
      course: string | null;
      deadline: Date;
      remaining: number;
      focusMode: FocusMode;
      notes: string | null;
    }>,
  ) => Promise<number>;
}

async function copyText(text: string): Promise<boolean> {
  try {
    await Clipboard.setStringAsync(text);
    return true;
  } catch {
    if (
      Platform.OS === 'web' &&
      typeof navigator !== 'undefined' &&
      navigator.clipboard?.writeText
    ) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }
}

function resolveShareBaseUrl(): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.origin) {
    const origin = window.location.origin;
    if (origin.startsWith('http://') || origin.startsWith('https://')) {
      return origin;
    }
  }
  return DEFAULT_CLASS_SHARE_BASE_URL;
}

export function ClassTaskShareSheet({
  visible,
  initialMode,
  initialImportCode,
  tasks,
  locked,
  onClose,
  onImportTasks,
}: ClassTaskShareSheetProps) {
  const { colors } = useAppTheme();
  const { showToast } = useToast();
  const auth = useAuth();
  const planner = usePlanner();
  const router = useRouter();

  const [mode, setMode] = useState<ClassShareSheetMode>(initialMode);
  const [className, setClassName] = useState('');
  const [selectedShareIds, setSelectedShareIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [rawImportInput, setRawImportInput] = useState('');
  const [selectedImportIndices, setSelectedImportIndices] = useState<Set<number>>(
    () => new Set(),
  );
  const [importing, setImporting] = useState(false);
  const [activeLiveBoard, setActiveLiveBoard] = useState<LiveClassBoard | null>(
    null,
  );
  const [publishingLive, setPublishingLive] = useState(false);

  const detectedLiveCode = useMemo(
    () => extractLiveClassCode(rawImportInput),
    [rawImportInput],
  );

  useEffect(() => {
    if (!visible) return;
    let active = true;
    void fetchMyLiveClassBoards({ isDemoMode: planner.isDemoMode })
      .then((boards) => {
        if (!active) return;
        if (boards.length > 0) {
          setActiveLiveBoard(boards[0]);
          setClassName((prev) => prev || boards[0].className);
        } else {
          setActiveLiveBoard(null);
        }
      })
      .catch(() => {
        // Ignore transient class board fetch errors
      });
    return () => {
      active = false;
    };
  }, [visible, planner.isDemoMode]);

  const handlePublishLiveBoard = async () => {
    if (publishingLive || selectedShareTasks.length === 0) return;
    setPublishingLive(true);
    try {
      const published = await publishLiveClassBoard({
        existingCode: activeLiveBoard?.code ?? null,
        className: className.trim() || 'Kelas Kuliah',
        ownerName: auth.userName ?? null,
        tasks: selectedShareTasks,
        isDemoMode: planner.isDemoMode,
      });
      setActiveLiveBoard(published);
      const url = buildLiveClassUrl(published.code, resolveShareBaseUrl());
      await copyText(formatLiveClassWaMessage(published, url));
      showToast({
        message: activeLiveBoard
          ? `Link Live ${published.code} diperbarui & pesan WA disalin!`
          : `Link Live ${published.code} dibuat & pesan WA disalin!`,
        tone: 'success',
      });
    } catch (err) {
      showToast({
        message:
          err instanceof Error
            ? err.message
            : 'Gagal menerbitkan link live kelas.',
        tone: 'danger',
      });
    } finally {
      setPublishingLive(false);
    }
  };

  const shareableTasks = useMemo(
    () =>
      tasks
        .filter((t) => t.remainingMinutes > 0)
        .slice(0, MAX_SHARED_CLASS_TASKS),
    [tasks],
  );

  useEffect(() => {
    if (!visible) return;
    setMode(initialMode);
    setSelectedShareIds(new Set(shareableTasks.map((t) => t.id)));
    if (initialImportCode && initialImportCode.trim().length > 0) {
      setRawImportInput(initialImportCode.trim());
    }
  }, [visible, initialMode, initialImportCode, shareableTasks]);

  const decodedResult = useMemo(() => {
    if (!rawImportInput.trim() || detectedLiveCode) return null;
    return decodeClassTaskInput(rawImportInput);
  }, [rawImportInput, detectedLiveCode]);

  const duplicateIndices = useMemo(() => {
    if (!decodedResult || !decodedResult.ok) return new Set<number>();
    return findDuplicateTaskIndices(decodedResult.pack.tasks, tasks);
  }, [decodedResult, tasks]);

  useEffect(() => {
    if (!decodedResult || !decodedResult.ok) {
      setSelectedImportIndices(new Set());
      return;
    }
    const next = new Set<number>();
    decodedResult.pack.tasks.forEach((_, idx) => {
      if (!duplicateIndices.has(idx)) {
        next.add(idx);
      }
    });
    setSelectedImportIndices(next);
  }, [decodedResult, duplicateIndices]);

  const selectedShareTasks = useMemo(
    () => shareableTasks.filter((t) => selectedShareIds.has(t.id)),
    [shareableTasks, selectedShareIds],
  );

  const sharePack = useMemo(
    () =>
      selectedShareTasks.length > 0
        ? buildClassTaskPack(selectedShareTasks, className)
        : null,
    [selectedShareTasks, className],
  );

  const toggleShareId = (id: string) => {
    setSelectedShareIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleImportIdx = (idx: number) => {
    setSelectedImportIndices((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const handleCopyMessage = async () => {
    if (!sharePack) return;
    const message = formatClassShareMessage(sharePack, resolveShareBaseUrl());
    const copied = await copyText(message);
    showToast({
      message: copied
        ? 'Pesan tugas kelas disalin — siap tempel ke grup WA!'
        : 'Gagal menyalin ke clipboard.',
      tone: copied ? 'success' : 'warning',
    });
  };

  const handleCopyLinkOnly = async () => {
    if (!sharePack) return;
    const url = buildClassShareUrl(sharePack, resolveShareBaseUrl());
    const copied = await copyText(url);
    showToast({
      message: copied
        ? 'Link impor 1-klik disalin!'
        : 'Gagal menyalin link.',
      tone: copied ? 'success' : 'warning',
    });
  };

  const handleNativeShare = async () => {
    if (!sharePack) return;
    const message = formatClassShareMessage(sharePack, resolveShareBaseUrl());
    if (Platform.OS === 'web') {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        try {
          await navigator.share({
            title: sharePack.className
              ? `Tugas Kelas ${sharePack.className}`
              : 'Daftar Tugas Kelas',
            text: message,
          });
          return;
        } catch {
          // User cancelled or web share unavailable -> fall back to clipboard
        }
      }
      await handleCopyMessage();
      return;
    }
    try {
      await Share.share({ message });
    } catch {
      await handleCopyMessage();
    }
  };

  const handlePasteFromClipboard = async () => {
    try {
      const text = await Clipboard.getStringAsync();
      if (text && text.trim().length > 0) {
        setRawImportInput(text.trim());
        showToast({ message: 'Teks ditempel dari clipboard', tone: 'info' });
      } else {
        showToast({ message: 'Clipboard kosong', tone: 'warning' });
      }
    } catch {
      showToast({
        message: 'Tempel manual (Ctrl+V / tahan lalu Tempel) di kolom di atas.',
        tone: 'info',
      });
    }
  };

  const handleConfirmImport = async () => {
    if (!decodedResult || !decodedResult.ok || importing || locked) return;
    const chosen = decodedResult.pack.tasks.filter((_, idx) =>
      selectedImportIndices.has(idx),
    );
    if (chosen.length === 0) return;

    setImporting(true);
    try {
      const importedCount = await onImportTasks(
        chosen.map((item) => ({
          title: item.title,
          course: item.course,
          deadline: new Date(item.deadlineIso),
          remaining: item.remainingMinutes,
          focusMode: item.focusMode,
          notes: item.notes,
        })),
      );
      if (importedCount > 0) {
        setRawImportInput('');
        onClose();
      }
    } finally {
      setImporting(false);
    }
  };

  return (
    <BottomSheet
      visible={visible}
      title="Tugas Sekelas"
      subtitle="Bagikan daftar deadline ke grup WA kelas atau impor dari teman dalam 1 klik."
      onClose={onClose}
    >
      <View style={{ gap: AppLayout.space12 }}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <SelectChip
            label="Impor Kelas"
            selected={mode === 'import'}
            onPress={() => setMode('import')}
          />
          <SelectChip
            label="Bagikan Kelas"
            selected={mode === 'share'}
            onPress={() => setMode('share')}
          />
        </View>

        {mode === 'share' ? (
          shareableTasks.length === 0 ? (
            <View
              style={{
                padding: AppLayout.space16,
                borderRadius: AppLayout.miniCardRadius,
                backgroundColor: colors.surfaceMuted,
                gap: 6,
              }}
            >
              <Text style={[uiTextStyles.titleMedium, { color: colors.ink }]}>
                Belum ada tugas aktif untuk dibagikan
              </Text>
              <Text style={[uiTextStyles.bodySmall, { color: colors.inkSecondary }]}>
                Tambahkan minimal satu tugas aktif terlebih dahulu, lalu bagikan link atau kodenya ke grup kelasmu.
              </Text>
            </View>
          ) : (
            <View style={{ gap: AppLayout.space12 }}>
              <AppTextField
                label="Nama kelas (opsional)"
                value={className}
                onChangeText={setClassName}
                placeholder="Mis. TI-4A atau Semester 5"
              />

              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <Text
                  style={[
                    uiTextStyles.bodySmall,
                    { color: colors.inkSecondary, fontWeight: '600' },
                  ]}
                >
                  Pilih tugas ({selectedShareTasks.length}/{shareableTasks.length})
                </Text>
                <AppTextButton
                  label={
                    selectedShareTasks.length === shareableTasks.length
                      ? 'Hapus semua'
                      : 'Pilih semua'
                  }
                  onPress={() => {
                    if (selectedShareTasks.length === shareableTasks.length) {
                      setSelectedShareIds(new Set());
                    } else {
                      setSelectedShareIds(new Set(shareableTasks.map((t) => t.id)));
                    }
                  }}
                />
              </View>

              <ScrollView
                style={{ maxHeight: 210 }}
                contentContainerStyle={{ gap: 8 }}
                showsVerticalScrollIndicator
              >
                {shareableTasks.map((task) => {
                  const checked = selectedShareIds.has(task.id);
                  return (
                    <Pressable
                      key={task.id}
                      onPress={() => toggleShareId(task.id)}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked }}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        padding: 10,
                        borderRadius: AppLayout.controlRadius,
                        borderWidth: 1,
                        borderColor: checked ? colors.primary : colors.border,
                        backgroundColor: checked
                          ? colors.primarySoft
                          : colors.surfaceMuted,
                        gap: 10,
                      }}
                    >
                      <DesignIcon
                        name={checked ? 'checkCircle' : 'tasks'}
                        size={18}
                        color={checked ? colors.primary : colors.inkMuted}
                      />
                      <View style={{ flex: 1 }}>
                        <Text
                          numberOfLines={1}
                          style={[
                            uiTextStyles.bodySmall,
                            { color: colors.ink, fontWeight: '700' },
                          ]}
                        >
                          {task.title}
                        </Text>
                        <Text
                          numberOfLines={1}
                          style={[
                            uiTextStyles.bodySmall,
                            { color: colors.inkSecondary },
                          ]}
                        >
                          {(task.course ? `${task.course} · ` : '') +
                            `${dateTimeLabel(task.deadlineAt)} · ${task.remainingMinutes} mnt`}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {/* Live Real-Time Class Link Card */}
              <View
                style={{
                  borderRadius: AppLayout.controlRadius,
                  padding: 12,
                  backgroundColor: colors.primarySoft,
                  gap: 8,
                }}
              >
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 6,
                  }}
                >
                  <Text
                    style={[
                      uiTextStyles.bodySmall,
                      { color: colors.primary, fontWeight: '800' },
                    ]}
                  >
                    {activeLiveBoard
                      ? `Link Live Aktif · ${activeLiveBoard.code}`
                      : 'Link Live Kelas (Real-Time)'}
                  </Text>
                  <StatusBadge
                    label={
                      activeLiveBoard
                        ? `${activeLiveBoard.memberCount} gabung`
                        : 'LIVE'
                    }
                    tone="success"
                  />
                </View>

                {activeLiveBoard ? (
                  <Text
                    numberOfLines={1}
                    style={[
                      uiTextStyles.bodySmall,
                      { color: colors.ink, fontWeight: '600' },
                    ]}
                  >
                    {buildLiveClassUrl(
                      activeLiveBoard.code,
                      resolveShareBaseUrl(),
                    )}
                  </Text>
                ) : (
                  <Text
                    style={[
                      uiTextStyles.bodySmall,
                      { color: colors.inkSecondary },
                    ]}
                  >
                    1 link pendek untuk 1 kelas. Saat tugas diperbarui, layar teman otomatis ikut update!
                  </Text>
                )}

                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  <View style={{ flex: 1, minWidth: 140 }}>
                    <AppButton
                      label={
                        publishingLive
                          ? 'Menerbitkan…'
                          : activeLiveBoard
                            ? 'Perbarui Link Live'
                            : 'Buat Link Live Kelas'
                      }
                      icon="upload"
                      highlighted
                      compact
                      loading={publishingLive}
                      disabled={
                        publishingLive ||
                        selectedShareTasks.length === 0 ||
                        locked
                      }
                      onPress={() => void handlePublishLiveBoard()}
                    />
                  </View>
                  {activeLiveBoard ? (
                    <AppButton
                      label="Buka"
                      icon="link"
                      secondary
                      compact
                      onPress={() => {
                        onClose();
                        router.push(`/kelas/${activeLiveBoard.code}` as Href);
                      }}
                    />
                  ) : null}
                </View>
              </View>

              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <AppButton
                    label="Salin Pesan WA"
                    icon="copy"
                    secondary
                    compact
                    disabled={!sharePack}
                    onPress={() => void handleCopyMessage()}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <AppButton
                    label="Bagikan"
                    icon="upload"
                    secondary
                    compact
                    disabled={!sharePack}
                    onPress={() => void handleNativeShare()}
                  />
                </View>
              </View>

              <View style={{ alignItems: 'center' }}>
                <AppTextButton
                  label="Salin link impor statis"
                  disabled={!sharePack}
                  onPress={() => void handleCopyLinkOnly()}
                />
              </View>
            </View>
          )
        ) : (
          <View style={{ gap: AppLayout.space12 }}>
            <AppTextField
              label="Tempel link kelas (/kelas/KODE), kode kelas, atau WT1:..."
              value={rawImportInput}
              onChangeText={setRawImportInput}
              placeholder="Contoh: IF5B-4821 atau https://waktutugas.vercel.app/kelas/IF5B-4821"
              multiline
            />

            {detectedLiveCode ? (
              <View
                style={{
                  borderRadius: AppLayout.controlRadius,
                  padding: 12,
                  backgroundColor: colors.primarySoft,
                  gap: 8,
                }}
              >
                <Text
                  style={[
                    uiTextStyles.bodySmall,
                    { color: colors.primary, fontWeight: '800' },
                  ]}
                >
                  Link Kelas Live terdeteksi: {detectedLiveCode}
                </Text>
                <AppButton
                  label={`Buka Kelas ${detectedLiveCode} (Live)`}
                  icon="link"
                  highlighted
                  compact
                  onPress={() => {
                    onClose();
                    router.push(`/kelas/${detectedLiveCode}` as Href);
                  }}
                />
              </View>
            ) : null}

            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <AppTextButton
                label="Tempel dari Clipboard"
                onPress={() => void handlePasteFromClipboard()}
              />
              {rawImportInput.length > 0 ? (
                <AppTextButton
                  label="Bersihkan"
                  onPress={() => setRawImportInput('')}
                />
              ) : null}
            </View>

            {decodedResult && !decodedResult.ok ? (
              <ErrorNotice message={decodedResult.error} />
            ) : null}

            {decodedResult && decodedResult.ok ? (
              <View style={{ gap: 10 }}>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 8,
                  }}
                >
                  <StatusBadge
                    tone="info"
                    label={
                      decodedResult.pack.className
                        ? `Kelas ${decodedResult.pack.className} · ${decodedResult.pack.tasks.length} tugas`
                        : `${decodedResult.pack.tasks.length} tugas ditemukan`
                    }
                  />
                  {duplicateIndices.size > 0 ? (
                    <Text
                      style={[
                        uiTextStyles.bodySmall,
                        { color: colors.inkSecondary },
                      ]}
                    >
                      {duplicateIndices.size} sudah ada di daftarmu
                    </Text>
                  ) : null}
                </View>

                <ScrollView
                  style={{ maxHeight: 210 }}
                  contentContainerStyle={{ gap: 8 }}
                  showsVerticalScrollIndicator
                >
                  {decodedResult.pack.tasks.map((item, idx) => {
                    const checked = selectedImportIndices.has(idx);
                    const isDupe = duplicateIndices.has(idx);
                    return (
                      <Pressable
                        key={`${item.title}-${item.deadlineIso}-${idx}`}
                        onPress={() => toggleImportIdx(idx)}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked }}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          padding: 10,
                          borderRadius: AppLayout.controlRadius,
                          borderWidth: 1,
                          borderColor: checked ? colors.primary : colors.border,
                          backgroundColor: checked
                            ? colors.primarySoft
                            : colors.surfaceMuted,
                          gap: 10,
                        }}
                      >
                        <DesignIcon
                          name={checked ? 'checkCircle' : 'tasks'}
                          size={18}
                          color={checked ? colors.primary : colors.inkMuted}
                        />
                        <View style={{ flex: 1 }}>
                          <View
                            style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              gap: 6,
                              flexWrap: 'wrap',
                            }}
                          >
                            <Text
                              numberOfLines={1}
                              style={[
                                uiTextStyles.bodySmall,
                                {
                                  color: colors.ink,
                                  fontWeight: '700',
                                  flexShrink: 1,
                                },
                              ]}
                            >
                              {item.title}
                            </Text>
                            {isDupe ? (
                              <StatusBadge label="Sudah ada" tone="warning" />
                            ) : null}
                          </View>
                          <Text
                            numberOfLines={1}
                            style={[
                              uiTextStyles.bodySmall,
                              { color: colors.inkSecondary },
                            ]}
                          >
                            {(item.course ? `${item.course} · ` : '') +
                              `${dateTimeLabel(new Date(item.deadlineIso))} · ${item.remainingMinutes} mnt`}
                          </Text>
                        </View>
                      </Pressable>
                    );
                  })}
                </ScrollView>

                <AppButton
                  label={
                    importing
                      ? 'Mengimpor tugas…'
                      : `Impor ${selectedImportIndices.size} Tugas`
                  }
                  icon="download"
                  disabled={locked || importing || selectedImportIndices.size === 0}
                  onPress={() => void handleConfirmImport()}
                />
              </View>
            ) : null}
          </View>
        )}
      </View>
    </BottomSheet>
  );
}
