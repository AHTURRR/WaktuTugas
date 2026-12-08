import React, { useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { DatePickerField } from '../../src/components/DateTimePickerField';
import { DesignIcon } from '../../src/components/DesignIcon';
import { OfflineBanner } from '../../src/components/OfflineBanner';
import { useToast } from '../../src/components/ToastProvider';
import {
  AppButton,
  ConfirmModal,
  Divider,
  EmptyState,
  ErrorNotice,
  FocusPanel,
  PageContent,
  PageHeading,
  PaperCard,
  ResponsiveColumns,
  SectionHeader,
  SelectChip,
  StatusBadge,
  uiTextStyles,
  useIsDesktopWeb,
} from '../../src/components/ui';
import { Activity, TimeWindow, windowLabel } from '../../src/planner/models';
import { expandWindows } from '../../src/planner/schedule';
import {
  WEEKDAYS_ID,
  addDaysToDateKey,
  ceilMinute,
  clockLabel,
  dateLabel,
  dateTimeLabel,
  formatMinutesDuration,
  horizonEnd,
  shortDateLabel,
  timeLabel,
  toWibParts,
  wibDateKey,
} from '../../src/planner/time';
import { usePlanner } from '../../src/state/PlannerContext';
import { useAppTheme } from '../../src/theme/ThemeContext';
import { AppLayout } from '../../src/theme/tokens';

export default function TimeScreen() {
  const planner = usePlanner();
  const router = useRouter();
  const { showToast } = useToast();
  const { colors } = useAppTheme();
  const isDesktop = useIsDesktopWeb();

  const [deleteTarget, setDeleteTarget] = useState<{
    id: string;
    label: string;
    activity: boolean;
  } | null>(null);

  // Mode Hari Istirahat modal (F2)
  const [restModalOpen, setRestModalOpen] = useState(false);
  const [customRestDate, setCustomRestDate] = useState(wibDateKey(planner.now));

  // Salin Pola Hari modal
  const [copyModalOpen, setCopyModalOpen] = useState(false);
  const [copyFromDay, setCopyFromDay] = useState<number>(1);
  const [copyTargets, setCopyTargets] = useState<Set<number>>(new Set());
  const [showAllCleanSlots, setShowAllCleanSlots] = useState(false);
  const [mobileTimeTab, setMobileTimeTab] = useState<'windows' | 'activities' | 'slots'>('windows');

  const available = expandWindows(planner.snapshot, planner.now);
  const totalMinutes = available.reduce((sum, w) => sum + w.minutes, 0);
  const locked = planner.isPending || planner.isOfflineSnapshot;

  const weeklyDays = Array.from(
    new Set(
      planner.snapshot.timeWindows
        .map((w) => w.weekday)
        .filter((d): d is number => d !== null),
    ),
  ).sort((a, b) => a - b);

  const nowWib = toWibParts(planner.now);
  const todayIso = wibDateKey(planner.now);
  const tomorrowIso = addDaysToDateKey(todayIso, 1);
  const startTodayMinute = Math.min(1439, nowWib.hour * 60 + nowWib.minute);

  const openForm = (params: { id?: string; activity?: boolean }) => {
    router.push({
      pathname: '/time/form',
      params: {
        ...(params.id ? { id: params.id } : {}),
        activity: params.activity ? '1' : '0',
      },
    });
  };

  const triggerRestDay = async (
    dateIso: string,
    startMinute: number,
    label: string,
  ) => {
    setRestModalOpen(false);
    const ok = await planner.activateRestDay({ dateIso, startMinute, label });
    if (ok) {
      showToast({
        message: `Hari istirahat (${shortDateLabel(dateIso)}) tercatat. Tinjau tab Jadwal untuk menyusun ulang sesi.`,
        tone: 'success',
      });
    }
  };

  const handleOpenCopyModal = () => {
    if (weeklyDays.length === 0) {
      showToast({
        message: 'Tambahkan minimal satu rentang belajar mingguan terlebih dahulu.',
        tone: 'warning',
      });
      return;
    }
    setCopyFromDay(weeklyDays[0]);
    setCopyTargets(new Set());
    setCopyModalOpen(true);
  };

  const handleCopyWeekly = async () => {
    setCopyModalOpen(false);
    const copied = await planner.copyWeeklyWindows(
      copyFromDay,
      [...copyTargets].sort((a, b) => a - b),
    );
    showToast({
      message:
        copied > 0
          ? `${copied} rentang belajar berhasil disalin dari ${WEEKDAYS_ID[copyFromDay - 1]}.`
          : 'Semua rentang pada hari tujuan sudah ada.',
      tone: copied > 0 ? 'success' : 'info',
    });
  };

  const renderWindowRow = (
    w: TimeWindow | Activity,
    isActivity: boolean,
    isLast: boolean,
  ) => {
    const act = isActivity ? (w as Activity) : null;
    const durationMinutes = w.endMinute - w.startMinute;
    const title = act
      ? `${act.kind === 'blocked' ? 'Penutupan' : act.kind === 'routine' ? 'Rutin' : 'Kegiatan'}${act.label ? ` · ${act.label}` : ''}`
      : w.weekday !== null
        ? 'Rentang mingguan'
        : 'Rentang tambahan';

    const tone = act
      ? act.kind === 'blocked'
        ? 'danger'
        : 'warning'
      : w.weekday !== null
        ? 'info'
        : 'success';

    return (
      <View key={w.id}>
        <View style={{ paddingVertical: 8 }}>
          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
            }}
          >
            <Pressable
              style={{ flex: 1, marginRight: 8 }}
              disabled={locked}
              onPress={() => openForm({ id: w.id, activity: isActivity })}
            >
              <Text style={[uiTextStyles.titleMedium, { color: colors.ink }]}>
                {title}
              </Text>
              <Text
                style={[
                  uiTextStyles.mono,
                  { color: colors.inkSecondary, marginTop: 4 },
                ]}
              >
                {windowLabel(w)}
              </Text>
              <View style={{ marginTop: 6 }}>
                <StatusBadge label={`${durationMinutes} menit`} tone={tone} />
              </View>
            </Pressable>

            <Pressable
              disabled={locked}
              onPress={() =>
                setDeleteTarget({
                  id: w.id,
                  label: `${title} (${windowLabel(w)})`,
                  activity: isActivity,
                })
              }
              accessibilityLabel={`Hapus ${title}`}
              style={{ padding: 10 }}
            >
              <DesignIcon
                name="trash"
                size={18}
                color={locked ? colors.inkMuted : colors.dangerInk}
              />
            </Pressable>
          </View>
        </View>
        {!isLast ? <Divider /> : null}
      </View>
    );
  };

  return (
    <>
      <PageContent wide>
        <OfflineBanner />
        {isDesktop ? (
          <PageHeading
            title="Waktu & kapasitas"
            subtitle="Atur jam belajar mingguan, kegiatan pengurang, dan hari istirahat."
          />
        ) : null}

        {isDesktop ? (
        <ResponsiveColumns
          primary={
            <>
              <FocusPanel
                eyebrow="KAPASITAS BERSIH / 14 HARI"
                icon="clock"
                title={formatMinutesDuration(totalMinutes)}
                description="Waktu belajar bersih setelah dikurangi jadwal kuliah, kegiatan tetap, penutupan, dan sesi selesai."
                footer={
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <View style={{ flex: 1 }}>
                      <AppButton
                        label="Tambah waktu"
                        icon="plus"
                        highlighted
                        compact
                        disabled={locked}
                        onPress={() => openForm({ activity: false })}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <AppButton
                        label="Tambah kegiatan"
                        icon="calendar"
                        secondary
                        compact
                        disabled={locked}
                        onPress={() => openForm({ activity: true })}
                      />
                    </View>
                  </View>
                }
              />

              <ErrorNotice message={planner.error} />

              <SectionHeader
                title="Waktu belajar yang diizinkan"
                subtitle="Pola mingguan dan rentang tambahan per tanggal."
              />
              {planner.snapshot.timeWindows.length === 0 ? (
                <EmptyState
                  title="Belum ada waktu belajar"
                  message="Tentukan jam kapan Anda bersedia mengerjakan tugas."
                />
              ) : (
                <PaperCard>
                  {planner.snapshot.timeWindows.map((w, idx) =>
                    renderWindowRow(
                      w,
                      false,
                      idx === planner.snapshot.timeWindows.length - 1,
                    ),
                  )}
                </PaperCard>
              )}

              <SectionHeader
                title="Kegiatan & penutupan"
                subtitle="Kuliah rutin, agenda sekali, dan waktu yang ditutup mengurangi waktu belajar."
              />
              {planner.snapshot.activities.length === 0 ? (
                <EmptyState
                  title="Belum ada kegiatan pengurang"
                  message="Tambahkan jadwal kuliah rutin atau penutupan tanggal tertentu bila perlu."
                />
              ) : (
                <PaperCard>
                  {planner.snapshot.activities.map((a, idx) =>
                    renderWindowRow(
                      a,
                      true,
                      idx === planner.snapshot.activities.length - 1,
                    ),
                  )}
                </PaperCard>
              )}
            </>
          }
          secondary={
            <>
              <PaperCard>
                <SectionHeader
                  title="Aksi cepat waktu"
                  subtitle="Ambil jeda istirahat, salin jadwal mingguan, atau impor kalender .ics."
                />
                <View style={{ gap: 8 }}>
                  <AppButton
                    label="Mode Hari Istirahat (1 ketukan)"
                    icon="moon"
                    secondary
                    compact
                    disabled={locked}
                    onPress={() => {
                      setCustomRestDate(tomorrowIso);
                      setRestModalOpen(true);
                    }}
                  />
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <View style={{ flex: 1 }}>
                      <AppButton
                        label="Salin pola hari"
                        icon="copy"
                        secondary
                        compact
                        disabled={locked || weeklyDays.length === 0}
                        onPress={handleOpenCopyModal}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <AppButton
                        label="Impor .ics"
                        icon="upload"
                        secondary
                        compact
                        disabled={locked}
                        onPress={() => router.push('/time/import')}
                      />
                    </View>
                  </View>
                </View>
              </PaperCard>

              <SectionHeader
                title="Slot bersih 14 hari"
                subtitle={`Waktu Luang 14 hari − Kegiatan Sibuk − Sesi selesai · ${available.length} slot efektif (WIB)`}
              />
              {available.length === 0 ? (
                <EmptyState
                  title="Slot bersih masih 0 menit"
                  message="Mesin penjadwalan hanya menempatkan tugas di dalam Waktu Luang. Tambahkan Waktu Luang terlebih dahulu (menambah kegiatan sibuk saja belum menciptakan slot belajar)."
                />
              ) : (
                <PaperCard>
                  {(showAllCleanSlots ? available : available.slice(0, 10)).map(
                    (slot, idx, arr) => (
                      <View key={`${slot.start.toISOString()}-${idx}`}>
                        <View
                          style={{
                            flexDirection: 'row',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            paddingVertical: 6,
                          }}
                        >
                          <View style={{ flex: 1, marginRight: 8 }}>
                            <Text
                              style={[
                                uiTextStyles.bodyMedium,
                                { color: colors.ink, fontWeight: '600' },
                              ]}
                            >
                              {dateLabel(slot.start)}
                            </Text>
                            <Text
                              style={[
                                uiTextStyles.mono,
                                { color: colors.inkSecondary, marginTop: 2 },
                              ]}
                            >
                              {clockLabel(slot.start)}–{clockLabel(slot.end)} WIB
                            </Text>
                          </View>
                          <StatusBadge label={`${slot.minutes} mnt`} tone="info" />
                        </View>
                        {idx < arr.length - 1 ? <Divider /> : null}
                      </View>
                    ),
                  )}
                  {available.length > 10 ? (
                    <View style={{ marginTop: AppLayout.space12 }}>
                      <AppButton
                        label={
                          showAllCleanSlots
                            ? 'Ringkas daftar (10 slot)'
                            : `Tampilkan semua (${available.length} slot)`
                        }
                        secondary
                        compact
                        onPress={() => setShowAllCleanSlots((v) => !v)}
                      />
                    </View>
                  ) : null}
                </PaperCard>
              )}
            </>
          }
        />
        ) : (
          /* Mobile Stacked Minimalist Layout (Zero Long Vertical Scroll) */
          <View>
            {/* Compact Cobalt Capacity Strip */}
            <View
              style={{
                backgroundColor: colors.primary,
                borderRadius: 20,
                padding: 14,
                marginBottom: 10,
                gap: 10,
              }}
            >
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <View>
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: '700',
                      color: 'rgba(255,255,255,0.78)',
                      letterSpacing: 0.5,
                    }}
                  >
                    KAPASITAS BERSIH 14 HARI
                  </Text>
                  <Text
                    style={{
                      fontSize: 22,
                      fontWeight: '800',
                      color: '#FFFFFF',
                      marginTop: 1,
                    }}
                  >
                    {formatMinutesDuration(totalMinutes)}
                  </Text>
                </View>
                <Text
                  style={[
                    uiTextStyles.bodySmall,
                    { color: 'rgba(255,255,255,0.82)', fontWeight: '600' },
                  ]}
                >
                  {available.length} slot WIB
                </Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <AppButton
                    label="Tambah waktu"
                    icon="plus"
                    highlighted
                    compact
                    disabled={locked}
                    onPress={() => openForm({ activity: false })}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <AppButton
                    label="Tambah kegiatan"
                    icon="calendar"
                    secondary
                    compact
                    disabled={locked}
                    onPress={() => openForm({ activity: true })}
                  />
                </View>
              </View>
            </View>

            {/* Single-Row Compact Tools */}
            <View
              style={{
                flexDirection: 'row',
                gap: 6,
                marginBottom: AppLayout.space12,
              }}
            >
              {(
                [
                  {
                    label: 'Istirahat',
                    icon: 'moon' as const,
                    disabled: locked,
                    onPress: () => {
                      setCustomRestDate(tomorrowIso);
                      setRestModalOpen(true);
                    },
                  },
                  {
                    label: 'Salin Hari',
                    icon: 'copy' as const,
                    disabled: locked || weeklyDays.length === 0,
                    onPress: handleOpenCopyModal,
                  },
                  {
                    label: 'Impor .ics',
                    icon: 'upload' as const,
                    disabled: locked,
                    onPress: () => router.push('/time/import'),
                  },
                ] as const
              ).map((tool) => (
                <Pressable
                  key={tool.label}
                  disabled={tool.disabled}
                  onPress={tool.onPress}
                  style={{
                    flex: 1,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 5,
                    paddingVertical: 9,
                    borderRadius: 999,
                    backgroundColor: colors.surface,
                    opacity: tool.disabled ? 0.45 : 1,
                  }}
                >
                  <DesignIcon name={tool.icon} size={14} color={colors.primary} />
                  <Text
                    style={[
                      uiTextStyles.bodySmall,
                      { color: colors.ink, fontWeight: '700' },
                    ]}
                  >
                    {tool.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            {/* Midnight Pill 3-Tab Switcher */}
            <View
              style={{
                flexDirection: 'row',
                backgroundColor: colors.panel,
                borderRadius: 999,
                padding: 4,
                gap: 4,
                marginBottom: AppLayout.space12,
              }}
            >
              {(
                [
                  { id: 'windows', label: `Jam Luang (${planner.snapshot.timeWindows.length})` },
                  { id: 'activities', label: `Kegiatan (${planner.snapshot.activities.length})` },
                  { id: 'slots', label: `Slot (${available.length})` },
                ] as const
              ).map((tab) => {
                const selected = mobileTimeTab === tab.id;
                return (
                  <Pressable
                    key={tab.id}
                    onPress={() => setMobileTimeTab(tab.id)}
                    style={{
                      flex: 1,
                      paddingVertical: 8,
                      borderRadius: 999,
                      alignItems: 'center',
                      backgroundColor: selected ? colors.accent : 'transparent',
                    }}
                  >
                    <Text
                      numberOfLines={1}
                      style={{
                        fontSize: 12,
                        fontWeight: '800',
                        color: selected ? colors.onAccent : 'rgba(255,255,255,0.78)',
                      }}
                    >
                      {tab.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <ErrorNotice message={planner.error} />

            {mobileTimeTab === 'windows' ? (
              planner.snapshot.timeWindows.length === 0 ? (
                <EmptyState
                  title="Belum ada jam luang"
                  message="Ketuk + Waktu di atas untuk menentukan jam belajar."
                />
              ) : (
                <PaperCard>
                  {planner.snapshot.timeWindows.map((w, idx) =>
                    renderWindowRow(
                      w,
                      false,
                      idx === planner.snapshot.timeWindows.length - 1,
                    ),
                  )}
                </PaperCard>
              )
            ) : mobileTimeTab === 'activities' ? (
              planner.snapshot.activities.length === 0 ? (
                <EmptyState
                  title="Belum ada kegiatan"
                  message="Tambahkan jadwal kuliah atau acara tetap bila perlu."
                />
              ) : (
                <PaperCard>
                  {planner.snapshot.activities.map((a, idx) =>
                    renderWindowRow(
                      a,
                      true,
                      idx === planner.snapshot.activities.length - 1,
                    ),
                  )}
                </PaperCard>
              )
            ) : available.length === 0 ? (
              <EmptyState
                title="Slot bersih 0 menit"
                message="Tambahkan Jam Luang terlebih dahulu agar slot belajar muncul."
              />
            ) : (
              <PaperCard>
                {(showAllCleanSlots ? available : available.slice(0, 8)).map(
                  (slot, idx, arr) => (
                    <View key={`${slot.start.toISOString()}-${idx}`}>
                      <View
                        style={{
                          flexDirection: 'row',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          paddingVertical: 6,
                        }}
                      >
                        <View style={{ flex: 1, marginRight: 8 }}>
                          <Text
                            style={[
                              uiTextStyles.bodyMedium,
                              { color: colors.ink, fontWeight: '600' },
                            ]}
                          >
                            {dateLabel(slot.start)}
                          </Text>
                          <Text
                            style={[
                              uiTextStyles.mono,
                              { color: colors.inkSecondary, marginTop: 2 },
                            ]}
                          >
                            {clockLabel(slot.start)}–{clockLabel(slot.end)} WIB
                          </Text>
                        </View>
                        <StatusBadge label={`${slot.minutes} mnt`} tone="info" />
                      </View>
                      {idx < arr.length - 1 ? <Divider /> : null}
                    </View>
                  ),
                )}
                {available.length > 8 ? (
                  <View style={{ marginTop: AppLayout.space12 }}>
                    <AppButton
                      label={
                        showAllCleanSlots
                          ? 'Ringkas daftar (8 slot)'
                          : `Lihat semua (${available.length} slot)`
                      }
                      secondary
                      compact
                      onPress={() => setShowAllCleanSlots((v) => !v)}
                    />
                  </View>
                ) : null}
              </PaperCard>
            )}
          </View>
        )}
      </PageContent>

      {/* Modal Mode Hari Istirahat */}
      <Modal
        visible={restModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setRestModalOpen(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: 'rgba(16,24,38,0.54)',
            justifyContent: 'center',
            padding: AppLayout.page,
          }}
        >
          <View
            style={{
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderWidth: 1,
              borderRadius: AppLayout.navigationRadius,
              padding: AppLayout.section,
            }}
          >
            <Text style={[uiTextStyles.titleLarge, { color: colors.ink }]}>
              Mode Hari Istirahat
            </Text>
            <Text
              style={[
                uiTextStyles.bodySmall,
                { color: colors.inkSecondary, marginTop: 6, marginBottom: 14 },
              ]}
            >
              Tidak apa-apa mengambil jeda saat lelah, sakit, atau ada urusan
              mendadak. Pilih hari yang ingin ditutup dari jadwal belajar:
            </Text>
            <View style={{ gap: 8 }}>
              <AppButton
                label={`Sisa hari ini (${timeLabel(startTodayMinute)}–24:00)`}
                icon="clock"
                secondary
                compact
                onPress={() =>
                  void triggerRestDay(
                    todayIso,
                    startTodayMinute,
                    'Hari istirahat (sisa hari ini)',
                  )
                }
              />
              <AppButton
                label={`Besok penuh (${shortDateLabel(tomorrowIso)})`}
                icon="calendar"
                secondary
                compact
                onPress={() =>
                  void triggerRestDay(tomorrowIso, 0, 'Hari istirahat')
                }
              />
              <DatePickerField
                label="Atau pilih tanggal lain"
                dateKey={customRestDate}
                onChange={setCustomRestDate}
              />
              <AppButton
                label={`Tutup penuh (${shortDateLabel(customRestDate)})`}
                compact
                onPress={() =>
                  void triggerRestDay(customRestDate, 0, 'Hari istirahat')
                }
              />
              <AppButton
                label="Batal"
                secondary
                compact
                onPress={() => setRestModalOpen(false)}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal Salin Pola Hari */}
      <Modal
        visible={copyModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setCopyModalOpen(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: 'rgba(16,24,38,0.54)',
            justifyContent: 'center',
            padding: AppLayout.page,
          }}
        >
          <View
            style={{
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderWidth: 1,
              borderRadius: AppLayout.navigationRadius,
              padding: AppLayout.section,
            }}
          >
            <Text style={[uiTextStyles.titleLarge, { color: colors.ink }]}>
              Salin pola hari
            </Text>
            <Text
              style={[
                uiTextStyles.bodySmall,
                { color: colors.inkSecondary, marginTop: 8, marginBottom: 8 },
              ]}
            >
              Pilih hari sumber:
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {weeklyDays.map((d) => (
                <SelectChip
                  key={d}
                  label={WEEKDAYS_ID[d - 1]}
                  selected={copyFromDay === d}
                  onPress={() => {
                    setCopyFromDay(d);
                    setCopyTargets((prev) => {
                      const next = new Set(prev);
                      next.delete(d);
                      return next;
                    });
                  }}
                />
              ))}
            </View>

            <Text
              style={[
                uiTextStyles.bodySmall,
                { color: colors.inkSecondary, marginTop: 14, marginBottom: 8 },
              ]}
            >
              Salin ke hari tujuan:
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {[1, 2, 3, 4, 5, 6, 7]
                .filter((d) => d !== copyFromDay)
                .map((d) => (
                  <SelectChip
                    key={d}
                    label={WEEKDAYS_ID[d - 1]}
                    selected={copyTargets.has(d)}
                    onPress={() =>
                      setCopyTargets((prev) => {
                        const next = new Set(prev);
                        if (next.has(d)) next.delete(d);
                        else next.add(d);
                        return next;
                      })
                    }
                  />
                ))}
            </View>

            <View style={{ flexDirection: 'row', gap: 8, marginTop: 16 }}>
              <View style={{ flex: 1 }}>
                <AppButton
                  label="Batal"
                  secondary
                  compact
                  onPress={() => setCopyModalOpen(false)}
                />
              </View>
              <View style={{ flex: 1 }}>
                <AppButton
                  label="Salin pola"
                  compact
                  disabled={copyTargets.size === 0}
                  onPress={() => void handleCopyWeekly()}
                />
              </View>
            </View>
          </View>
        </View>
      </Modal>

      <ConfirmModal
        visible={deleteTarget !== null}
        title={deleteTarget?.activity ? 'Hapus kegiatan?' : 'Hapus rentang waktu?'}
        message={
          deleteTarget
            ? `Hapus "${deleteTarget.label}"? Jadwal perlu ditinjau ulang setelahnya.`
            : ''
        }
        confirmLabel="Hapus"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          const target = deleteTarget;
          setDeleteTarget(null);
          if (!target) return;
          await planner.deleteWindow(target.id, {
            activity: target.activity,
            expectedRevision: planner.getLatestRevision(),
          });
        }}
      />
    </>
  );
}
