import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Href, useLocalSearchParams, useRouter } from 'expo-router';
import { BrandLogo } from '../../src/components/BrandLogo';
import { DesignIcon } from '../../src/components/DesignIcon';
import { useToast } from '../../src/components/ToastProvider';
import {
  AppButton,
  EmptyState,
  PageContent,
  PaperCard,
  StatusBadge,
  uiTextStyles,
} from '../../src/components/ui';
import {
  LiveClassBoard,
  buildLiveClassUrl,
  fetchLiveClassBoardByCode,
  formatLiveClassWaMessage,
  incrementLiveClassMember,
  subscribeToLiveClassBoard,
} from '../../src/data/classBoardApi';
import {
  DEFAULT_CLASS_SHARE_BASE_URL,
  findDuplicateTaskIndices,
} from '../../src/planner/classTaskShare';
import { dateTimeLabel } from '../../src/planner/time';
import { useAuth } from '../../src/state/AuthContext';
import { usePlanner } from '../../src/state/PlannerContext';
import { useAppTheme } from '../../src/theme/ThemeContext';
import { AppFonts, AppLayout } from '../../src/theme/tokens';

export default function LiveClassBoardScreen() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const auth = useAuth();
  const planner = usePlanner();
  const router = useRouter();
  const { colors } = useAppTheme();
  const { showToast } = useToast();

  const normalizedCode = (
    Array.isArray(code) ? code[0] : code ?? ''
  )
    .trim()
    .toUpperCase();

  const [board, setBoard] = useState<LiveClassBoard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [liveUpdatedPulse, setLiveUpdatedPulse] = useState(false);

  const loadBoard = useCallback(async () => {
    if (!normalizedCode) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await fetchLiveClassBoardByCode({
        code: normalizedCode,
        isDemoMode: planner.isDemoMode && !auth.isCloud,
      });
      setBoard(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal memuat papan tugas kelas.',
      );
    } finally {
      setLoading(false);
    }
  }, [normalizedCode, planner.isDemoMode, auth.isCloud]);

  useEffect(() => {
    void loadBoard();
  }, [loadBoard]);

  // Real-time subscription: updates live when class representative updates tasks!
  useEffect(() => {
    if (!normalizedCode) return;
    let pulseTimer: ReturnType<typeof setTimeout> | null = null;
    const unsubscribe = subscribeToLiveClassBoard(normalizedCode, (updated) => {
      setBoard(updated);
      setLiveUpdatedPulse(true);
      showToast({
        message: 'Daftar tugas kelas baru saja diperbarui secara real-time!',
        tone: 'info',
      });
      if (pulseTimer) clearTimeout(pulseTimer);
      pulseTimer = setTimeout(() => setLiveUpdatedPulse(false), 3000);
    });
    return () => {
      if (pulseTimer) clearTimeout(pulseTimer);
      unsubscribe();
    };
  }, [normalizedCode, showToast]);

  const duplicateIndices = useMemo(() => {
    if (!board || !auth.signedIn) return new Set<number>();
    return findDuplicateTaskIndices(board.tasks, planner.snapshot.tasks);
  }, [board, auth.signedIn, planner.snapshot.tasks]);

  const newTasksToImport = useMemo(() => {
    if (!board) return [];
    return board.tasks.filter((_, idx) => !duplicateIndices.has(idx));
  }, [board, duplicateIndices]);

  const shareUrl = useMemo(() => {
    const base =
      Platform.OS === 'web' &&
      typeof window !== 'undefined' &&
      window.location?.origin?.startsWith('http')
        ? window.location.origin
        : DEFAULT_CLASS_SHARE_BASE_URL;
    return buildLiveClassUrl(normalizedCode, base);
  }, [normalizedCode]);

  const handleCopyLink = async () => {
    try {
      await Clipboard.setStringAsync(shareUrl);
      showToast({ message: 'Link kelas berhasil disalin!', tone: 'success' });
    } catch {
      showToast({ message: 'Gagal menyalin link kelas.', tone: 'danger' });
    }
  };

  const handleShareWa = async () => {
    if (!board) return;
    const msg = formatLiveClassWaMessage(board, shareUrl);
    try {
      if (Platform.OS === 'web') {
        await Clipboard.setStringAsync(msg);
        showToast({
          message: 'Pesan WA kelas disalin — siap tempel ke grup WA!',
          tone: 'success',
        });
        return;
      }
      await Share.share({ message: msg });
    } catch {
      showToast({ message: 'Gagal membagikan pesan kelas.', tone: 'danger' });
    }
  };

  const handleImportAll = async () => {
    if (!board || importing) return;

    if (!auth.signedIn) {
      router.push({
        pathname: '/login',
      });
      showToast({
        message: `Masuk dulu, lalu buka link /kelas/${board.code} untuk impor otomatis!`,
        tone: 'info',
      });
      return;
    }

    if (planner.isOfflineSnapshot) {
      showToast({
        message: 'Sedang luring — sambungkan internet untuk mengimpor tugas kelas.',
        tone: 'warning',
      });
      return;
    }

    const targets =
      newTasksToImport.length > 0 ? newTasksToImport : board.tasks;
    if (targets.length === 0) return;

    setImporting(true);
    try {
      let imported = 0;
      for (const item of targets) {
        const rev = planner.getLatestRevision();
        let ok = await planner.saveTask({
          title: item.title,
          course: item.course,
          deadline: new Date(item.deadlineIso),
          remaining: item.remainingMinutes,
          focusMode: item.focusMode,
          notes: item.notes,
          expectedRevision: rev,
        });
        if (!ok) {
          const refreshed = planner.getLatestRevision();
          if (refreshed !== rev) {
            ok = await planner.saveTask({
              title: item.title,
              course: item.course,
              deadline: new Date(item.deadlineIso),
              remaining: item.remainingMinutes,
              focusMode: item.focusMode,
              notes: item.notes,
              expectedRevision: refreshed,
            });
          }
        }
        if (ok) imported += 1;
      }

      if (imported > 0) {
        const nextMembers = await incrementLiveClassMember({
          code: board.code,
          isDemoMode: planner.isDemoMode,
        }).catch(() => 0);
        if (nextMembers > 0) {
          setBoard((prev) =>
            prev ? { ...prev, memberCount: nextMembers } : prev,
          );
        }
        if (!planner.hasStartedPlanned) {
          const pOk = await planner.generatePreview();
          if (pOk) await planner.confirmSchedule();
        }
        showToast({
          message: `${imported} tugas kelas masuk & jadwalmu otomatis tersusun!`,
          tone: 'success',
        });
        router.replace('/(tabs)/tasks' as Href);
      } else {
        showToast({
          message: 'Tidak ada tugas yang berhasil diimpor. Periksa koneksi lalu coba lagi.',
          tone: 'danger',
        });
      }
    } catch (err) {
      showToast({
        message:
          err instanceof Error
            ? err.message
            : 'Gagal mengimpor tugas kelas.',
        tone: 'danger',
      });
    } finally {
      setImporting(false);
    }
  };

  return (
    <PageContent>
      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="small" color={colors.primary} />
          <Text
            style={[
              uiTextStyles.bodySmall,
              { color: colors.inkSecondary, marginTop: 8 },
            ]}
          >
            Memuat papan tugas kelas {normalizedCode}…
          </Text>
        </View>
      ) : error ? (
        <EmptyState
          title="Gagal memuat kelas"
          message={error}
          action={
            <AppButton
              label="Coba lagi"
              icon="refresh"
              compact
              onPress={() => void loadBoard()}
            />
          }
        />
      ) : !board ? (
        <EmptyState
          title={`Kelas ${normalizedCode || 'tidak ditemukan'}`}
          message="Periksa kembali link atau kode kelas dari komting / teman sekelasmu."
        />
      ) : (
        <>
          {/* Live Class Hero Card */}
          <View style={[styles.hero, { backgroundColor: colors.primary }]}>
            <View style={styles.heroTop}>
              <BrandLogo size={38} style={{ borderWidth: 0 }} />
              <View style={styles.liveBadge}>
                <View
                  style={[
                    styles.liveDot,
                    {
                      backgroundColor: liveUpdatedPulse
                        ? '#7CE8A8'
                        : colors.accent,
                    },
                  ]}
                />
                <Text style={styles.liveText}>LIVE · REAL-TIME</Text>
              </View>
            </View>

            <Text style={styles.heroTitle}>{board.className}</Text>
            <Text style={styles.heroSub}>
              Kode {board.code} · {board.tasks.length} tugas ·{' '}
              {board.memberCount} mahasiswa bergabung
              {board.ownerName ? ` · PJ: ${board.ownerName}` : ''}
            </Text>

            <View style={styles.heroActions}>
              <View style={{ flex: 1, minWidth: 160 }}>
                <AppButton
                  label={
                    importing
                      ? 'Mengimpor…'
                      : !auth.signedIn
                        ? 'Masuk & Impor ke Jadwal'
                        : newTasksToImport.length > 0
                          ? `Impor ${newTasksToImport.length} tugas baru`
                          : 'Semua tugas sudah ada'
                  }
                  icon="download"
                  highlighted
                  compact
                  loading={importing}
                  disabled={
                    importing ||
                    (auth.signedIn && newTasksToImport.length === 0)
                  }
                  onPress={() => void handleImportAll()}
                />
              </View>
              <Pressable
                onPress={() => void handleCopyLink()}
                accessibilityRole="button"
                accessibilityLabel="Salin link kelas"
                style={({ pressed }) => [
                  styles.iconCircleBtn,
                  { transform: [{ scale: pressed ? 0.94 : 1 }] },
                  Platform.OS === 'web'
                    ? ({ cursor: 'pointer' } as ViewStyle)
                    : null,
                ]}
              >
                <DesignIcon name="copy" size={16} color="#FFFFFF" />
              </Pressable>
              <Pressable
                onPress={() => void handleShareWa()}
                accessibilityRole="button"
                accessibilityLabel="Bagikan ke WhatsApp"
                style={({ pressed }) => [
                  styles.iconCircleBtn,
                  { transform: [{ scale: pressed ? 0.94 : 1 }] },
                  Platform.OS === 'web'
                    ? ({ cursor: 'pointer' } as ViewStyle)
                    : null,
                ]}
              >
                <DesignIcon name="messageCircle" size={16} color="#FFFFFF" />
              </Pressable>
            </View>
          </View>

          {/* Task List */}
          <PaperCard>
            <View style={styles.listHeader}>
              <Text style={[uiTextStyles.titleMedium, { color: colors.ink }]}>
                Daftar tugas kelas ({board.tasks.length})
              </Text>
              <Text style={[uiTextStyles.bodySmall, { color: colors.inkMuted }]}>
                Update: {dateTimeLabel(board.updatedAt)}
              </Text>
            </View>

            {board.tasks.length === 0 ? (
              <Text
                style={[uiTextStyles.bodySmall, { color: colors.inkSecondary }]}
              >
                Belum ada tugas di kelas ini.
              </Text>
            ) : (
              <View style={{ gap: 8 }}>
                {board.tasks.map((task, idx) => {
                  const alreadyHave = duplicateIndices.has(idx);
                  return (
                    <View
                      key={`${task.title}-${idx}`}
                      style={[
                        styles.taskRow,
                        {
                          backgroundColor: colors.canvas,
                          borderColor: colors.border,
                        },
                      ]}
                    >
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text
                          style={[
                            uiTextStyles.bodyMedium,
                            { color: colors.ink, fontWeight: '700' },
                          ]}
                        >
                          {task.title}
                        </Text>
                        <Text
                          style={[
                            uiTextStyles.bodySmall,
                            { color: colors.inkSecondary, marginTop: 2 },
                          ]}
                        >
                          {task.course ? `${task.course} · ` : ''}
                          {task.remainingMinutes}m · DL{' '}
                          {dateTimeLabel(new Date(task.deadlineIso))}
                        </Text>
                      </View>
                      {alreadyHave ? (
                        <StatusBadge label="Sudah ada" tone="success" />
                      ) : (
                        <StatusBadge label="Baru" tone="info" />
                      )}
                    </View>
                  );
                })}
              </View>
            )}
          </PaperCard>
        </>
      )}
    </PageContent>
  );
}

const styles = StyleSheet.create({
  centerBox: {
    paddingVertical: 48,
    alignItems: 'center',
  },
  hero: {
    borderRadius: 20,
    padding: 16,
    marginBottom: AppLayout.space12,
    gap: 10,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(19, 18, 41, 0.34)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  liveText: {
    fontFamily: AppFonts.mono,
    fontSize: 10,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.6,
  },
  heroTitle: {
    fontFamily: AppFonts.sans,
    fontSize: 20,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  heroSub: {
    fontFamily: AppFonts.sans,
    fontSize: 12,
    color: 'rgba(255,255,255,0.86)',
  },
  heroActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  iconCircleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(19, 18, 41, 0.32)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  listHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 10,
  },
  taskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
  },
});
