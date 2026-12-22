import React, { useMemo, useRef, useState } from 'react';
import {
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { useRouter } from 'expo-router';
import { DesignIcon } from './DesignIcon';
import {
  PaperCard,
  SectionHeader,
  StatusBadge,
  uiTextStyles,
  useIsDesktopWeb,
} from './ui';
import { SessionPhoto } from '../data/sessionDocumentationApi';
import {
  TimelineBlock,
  TimelineBlockKind,
  buildScheduleTimeline,
} from '../planner/scheduleVisualizer';
import {
  MONTHS_LONG_ID,
  WEEKDAYS_SHORT_ID,
  clockLabel,
  fullShortDayLabel,
  toWibParts,
  wibDateKey,
  wibDateToUtc,
} from '../planner/time';
import { usePlanner } from '../state/PlannerContext';
import { useAppTheme } from '../theme/ThemeContext';
import { AppFonts, AppLayout } from '../theme/tokens';

type CalendarMode = 'day' | 'week' | 'month';

const HOUR_HEIGHT = 46;
const TIME_GUTTER_WIDTH = 50;

function minuteOfDayWib(date: Date): number {
  const p = toWibParts(date);
  return p.hour * 60 + p.minute;
}

export function ScheduleVisualizerCard({
  usePreview = false,
  photos = [],
  onAddPhotoForSession,
  onAddPhotoForDate,
  onSelectPhoto,
}: {
  usePreview?: boolean;
  photos?: readonly SessionPhoto[];
  onAddPhotoForSession?: (sessionId: string) => void;
  onAddPhotoForDate?: (dateUtc: Date) => void;
  onSelectPhoto?: (photo: SessionPhoto) => void;
}) {
  const planner = usePlanner();
  const router = useRouter();
  const { colors } = useAppTheme();
  const isDesktop = useIsDesktopWeb();

  const [mode, setMode] = useState<CalendarMode>(isDesktop ? 'week' : 'day');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [weekPage, setWeekPage] = useState<0 | 1>(0);
  const [monthOffset, setMonthOffset] = useState(0);
  const stripRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);

  const photosByDateKey = useMemo(() => {
    const map = new Map<string, SessionPhoto[]>();
    for (const p of photos) {
      const refDate = p.sessionStartsAt ?? p.createdAt;
      const key = wibDateKey(refDate);
      const list = map.get(key);
      if (list) list.push(p);
      else map.set(key, [p]);
    }
    return map;
  }, [photos]);

  const photosBySessionId = useMemo(() => {
    const map = new Map<string, SessionPhoto[]>();
    for (const p of photos) {
      const list = map.get(p.sessionId);
      if (list) list.push(p);
      else map.set(p.sessionId, [p]);
    }
    return map;
  }, [photos]);

  const model = useMemo(
    () =>
      buildScheduleTimeline({
        snapshot: planner.snapshot,
        now: planner.now,
        preview: usePreview ? planner.preview : null,
      }),
    [planner.snapshot, planner.now, usePreview, planner.preview],
  );

  const safeIndex = Math.min(model.days.length - 1, Math.max(0, selectedIndex));
  const selectedDay = model.days[safeIndex];
  const todayKey = wibDateKey(planner.now);
  const nowMinute = minuteOfDayWib(planner.now);

  const todayParts = toWibParts(planner.now);

  // Build Month Grid (Monday-start, 5 or 6 weeks)
  const monthModel = useMemo(() => {
    const firstUtc = wibDateToUtc(
      todayParts.year,
      todayParts.month + monthOffset,
      1,
    );
    const fp = toWibParts(firstUtc);
    const leadingDays = fp.weekday - 1; // 0 (Mon) .. 6 (Sun)
    const nextMonthUtc = wibDateToUtc(fp.year, fp.month + 1, 1);
    const daysInMonth = Math.round(
      (nextMonthUtc.getTime() - firstUtc.getTime()) / (24 * 60 * 60 * 1000),
    );
    const totalCells = Math.ceil((leadingDays + daysInMonth) / 7) * 7;
    const dayMap = new Map(model.days.map((d, idx) => [d.dateKey, { day: d, idx }]));

    const cells = Array.from({ length: totalCells }, (_, i) => {
      const cellUtc = wibDateToUtc(fp.year, fp.month, 1 - leadingDays + i);
      const cp = toWibParts(cellUtc);
      const key = wibDateKey(cellUtc);
      const match = dayMap.get(key);
      return {
        dateUtc: cellUtc,
        dateKey: key,
        dayNum: cp.day,
        inCurrentMonth: cp.month === fp.month && cp.year === fp.year,
        summary: match?.day ?? null,
        horizonIndex: match?.idx ?? null,
      };
    });

    const weeks: (typeof cells)[] = [];
    for (let i = 0; i < cells.length; i += 7) {
      weeks.push(cells.slice(i, i + 7));
    }

    return {
      title: `${MONTHS_LONG_ID[fp.month - 1]} ${fp.year}`,
      weeks,
    };
  }, [model.days, monthOffset, todayParts.month, todayParts.year]);

  const visibleDays = useMemo(() => {
    if (mode === 'day') return [selectedDay];
    const start = weekPage * 7;
    return model.days.slice(start, start + 7);
  }, [mode, model.days, selectedDay, weekPage]);

  // Determine compact hour range covering all visible blocks (min 07:00 - 22:00)
  const { startHour, endHour } = useMemo(() => {
    let minH = 7;
    let maxH = 22;
    for (const d of visibleDays) {
      for (const b of d.blocks) {
        const sH = Math.floor(minuteOfDayWib(b.startsAt) / 60);
        const eH = Math.ceil(minuteOfDayWib(b.endsAt) / 60);
        if (sH < minH) minH = Math.max(0, sH);
        if (eH > maxH) maxH = Math.min(24, eH);
      }
    }
    return { startHour: minH, endHour: Math.max(minH + 4, maxH) };
  }, [visibleDays]);

  const hours = useMemo(
    () =>
      Array.from(
        { length: endHour - startHour + 1 },
        (_, i) => startHour + i,
      ),
    [endHour, startHour],
  );

  const gridHeight = (endHour - startHour) * HOUR_HEIGHT;

  const blockTheme = (
    kind: TimelineBlockKind,
  ): { bg: string; fg: string; accent: string } => {
    switch (kind) {
      case 'completedSession':
        return {
          bg: colors.successBg,
          fg: colors.successInk,
          accent: colors.successInk,
        };
      case 'missedSession':
        return {
          bg: colors.dangerBg,
          fg: colors.dangerInk,
          accent: colors.dangerInk,
        };
      case 'proposedSession':
        return {
          bg: colors.pastelAmberBg,
          fg: colors.pastelAmberFg,
          accent: colors.accent,
        };
      case 'plannedSession':
        return {
          bg: colors.pastelIndigoBg,
          fg: colors.pastelIndigoFg,
          accent: colors.primary,
        };
      case 'activity':
        return {
          bg: colors.pastelSkyBg,
          fg: colors.pastelSkyFg,
          accent: colors.pastelSkyFg,
        };
      default:
        return {
          bg: `${colors.primarySoft}88`,
          fg: colors.onPrimarySoft,
          accent: colors.outline,
        };
    }
  };

  const renderBlock = (block: TimelineBlock, idx: number) => {
    const startMin = minuteOfDayWib(block.startsAt);
    const endMin = Math.max(startMin + 15, minuteOfDayWib(block.endsAt));
    const top = ((startMin - startHour * 60) / 60) * HOUR_HEIGHT;
    const height = Math.max(24, ((endMin - startMin) / 60) * HOUR_HEIGHT);
    const theme = blockTheme(block.kind);
    const isFree = block.kind === 'freeWindow';

    if (isFree) {
      return (
        <View
          key={`free-${idx}-${startMin}`}
          pointerEvents="none"
          style={[
            styles.freeBlock,
            {
              top,
              height,
              backgroundColor: theme.bg,
              borderColor: `${colors.primary}38`,
            },
          ]}
        >
          {height >= 30 && mode === 'day' ? (
            <Text
              numberOfLines={1}
              style={[styles.freeLabel, { color: colors.inkMuted }]}
            >
              Slot luang · {block.minutes}m
            </Text>
          ) : null}
        </View>
      );
    }

    const isInteractive = Boolean(block.sessionId || block.activityId);
    const blockPhotos = block.sessionId
      ? photosBySessionId.get(block.sessionId) ?? []
      : [];
    const firstBlockPhoto = blockPhotos[0] ?? null;

    return (
      <Pressable
        key={`blk-${block.sessionId ?? block.activityId ?? idx}-${startMin}`}
        disabled={!isInteractive}
        onPress={() => {
          if (block.sessionId) {
            router.push(`/session/${block.sessionId}`);
          } else if (block.activityId) {
            router.push({
              pathname: '/time/form',
              params: { id: block.activityId, activity: '1' },
            });
          }
        }}
        accessibilityRole={isInteractive ? 'button' : 'none'}
        accessibilityLabel={`${block.label}, ${clockLabel(block.startsAt)} sampai ${clockLabel(block.endsAt)} WIB`}
        style={({ pressed }) => [
          styles.eventBlock,
          {
            top: top + 1,
            height: Math.max(22, height - 2),
            backgroundColor: theme.bg,
            borderLeftColor: theme.accent,
            borderColor: `${theme.accent}33`,
            opacity: pressed && isInteractive ? 0.8 : 1,
          },
          isInteractive && Platform.OS === 'web'
            ? ({ cursor: 'pointer' } as ViewStyle)
            : null,
        ]}
      >
        <View style={styles.eventBlockRow}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text
              numberOfLines={height >= 44 ? 2 : 1}
              style={[styles.eventTitle, { color: colors.ink }]}
            >
              {block.label}
            </Text>
            {height >= 36 ? (
              <Text
                numberOfLines={1}
                style={[styles.eventTime, { color: theme.fg }]}
              >
                {clockLabel(block.startsAt)}–{clockLabel(block.endsAt)}
              </Text>
            ) : null}
          </View>
          {firstBlockPhoto && firstBlockPhoto.imageUrl ? (
            <Pressable
              onPress={(e) => {
                e.stopPropagation();
                onSelectPhoto?.(firstBlockPhoto);
              }}
              accessibilityRole="button"
              accessibilityLabel={`Lihat foto dokumentasi ${block.label}`}
              style={styles.blockPhotoWrap}
            >
              <Image
                source={{ uri: firstBlockPhoto.imageUrl }}
                resizeMode="cover"
                style={styles.blockPhotoThumb}
              />
              {blockPhotos.length > 1 ? (
                <View style={styles.miniPhotoCount}>
                  <Text style={styles.miniPhotoCountText}>
                    +{blockPhotos.length - 1}
                  </Text>
                </View>
              ) : null}
            </Pressable>
          ) : null}
          {!usePreview &&
          block.sessionId &&
          onAddPhotoForSession &&
          mode === 'day' &&
          height >= 30 ? (
            <Pressable
              onPress={(e) => {
                e.stopPropagation();
                onAddPhotoForSession(block.sessionId!);
              }}
              accessibilityRole="button"
              accessibilityLabel={`Tambah foto dokumentasi untuk ${block.label}`}
              style={({ pressed }) => [
                styles.blockCameraBtn,
                {
                  backgroundColor: colors.surface,
                  transform: [{ scale: pressed ? 0.92 : 1 }],
                },
                Platform.OS === 'web'
                  ? ({ cursor: 'pointer' } as ViewStyle)
                  : null,
              ]}
            >
              <DesignIcon name="camera" size={13} color={colors.primary} />
            </Pressable>
          ) : null}
        </View>
      </Pressable>
    );
  };

  return (
    <PaperCard>
      {/* Header + Utilization Badge */}
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <SectionHeader
            title={usePreview ? 'Kalender pratinjau' : 'Kalender belajar'}
            subtitle={`${model.totalAllocatedMinutes} mnt terjadwal · ${model.totalAvailableMinutes} mnt kapasitas`}
          />
        </View>
        <StatusBadge
          label={
            model.totalShortfallMinutes > 0
              ? `Kurang ${model.totalShortfallMinutes}m`
              : `${Math.round(model.utilizationRatio * 100)}% terisi`
          }
          tone={model.totalShortfallMinutes > 0 ? 'warning' : 'success'}
          icon={model.totalShortfallMinutes > 0 ? 'alertCircle' : 'calendar'}
        />
      </View>

      {/* Google Calendar Toolbar: Day / Week Switcher + Period Navigator */}
      <View style={styles.toolbar}>
        <View
          style={[
            styles.modeSwitch,
            {
              backgroundColor: colors.panel,
              borderColor: colors.panelMuted,
              borderRadius: 999,
            },
          ]}
        >
          {(
            [
              { key: 'day', label: 'Hari' },
              { key: 'week', label: 'Minggu' },
              { key: 'month', label: 'Bulan' },
            ] as const
          ).map((opt) => {
            const active = mode === opt.key;
            return (
              <Pressable
                key={opt.key}
                onPress={() => setMode(opt.key)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={[
                  styles.modeBtn,
                  { borderRadius: 999 },
                  active && { backgroundColor: colors.accent },
                  Platform.OS === 'web'
                    ? ({ cursor: 'pointer' } as ViewStyle)
                    : null,
                ]}
              >
                <Text
                  style={[
                    styles.modeText,
                    {
                      color: active
                        ? colors.onAccent
                        : 'rgba(255, 255, 255, 0.78)',
                      fontWeight: active ? '800' : '600',
                    },
                  ]}
                >
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.navControls}>
          <Pressable
            onPress={() => {
              setSelectedIndex(0);
              setWeekPage(0);
              setMonthOffset(0);
            }}
            accessibilityRole="button"
            accessibilityLabel="Ke hari ini"
            style={[
              styles.todayBtn,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
              Platform.OS === 'web'
                ? ({ cursor: 'pointer' } as ViewStyle)
                : null,
            ]}
          >
            <Text style={[styles.todayText, { color: colors.ink }]}>
              Hari ini
            </Text>
          </Pressable>
          {mode === 'week' || mode === 'month' ? (
            <View style={{ flexDirection: 'row', gap: 4 }}>
              <Pressable
                onPress={() =>
                  mode === 'week'
                    ? setWeekPage(0)
                    : setMonthOffset((m) => m - 1)
                }
                disabled={mode === 'week' && weekPage === 0}
                accessibilityRole="button"
                accessibilityLabel={mode === 'week' ? 'Minggu 1' : 'Bulan sebelumnya'}
                style={[
                  styles.arrowBtn,
                  {
                    backgroundColor: colors.surfaceMuted,
                    borderColor: colors.border,
                    opacity: mode === 'week' && weekPage === 0 ? 0.4 : 1,
                  },
                  Platform.OS === 'web'
                    ? ({ cursor: 'pointer' } as ViewStyle)
                    : null,
                ]}
              >
                <DesignIcon
                  name="chevronLeft"
                  size={16}
                  color={colors.inkSecondary}
                />
              </Pressable>
              <Pressable
                onPress={() =>
                  mode === 'week'
                    ? setWeekPage(1)
                    : setMonthOffset((m) => m + 1)
                }
                disabled={mode === 'week' && weekPage === 1}
                accessibilityRole="button"
                accessibilityLabel={mode === 'week' ? 'Minggu 2' : 'Bulan berikutnya'}
                style={[
                  styles.arrowBtn,
                  {
                    backgroundColor: colors.surfaceMuted,
                    borderColor: colors.border,
                    opacity: mode === 'week' && weekPage === 1 ? 0.4 : 1,
                  },
                  Platform.OS === 'web'
                    ? ({ cursor: 'pointer' } as ViewStyle)
                    : null,
                ]}
              >
                <DesignIcon
                  name="chevronRight"
                  size={16}
                  color={colors.inkSecondary}
                />
              </Pressable>
            </View>
          ) : null}
        </View>
      </View>

      {/* Day Picker Strip (for Day mode) */}
      {mode === 'day' ? (
        <ScrollView
          ref={stripRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 6, paddingBottom: 12 }}
        >
          {model.days.map((day, idx) => {
            const p = toWibParts(day.dateUtc);
            const isSelected = idx === safeIndex;
            const isToday = day.dateKey === todayKey;
            const dayPhotos = photosByDateKey.get(day.dateKey) ?? [];
            const firstDayPhoto = dayPhotos[0] ?? null;
            return (
              <Pressable
                key={day.dateKey}
                onPress={() => setSelectedIndex(idx)}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                style={[
                  styles.dayPill,
                  {
                    backgroundColor: isSelected
                      ? colors.primary
                      : colors.surfaceMuted,
                    borderColor: isSelected
                      ? colors.primary
                      : isToday
                        ? colors.focus
                        : colors.border,
                  },
                  Platform.OS === 'web'
                    ? ({ cursor: 'pointer' } as ViewStyle)
                    : null,
                ]}
              >
                <Text
                  style={[
                    styles.dayPillWeek,
                    { color: isSelected ? colors.onPrimary : colors.inkMuted },
                  ]}
                >
                  {WEEKDAYS_SHORT_ID[p.weekday - 1]}
                </Text>
                <Text
                  style={[
                    styles.dayPillNum,
                    { color: isSelected ? colors.onPrimary : colors.ink },
                  ]}
                >
                  {p.day}
                </Text>
                {firstDayPhoto && firstDayPhoto.imageUrl ? (
                  <Image
                    source={{ uri: firstDayPhoto.imageUrl }}
                    resizeMode="cover"
                    style={styles.dayPillPhoto}
                  />
                ) : (
                  <View
                    style={[
                      styles.dayDot,
                      {
                        backgroundColor:
                          day.deadlines.length > 0
                            ? colors.pastelAmberFg
                            : day.sessionCount > 0
                              ? isSelected
                                ? colors.onPrimary
                                : colors.primary
                              : 'transparent',
                      },
                    ]}
                  />
                )}
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      {/* Google Calendar Month View OR Day/Week Time-Grid */}
      {mode === 'month' ? (
        <View>
          <View style={styles.monthHeaderRow}>
            <Text style={[uiTextStyles.titleMedium, { color: colors.ink }]}>
              {monthModel.title}
            </Text>
            <Text style={[uiTextStyles.bodySmall, { color: colors.inkMuted }]}>
              Ketuk tanggal untuk lihat jam
            </Text>
          </View>

          <View
            style={[
              styles.monthGrid,
              { borderColor: colors.border },
            ]}
          >
            {/* Weekday Names */}
            <View
              style={[
                styles.monthWeekHeader,
                {
                  backgroundColor: colors.surfaceMuted,
                  borderBottomColor: colors.border,
                },
              ]}
            >
              {WEEKDAYS_SHORT_ID.map((w) => (
                <View key={w} style={styles.monthWeekCell}>
                  <Text style={[styles.calWeekday, { color: colors.inkMuted }]}>
                    {w}
                  </Text>
                </View>
              ))}
            </View>

            {/* Weeks Rows */}
            {monthModel.weeks.map((week, wIdx) => (
              <View
                key={`wk-${wIdx}`}
                style={[
                  styles.monthRow,
                  wIdx < monthModel.weeks.length - 1 && {
                    borderBottomWidth: 1,
                    borderBottomColor: colors.border,
                  },
                ]}
              >
                {week.map((cell, cIdx) => {
                  const isToday = cell.dateKey === todayKey;
                  const isSelected =
                    cell.horizonIndex !== null &&
                    cell.horizonIndex === safeIndex;
                  const items =
                    cell.summary?.blocks.filter(
                      (b) => b.kind !== 'freeWindow',
                    ) ?? [];
                  const studyCount = items.filter((b) => b.kind !== 'activity').length;
                  const activityCount = items.length - studyCount;
                  const mobilePillLabel =
                    studyCount > 0 && activityCount === 0
                      ? `${studyCount} sesi`
                      : activityCount > 0 && studyCount === 0
                        ? `${activityCount} keg.`
                        : `${items.length} agenda`;
                  const deadlines = cell.summary?.deadlines ?? [];
                  const inHorizon = cell.horizonIndex !== null;
                  const cellPhotos = photosByDateKey.get(cell.dateKey) ?? [];
                  const firstCellPhoto = cellPhotos[0] ?? null;

                  return (
                    <Pressable
                      key={cell.dateKey}
                      disabled={!inHorizon && !firstCellPhoto}
                      onPress={() => {
                        if (cell.horizonIndex !== null) {
                          setSelectedIndex(cell.horizonIndex);
                          setMode('day');
                        } else if (firstCellPhoto) {
                          onSelectPhoto?.(firstCellPhoto);
                        }
                      }}
                      accessibilityRole={
                        inHorizon || firstCellPhoto ? 'button' : 'none'
                      }
                      accessibilityLabel={
                        inHorizon
                          ? `Tanggal ${cell.dayNum}, ${studyCount} sesi, ${activityCount} kegiatan${cellPhotos.length > 0 ? `, ${cellPhotos.length} foto dokumentasi` : ''}`
                          : `Tanggal ${cell.dayNum}`
                      }
                      style={[
                        styles.monthCell,
                        {
                          minHeight: isDesktop ? 96 : 68,
                          backgroundColor: isSelected
                            ? `${colors.primarySoft}66`
                            : inHorizon
                              ? colors.surface
                              : `${colors.surfaceMuted}55`,
                          borderLeftWidth: cIdx > 0 ? 1 : 0,
                          borderLeftColor: colors.border,
                        },
                        (inHorizon || firstCellPhoto) && Platform.OS === 'web'
                          ? ({ cursor: 'pointer' } as ViewStyle)
                          : null,
                      ]}
                    >
                      <View style={styles.monthCellTopRow}>
                        {firstCellPhoto && firstCellPhoto.imageUrl ? (
                          <Pressable
                            onPress={(e) => {
                              e.stopPropagation();
                              onSelectPhoto?.(firstCellPhoto);
                            }}
                            accessibilityRole="button"
                            accessibilityLabel={`Lihat foto tanggal ${cell.dayNum}`}
                            style={[
                              styles.monthPinnedPhotoWrap,
                              {
                                width: isDesktop ? 30 : 22,
                                height: isDesktop ? 30 : 22,
                              },
                            ]}
                          >
                            <Image
                              source={{ uri: firstCellPhoto.imageUrl }}
                              resizeMode="cover"
                              style={styles.monthPinnedPhoto}
                            />
                            {cellPhotos.length > 1 ? (
                              <View style={styles.miniPhotoCount}>
                                <Text style={styles.miniPhotoCountText}>
                                  +{cellPhotos.length - 1}
                                </Text>
                              </View>
                            ) : null}
                          </Pressable>
                        ) : (
                          <View />
                        )}
                        <View
                          style={[
                            styles.monthDayBadge,
                            isToday && { backgroundColor: colors.primary },
                          ]}
                        >
                          <Text
                            style={[
                              styles.monthDayNum,
                              {
                                color: isToday
                                  ? colors.onPrimary
                                  : cell.inCurrentMonth
                                    ? colors.ink
                                    : colors.inkMuted,
                                opacity: cell.inCurrentMonth ? 1 : 0.45,
                              },
                            ]}
                          >
                            {cell.dayNum}
                          </Text>
                        </View>
                      </View>

                      {deadlines.slice(0, 1).map((t) => (
                        <View
                          key={t.id}
                          style={[
                            styles.monthEventPill,
                            { backgroundColor: colors.warningBg },
                          ]}
                        >
                          <Text
                            numberOfLines={1}
                            style={[
                              styles.monthEventText,
                              { color: colors.warningInk },
                            ]}
                          >
                            {isDesktop ? `DL: ${t.title}` : 'Tenggat'}
                          </Text>
                        </View>
                      ))}

                      {items.slice(0, isDesktop ? 2 : 1).map((b, bIdx) => {
                        const theme = blockTheme(b.kind);
                        return (
                          <View
                            key={`${b.startsAt.toISOString()}-${bIdx}`}
                            style={[
                              styles.monthEventPill,
                              {
                                backgroundColor: theme.bg,
                                borderLeftWidth: 2,
                                borderLeftColor: theme.accent,
                              },
                            ]}
                          >
                            <Text
                              numberOfLines={1}
                              style={[
                                styles.monthEventText,
                                { color: theme.fg },
                              ]}
                            >
                              {isDesktop
                                ? `${clockLabel(b.startsAt)} ${b.label}`
                                : mobilePillLabel}
                            </Text>
                          </View>
                        );
                      })}
                      {isDesktop && items.length > 2 ? (
                        <Text
                          style={[
                            styles.monthMoreText,
                            { color: colors.inkMuted },
                          ]}
                        >
                          +{items.length - 2} lagi
                        </Text>
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </View>
        </View>
      ) : (
        <ScrollView
          horizontal={mode === 'week' && !isDesktop}
          showsHorizontalScrollIndicator={Platform.OS === 'web'}
        >
        <View
          style={{
            minWidth: mode === 'week' && !isDesktop ? 640 : '100%',
            flex: 1,
          }}
        >
          {/* Sticky Day Column Headers + All-Day Deadline Pills */}
          <View
            style={[
              styles.calHeaderRow,
              { borderBottomColor: colors.border },
            ]}
          >
            <View style={{ width: TIME_GUTTER_WIDTH, alignItems: 'center' }}>
              <Text style={[styles.tzLabel, { color: colors.inkMuted }]}>
                WIB
              </Text>
            </View>
            {visibleDays.map((day) => {
              const p = toWibParts(day.dateUtc);
              const isToday = day.dateKey === todayKey;
              const colPhotos = photosByDateKey.get(day.dateKey) ?? [];
              const firstColPhoto = colPhotos[0] ?? null;
              return (
                <Pressable
                  key={day.dateKey}
                  onPress={() => {
                    const idx = model.days.findIndex(
                      (d) => d.dateKey === day.dateKey,
                    );
                    if (idx >= 0) {
                      setSelectedIndex(idx);
                      if (mode === 'week') setMode('day');
                    }
                  }}
                  style={[
                    styles.calDayHeader,
                    { borderLeftColor: colors.border },
                  ]}
                >
                  <Text
                    style={[
                      styles.calWeekday,
                      { color: isToday ? colors.primary : colors.inkMuted },
                    ]}
                  >
                    {mode === 'day'
                      ? fullShortDayLabel(day.dateUtc)
                      : WEEKDAYS_SHORT_ID[p.weekday - 1]}
                  </Text>
                  <View style={styles.calDateRow}>
                    <View
                      style={[
                        styles.calDateBadge,
                        isToday && { backgroundColor: colors.primary },
                      ]}
                    >
                      <Text
                        style={[
                          styles.calDateNum,
                          { color: isToday ? colors.onPrimary : colors.ink },
                        ]}
                      >
                        {p.day}
                      </Text>
                    </View>
                    {firstColPhoto && firstColPhoto.imageUrl ? (
                      <Pressable
                        onPress={(e) => {
                          e.stopPropagation();
                          onSelectPhoto?.(firstColPhoto);
                        }}
                        accessibilityRole="button"
                        accessibilityLabel={`Foto dokumentasi tanggal ${p.day}`}
                        style={styles.headerPinnedPhotoWrap}
                      >
                        <Image
                          source={{ uri: firstColPhoto.imageUrl }}
                          resizeMode="cover"
                          style={styles.headerPinnedPhoto}
                        />
                        {colPhotos.length > 1 ? (
                          <View style={styles.miniPhotoCount}>
                            <Text style={styles.miniPhotoCountText}>
                              +{colPhotos.length - 1}
                            </Text>
                          </View>
                        ) : null}
                      </Pressable>
                    ) : null}
                  </View>
                  {day.deadlines.slice(0, 2).map((t) => (
                    <View
                      key={t.id}
                      style={[
                        styles.deadlinePill,
                        { backgroundColor: colors.warningBg },
                      ]}
                    >
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.deadlinePillText,
                          { color: colors.warningInk },
                        ]}
                      >
                        {t.title}
                      </Text>
                    </View>
                  ))}
                </Pressable>
              );
            })}
          </View>

          {/* Time Grid Body */}
          <View style={[styles.calBody, { height: gridHeight + 16 }]}>
            {/* Left Time Gutter */}
            <View style={{ width: TIME_GUTTER_WIDTH }}>
              {hours.map((h, i) => (
                <View
                  key={h}
                  style={{
                    position: 'absolute',
                    top: i * HOUR_HEIGHT - 7,
                    left: 0,
                    right: 6,
                    alignItems: 'flex-end',
                  }}
                >
                  <Text style={[styles.hourLabel, { color: colors.inkMuted }]}>
                    {String(h).padStart(2, '0')}:00
                  </Text>
                </View>
              ))}
            </View>

            {/* Day Columns */}
            <View style={styles.columnsWrap}>
              {/* Horizontal Hour Lines */}
              {hours.map((h, i) => (
                <View
                  key={`line-${h}`}
                  pointerEvents="none"
                  style={[
                    styles.hourLine,
                    {
                      top: i * HOUR_HEIGHT,
                      backgroundColor: colors.border,
                    },
                  ]}
                />
              ))}

              {visibleDays.map((day) => {
                const isToday = day.dateKey === todayKey;
                const showNowLine =
                  isToday &&
                  nowMinute >= startHour * 60 &&
                  nowMinute <= endHour * 60;
                const nowTop =
                  ((nowMinute - startHour * 60) / 60) * HOUR_HEIGHT;

                return (
                  <View
                    key={day.dateKey}
                    style={[
                      styles.dayColumn,
                      {
                        height: gridHeight,
                        borderLeftColor: colors.border,
                      },
                    ]}
                  >
                    {/* Free Windows first, then Session Events on top */}
                    {day.blocks
                      .filter((b) => b.kind === 'freeWindow')
                      .map((b, i) => renderBlock(b, i))}
                    {day.blocks
                      .filter((b) => b.kind !== 'freeWindow')
                      .map((b, i) => renderBlock(b, i))}

                    {showNowLine ? (
                      <View
                        pointerEvents="none"
                        style={[
                          styles.nowLineWrap,
                          { top: nowTop },
                        ]}
                      >
                        <View
                          style={[
                            styles.nowDot,
                            { backgroundColor: colors.dangerInk },
                          ]}
                        />
                        <View
                          style={[
                            styles.nowLine,
                            { backgroundColor: colors.dangerInk },
                          ]}
                        />
                      </View>
                    ) : null}
                  </View>
                );
              })}
            </View>
          </View>
        </View>
      </ScrollView>
      )}

      {/* Pinned Documentation Strip for Selected Day */}
      {!usePreview && (onAddPhotoForDate || photos.length > 0) && selectedDay ? (
        <View
          style={[
            styles.dayDocStrip,
            {
              backgroundColor: colors.surfaceMuted,
              borderColor: colors.border,
            },
          ]}
        >
          <View style={styles.dayDocHeader}>
            <View style={{ flex: 1 }}>
              <Text
                style={[
                  uiTextStyles.bodySmall,
                  { color: colors.ink, fontWeight: '700' },
                ]}
              >
                Dokumentasi {fullShortDayLabel(selectedDay.dateUtc)}
              </Text>
              <Text
                style={[
                  uiTextStyles.bodySmall,
                  { color: colors.inkSecondary, fontSize: 11 },
                ]}
              >
                {(photosByDateKey.get(selectedDay.dateKey)?.length ?? 0) > 0
                  ? `${photosByDateKey.get(selectedDay.dateKey)?.length} foto tertempel pada tanggal ini`
                  : 'Belum ada foto tertempel di tanggal ini.'}
              </Text>
            </View>
            {onAddPhotoForDate ? (
              <Pressable
                onPress={() => onAddPhotoForDate(selectedDay.dateUtc)}
                accessibilityRole="button"
                accessibilityLabel="Tambah foto dokumentasi untuk tanggal ini"
                style={({ pressed }) => [
                  styles.dayDocAddBtn,
                  {
                    backgroundColor: colors.accent,
                    transform: [{ scale: pressed ? 0.95 : 1 }],
                  },
                  Platform.OS === 'web'
                    ? ({ cursor: 'pointer' } as ViewStyle)
                    : null,
                ]}
              >
                <DesignIcon name="camera" size={14} color={colors.onAccent} />
                <Text
                  style={[styles.dayDocAddText, { color: colors.onAccent }]}
                >
                  Tambah foto
                </Text>
              </Pressable>
            ) : null}
          </View>

          {(photosByDateKey.get(selectedDay.dateKey)?.length ?? 0) > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.dayDocThumbsRow}
            >
              {(photosByDateKey.get(selectedDay.dateKey) ?? []).map((p) => (
                <Pressable
                  key={p.id}
                  onPress={() => onSelectPhoto?.(p)}
                  accessibilityRole="button"
                  accessibilityLabel={p.caption || p.taskTitle || 'Lihat foto'}
                  style={({ pressed }) => [
                    styles.dayDocThumbCard,
                    { transform: [{ scale: pressed ? 0.95 : 1 }] },
                    Platform.OS === 'web'
                      ? ({ cursor: 'pointer' } as ViewStyle)
                      : null,
                  ]}
                >
                  <Image
                    source={{ uri: p.imageUrl }}
                    resizeMode="cover"
                    style={styles.dayDocThumbImg}
                  />
                  {p.taskTitle ? (
                    <View style={styles.dayDocThumbLabel}>
                      <Text
                        numberOfLines={1}
                        style={styles.dayDocThumbLabelText}
                      >
                        {p.taskTitle}
                      </Text>
                    </View>
                  ) : null}
                </Pressable>
              ))}
            </ScrollView>
          ) : null}
        </View>
      ) : null}

      {/* Legend */}
      <View style={styles.legendRow}>
        <LegendDot color={colors.primary} label="Terjadwal" />
        <LegendDot color={colors.successInk} label="Selesai" />
        <LegendDot color={colors.warningInk} label="Kegiatan & Tenggat" />
        <LegendDot
          color={colors.primarySoft}
          borderColor={colors.outline}
          label="Slot luang"
        />
      </View>
    </PaperCard>
  );
}

function LegendDot({
  color,
  borderColor,
  label,
}: {
  color: string;
  borderColor?: string;
  label: string;
}) {
  const { colors } = useAppTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <View
        style={{
          width: 10,
          height: 10,
          borderRadius: 5,
          backgroundColor: color,
          borderWidth: borderColor ? 1 : 0,
          borderColor,
          marginRight: 6,
        }}
      />
      <Text style={[uiTextStyles.bodySmall, { color: colors.inkSecondary }]}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    gap: 8,
  },
  modeSwitch: {
    flexDirection: 'row',
    borderRadius: 11,
    borderWidth: 1,
    padding: 3,
    gap: 2,
  },
  modeBtn: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 8,
  },
  modeText: {
    fontFamily: AppFonts.sans,
    fontSize: 12.5,
    fontWeight: '700',
  },
  navControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  todayBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 9,
    borderWidth: 1,
  },
  todayText: {
    fontFamily: AppFonts.sans,
    fontSize: 12,
    fontWeight: '600',
  },
  arrowBtn: {
    width: 30,
    height: 30,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayPill: {
    width: 48,
    paddingVertical: 8,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    gap: 2,
  },
  dayPillWeek: {
    fontFamily: AppFonts.sans,
    fontSize: 10.5,
    fontWeight: '700',
  },
  dayPillNum: {
    fontFamily: AppFonts.mono,
    fontSize: 15,
    fontWeight: '700',
  },
  dayDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    marginTop: 2,
  },
  calHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingBottom: 8,
    borderBottomWidth: 1,
  },
  tzLabel: {
    fontFamily: AppFonts.mono,
    fontSize: 10,
    fontWeight: '600',
  },
  calDayHeader: {
    flex: 1,
    alignItems: 'center',
    borderLeftWidth: 1,
    paddingHorizontal: 4,
    gap: 3,
  },
  calWeekday: {
    fontFamily: AppFonts.sans,
    fontSize: 11,
    fontWeight: '700',
  },
  calDateBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calDateNum: {
    fontFamily: AppFonts.mono,
    fontSize: 13,
    fontWeight: '700',
  },
  deadlinePill: {
    width: '100%',
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  deadlinePillText: {
    fontFamily: AppFonts.sans,
    fontSize: 10,
    fontWeight: '700',
    textAlign: 'center',
  },
  calBody: {
    flexDirection: 'row',
    paddingTop: 8,
  },
  hourLabel: {
    fontFamily: AppFonts.mono,
    fontSize: 10.5,
  },
  columnsWrap: {
    flex: 1,
    flexDirection: 'row',
    position: 'relative',
  },
  hourLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
  },
  dayColumn: {
    flex: 1,
    borderLeftWidth: 1,
    position: 'relative',
  },
  freeBlock: {
    position: 'absolute',
    left: 2,
    right: 2,
    borderRadius: 8,
    borderWidth: 1,
    borderStyle: 'dashed',
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  freeLabel: {
    fontFamily: AppFonts.mono,
    fontSize: 10,
  },
  eventBlock: {
    position: 'absolute',
    left: 3,
    right: 3,
    borderRadius: 9,
    borderWidth: 1,
    borderLeftWidth: 3.5,
    paddingHorizontal: 7,
    paddingVertical: 4,
    overflow: 'hidden',
  },
  eventTitle: {
    fontFamily: AppFonts.sans,
    fontSize: 11.5,
    lineHeight: 14,
    fontWeight: '700',
  },
  eventTime: {
    fontFamily: AppFonts.mono,
    fontSize: 10,
    marginTop: 2,
  },
  nowLineWrap: {
    position: 'absolute',
    left: -4,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 10,
  },
  nowDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  nowLine: {
    flex: 1,
    height: 2,
  },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 12,
  },
  monthHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  monthGrid: {
    borderWidth: 1,
    borderRadius: 14,
    overflow: 'hidden',
  },
  monthWeekHeader: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    paddingVertical: 6,
  },
  monthWeekCell: {
    flex: 1,
    alignItems: 'center',
  },
  monthRow: {
    flexDirection: 'row',
  },
  monthCell: {
    flex: 1,
    padding: 4,
    gap: 3,
    minWidth: 0,
  },
  monthDayBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-end',
  },
  monthDayNum: {
    fontFamily: AppFonts.mono,
    fontSize: 11,
    fontWeight: '700',
  },
  monthEventPill: {
    borderRadius: 5,
    paddingHorizontal: 4,
    paddingVertical: 2,
  },
  monthEventText: {
    fontFamily: AppFonts.sans,
    fontSize: 9.5,
    fontWeight: '700',
  },
  monthMoreText: {
    fontFamily: AppFonts.mono,
    fontSize: 9.5,
    paddingLeft: 2,
  },
  eventBlockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  blockPhotoWrap: {
    width: 26,
    height: 26,
    borderRadius: 6,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  blockPhotoThumb: {
    width: '100%',
    height: '100%',
  },
  blockCameraBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayPillPhoto: {
    width: 16,
    height: 16,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: '#FFFFFF',
  },
  monthCellTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 2,
  },
  monthPinnedPhotoWrap: {
    borderRadius: 6,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    shadowColor: '#131229',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.16,
    shadowRadius: 4,
    elevation: 2,
  },
  monthPinnedPhoto: {
    width: '100%',
    height: '100%',
  },
  calDateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  headerPinnedPhotoWrap: {
    width: 22,
    height: 22,
    borderRadius: 6,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  headerPinnedPhoto: {
    width: '100%',
    height: '100%',
  },
  miniPhotoCount: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(19, 18, 41, 0.85)',
    paddingHorizontal: 3,
    paddingVertical: 1,
    borderTopLeftRadius: 4,
  },
  miniPhotoCountText: {
    fontFamily: AppFonts.mono,
    fontSize: 8,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  dayDocStrip: {
    marginTop: 12,
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  dayDocHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  dayDocAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
  },
  dayDocAddText: {
    fontFamily: AppFonts.sans,
    fontSize: 12,
    fontWeight: '800',
  },
  dayDocThumbsRow: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 2,
  },
  dayDocThumbCard: {
    width: 68,
    height: 68,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  dayDocThumbImg: {
    width: '100%',
    height: '100%',
  },
  dayDocThumbLabel: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(19, 18, 41, 0.78)',
    paddingHorizontal: 4,
    paddingVertical: 2,
  },
  dayDocThumbLabelText: {
    fontFamily: AppFonts.sans,
    fontSize: 9,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
