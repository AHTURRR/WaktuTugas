import React, { useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, Text, View, ViewStyle } from 'react-native';
import { useRouter } from 'expo-router';
import { DesignIcon } from './DesignIcon';
import { Divider, PaperCard, SectionHeader, StatusBadge, uiTextStyles } from './ui';
import {
  TimelineBlockKind,
  buildScheduleTimeline,
} from '../planner/scheduleVisualizer';
import {
  WEEKDAYS_SHORT_ID,
  clockLabel,
  fullShortDayLabel,
  toWibParts,
} from '../planner/time';
import { usePlanner } from '../state/PlannerContext';
import { useAppTheme } from '../theme/ThemeContext';
import { AppLayout } from '../theme/tokens';

export function ScheduleVisualizerCard({
  usePreview = false,
}: {
  usePreview?: boolean;
}) {
  const planner = usePlanner();
  const router = useRouter();
  const { colors } = useAppTheme();
  const [selectedIndex, setSelectedIndex] = useState(0);
  const stripRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const stripOffsetRef = useRef(0);

  const scrollStripBy = (delta: number) => {
    const next = Math.max(0, stripOffsetRef.current + delta);
    stripOffsetRef.current = next;
    stripRef.current?.scrollTo({ x: next, animated: true });
  };

  const model = buildScheduleTimeline({
    snapshot: planner.snapshot,
    now: planner.now,
    preview: usePreview ? planner.preview : null,
  });

  const safeIndex = Math.min(model.days.length - 1, Math.max(0, selectedIndex));
  const selectedDay = model.days[safeIndex];
  const sessionBlocks = selectedDay.blocks.filter(
    (b) => b.kind !== 'freeWindow',
  );
  const freeBlocks = selectedDay.blocks.filter((b) => b.kind === 'freeWindow');

  const kindColor = (kind: TimelineBlockKind): [string, string] => {
    switch (kind) {
      case 'completedSession':
        return [colors.successBg, colors.successInk];
      case 'missedSession':
        return [colors.dangerBg, colors.dangerInk];
      case 'proposedSession':
        return [colors.primarySoft, colors.onPrimarySoft];
      default:
        return [colors.infoBg, colors.infoInk];
    }
  };

  return (
    <PaperCard>
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          gap: 8,
        }}
      >
        <View style={{ flex: 1 }}>
          <SectionHeader
            title={
              usePreview
                ? 'Visualisasi pratinjau 14 hari'
                : 'Visualisasi jadwal 14 hari'
            }
            subtitle={`Alokasi ${model.totalAllocatedMinutes} mnt dari ${model.totalAvailableMinutes} mnt kapasitas bersih.`}
          />
        </View>
        <StatusBadge
          label={
            model.totalShortfallMinutes > 0
              ? `Kurang ${model.totalShortfallMinutes} mnt`
              : `${Math.round(model.utilizationRatio * 100)}% terisi`
          }
          tone={model.totalShortfallMinutes > 0 ? 'warning' : 'info'}
          icon={model.totalShortfallMinutes > 0 ? 'alertCircle' : 'calendar'}
        />
      </View>

      <View
        style={{
          height: 10,
          borderRadius: 999,
          backgroundColor: colors.surfaceMuted,
          borderWidth: 1,
          borderColor: colors.border,
          overflow: 'hidden',
        }}
      >
        <View
          style={{
            height: '100%',
            width: `${Math.round(model.utilizationRatio * 100)}%`,
            backgroundColor:
              model.totalShortfallMinutes > 0
                ? colors.warningInk
                : colors.primary,
            borderRadius: 999,
          }}
        />
      </View>

      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          gap: 12,
          marginTop: 8,
          marginBottom: AppLayout.space16,
        }}
      >
        <LegendDot
          color={colors.primary}
          label={`Terjadwal (${model.totalAllocatedMinutes} mnt)`}
        />
        <LegendDot
          color={colors.surfaceMuted}
          borderColor={colors.outline}
          label={`Sisa luang (${model.totalFreeRemainingMinutes} mnt)`}
        />
        {model.totalShortfallMinutes > 0 ? (
          <LegendDot
            color={colors.warningInk}
            label={`Kurang (${model.totalShortfallMinutes} mnt)`}
          />
        ) : null}
      </View>

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 8,
        }}
      >
        <Text style={[uiTextStyles.bodySmall, { color: colors.inkMuted }]}>
          Pilih hari (14 hari ke depan)
        </Text>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          <Pressable
            onPress={() => scrollStripBy(-220)}
            accessibilityRole="button"
            accessibilityLabel="Geser kalender ke kiri"
            style={({ pressed }) => [
              {
                width: 28,
                height: 28,
                borderRadius: 8,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: pressed ? colors.primarySoft : colors.surfaceMuted,
                borderWidth: 1,
                borderColor: colors.border,
              },
              Platform.OS === 'web' ? ({ cursor: 'pointer' } as ViewStyle) : null,
            ]}
          >
            <DesignIcon name="chevronLeft" size={16} color={colors.inkSecondary} />
          </Pressable>
          <Pressable
            onPress={() => scrollStripBy(220)}
            accessibilityRole="button"
            accessibilityLabel="Geser kalender ke kanan"
            style={({ pressed }) => [
              {
                width: 28,
                height: 28,
                borderRadius: 8,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: pressed ? colors.primarySoft : colors.surfaceMuted,
                borderWidth: 1,
                borderColor: colors.border,
              },
              Platform.OS === 'web' ? ({ cursor: 'pointer' } as ViewStyle) : null,
            ]}
          >
            <DesignIcon name="chevronRight" size={16} color={colors.inkSecondary} />
          </Pressable>
        </View>
      </View>

      <ScrollView
        ref={stripRef}
        horizontal
        onScroll={(e) => {
          stripOffsetRef.current = e.nativeEvent.contentOffset.x;
        }}
        scrollEventThrottle={32}
        showsHorizontalScrollIndicator={Platform.OS === 'web'}
        contentContainerStyle={{ gap: 8, paddingVertical: 2, paddingBottom: 6 }}
      >
        {model.days.map((day, idx) => {
          const p = toWibParts(day.dateUtc);
          const isSelected = idx === safeIndex;
          const barHeight = Math.max(
            day.allocatedMinutes > 0 ? 6 : 0,
            Math.round(day.utilizationRatio * 34),
          );
          return (
            <Pressable
              key={day.dateKey}
              onPress={() => setSelectedIndex(idx)}
              style={{
                width: 52,
                paddingVertical: 8,
                paddingHorizontal: 6,
                borderRadius: 14,
                alignItems: 'center',
                backgroundColor: isSelected
                  ? colors.primarySoft
                  : colors.surfaceMuted,
                borderWidth: isSelected ? 1.5 : 1,
                borderColor: isSelected ? colors.primary : colors.border,
              }}
            >
              <Text
                style={[
                  uiTextStyles.bodySmall,
                  {
                    color: isSelected ? colors.primary : colors.inkSecondary,
                    fontWeight: '700',
                  },
                ]}
              >
                {WEEKDAYS_SHORT_ID[p.weekday - 1]}
              </Text>
              <Text
                style={[
                  uiTextStyles.titleMedium,
                  { color: isSelected ? colors.primary : colors.ink },
                ]}
              >
                {p.day}
              </Text>
              <View
                style={{
                  width: 10,
                  height: 36,
                  borderRadius: 999,
                  backgroundColor: colors.canvas,
                  justifyContent: 'flex-end',
                  overflow: 'hidden',
                  marginTop: 6,
                }}
              >
                <View
                  style={{
                    width: '100%',
                    height: barHeight,
                    backgroundColor: colors.primary,
                    borderRadius: 999,
                  }}
                />
              </View>
              <View
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: 3,
                  marginTop: 5,
                  backgroundColor:
                    day.deadlines.length > 0
                      ? colors.warningInk
                      : 'transparent',
                }}
              />
            </Pressable>
          );
        })}
      </ScrollView>

      <Divider />

      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 8,
        }}
      >
        <Text style={[uiTextStyles.titleMedium, { color: colors.ink }]}>
          {fullShortDayLabel(selectedDay.dateUtc)}
        </Text>
        <Text style={[uiTextStyles.mono, { color: colors.inkSecondary }]}>
          {selectedDay.allocatedMinutes}/{selectedDay.availableMinutes} mnt
        </Text>
      </View>

      {selectedDay.deadlines.map((task) => (
        <View
          key={task.id}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            backgroundColor: colors.warningBg,
            borderRadius: 10,
            paddingHorizontal: 10,
            paddingVertical: 8,
            marginBottom: 8,
          }}
        >
          <DesignIcon name="alertCircle" size={15} color={colors.warningInk} />
          <Text
            style={[
              uiTextStyles.bodySmall,
              {
                color: colors.warningInk,
                fontWeight: '700',
                marginLeft: 8,
                flex: 1,
              },
            ]}
          >
            Tenggat · {task.title} ({clockLabel(task.deadlineAt)} WIB)
          </Text>
        </View>
      ))}

      {sessionBlocks.length === 0 && freeBlocks.length === 0 ? (
        <Text style={[uiTextStyles.bodySmall, { color: colors.inkSecondary }]}>
          Tidak ada rentang waktu belajar atau sesi pada hari ini.
        </Text>
      ) : (
        <>
          {sessionBlocks.map((block, i) => {
            const [bg, fg] = kindColor(block.kind);
            return (
              <Pressable
                key={`${block.startsAt.toISOString()}-${i}`}
                disabled={!block.sessionId}
                onPress={() => {
                  if (block.sessionId) {
                    router.push(`/session/${block.sessionId}`);
                  }
                }}
                style={{
                  backgroundColor: bg,
                  borderRadius: 12,
                  padding: 10,
                  marginBottom: 8,
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <View style={{ flex: 1, marginRight: 8 }}>
                  <Text
                    style={[
                      uiTextStyles.mono,
                      { color: fg, fontSize: 12 },
                    ]}
                  >
                    {clockLabel(block.startsAt)}–{clockLabel(block.endsAt)} WIB
                  </Text>
                  <Text
                    style={[
                      uiTextStyles.bodyMedium,
                      { color: colors.ink, fontWeight: '700', marginTop: 2 },
                    ]}
                  >
                    {block.label}
                  </Text>
                </View>
                <Text
                  style={[
                    uiTextStyles.bodySmall,
                    { color: fg, fontWeight: '700' },
                  ]}
                >
                  {block.minutes} mnt
                </Text>
              </Pressable>
            );
          })}
          {freeBlocks.length > 0 ? (
            <Text
              style={[
                uiTextStyles.bodySmall,
                { color: colors.inkSecondary, marginTop: 4 },
              ]}
            >
              Slot luang bersih:{' '}
              {freeBlocks
                .map((b) => `${clockLabel(b.startsAt)}–${clockLabel(b.endsAt)}`)
                .join(', ')}{' '}
              WIB
            </Text>
          ) : null}
        </>
      )}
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
