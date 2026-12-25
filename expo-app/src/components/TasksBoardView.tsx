import React from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { DesignIcon } from './DesignIcon';
import { useIsDesktopWeb } from './ui';
import { Task } from '../planner/models';
import { computeChecklistStats, parseNoteBlocks } from '../planner/noteBlocks';
import { dateLabel } from '../planner/time';
import { useAppTheme } from '../theme/ThemeContext';
import { AppFonts } from '../theme/tokens';

interface TasksBoardViewProps {
  overdue: readonly Task[];
  today: readonly Task[];
  upcoming: readonly Task[];
  completed: readonly Task[];
  locked?: boolean;
  onOpenTask: (taskId: string) => void;
  onToggleComplete: (task: Task) => void;
}

interface BoardColumnDef {
  key: 'urgent' | 'upcoming' | 'completed';
  title: string;
  accent: string;
  badgeBg: string;
  badgeFg: string;
  items: readonly Task[];
}

export function TasksBoardView({
  overdue,
  today,
  upcoming,
  completed,
  locked = false,
  onOpenTask,
  onToggleComplete,
}: TasksBoardViewProps) {
  const { colors, isDark } = useAppTheme();
  const isDesktop = useIsDesktopWeb();

  const columns: BoardColumnDef[] = [
    {
      key: 'urgent',
      title: 'Mendesak',
      accent: colors.dangerInk,
      badgeBg: colors.dangerBg,
      badgeFg: colors.dangerInk,
      items: [...overdue, ...today],
    },
    {
      key: 'upcoming',
      title: 'Mendatang',
      accent: colors.primary,
      badgeBg: colors.primarySoft,
      badgeFg: colors.onPrimarySoft,
      items: upcoming,
    },
    {
      key: 'completed',
      title: 'Selesai',
      accent: colors.successInk,
      badgeBg: colors.successBg,
      badgeFg: colors.successInk,
      items: completed,
    },
  ];

  const renderColumn = (col: BoardColumnDef) => (
    <View
      key={col.key}
      style={[
        styles.column,
        isDesktop ? { flex: 1, minWidth: 0 } : { width: 256 },
        {
          backgroundColor: colors.surfaceMuted,
          borderColor: colors.border,
        },
      ]}
    >
      {/* Column Header */}
      <View style={styles.colHeader}>
        <View style={[styles.colDot, { backgroundColor: col.accent }]} />
        <Text
          numberOfLines={1}
          style={[styles.colTitle, { color: colors.ink }]}
        >
          {col.title}
        </Text>
        <View style={[styles.countPill, { backgroundColor: col.badgeBg }]}>
          <Text style={[styles.countText, { color: col.badgeFg }]}>
            {col.items.length}
          </Text>
        </View>
      </View>

      {/* Cards */}
      {col.items.length === 0 ? (
        <View style={styles.emptyCol}>
          <Text style={[styles.emptyText, { color: colors.inkMuted }]}>
            Kosong
          </Text>
        </View>
      ) : (
        <View style={styles.cardStack}>
          {col.items.map((task) => {
            const done = task.remainingMinutes === 0;
            const noteStats = task.notes
              ? computeChecklistStats(parseNoteBlocks(task.notes))
              : { done: 0, total: 0 };

            return (
              <Pressable
                key={task.id}
                onPress={() => onOpenTask(task.id)}
                accessibilityRole="button"
                accessibilityLabel={task.title}
                style={({ pressed }) => [
                  styles.card,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    transform: [{ scale: pressed ? 0.98 : 1 }],
                  },
                  Platform.OS === 'web'
                    ? ({ cursor: 'pointer' } as ViewStyle)
                    : null,
                ]}
              >
                <View style={styles.cardTop}>
                  <Pressable
                    disabled={locked || done}
                    onPress={(e) => {
                      e.stopPropagation();
                      onToggleComplete(task);
                    }}
                    accessibilityRole="checkbox"
                    accessibilityLabel={
                      done
                        ? `${task.title} sudah selesai`
                        : `Tandai ${task.title} selesai`
                    }
                    accessibilityState={{ checked: done }}
                    hitSlop={12}
                    style={[
                      styles.checkbox,
                      {
                        backgroundColor: done
                          ? colors.successInk
                          : colors.canvas,
                        borderColor: done ? colors.successInk : colors.outline,
                      },
                    ]}
                  >
                    {done ? (
                      <DesignIcon
                        name="check"
                        size={11}
                        color={isDark ? colors.canvas : '#FFFFFF'}
                      />
                    ) : null}
                  </Pressable>
                  <Text
                    numberOfLines={2}
                    style={[
                      styles.cardTitle,
                      {
                        color: done ? colors.inkMuted : colors.ink,
                        textDecorationLine: done ? 'line-through' : 'none',
                      },
                    ]}
                  >
                    {task.title}
                  </Text>
                </View>

                <View style={styles.metaRow}>
                  {task.course ? (
                    <View
                      style={[
                        styles.metaPill,
                        { backgroundColor: colors.primarySoft },
                      ]}
                    >
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.metaPillText,
                          { color: colors.onPrimarySoft },
                        ]}
                      >
                        {task.course}
                      </Text>
                    </View>
                  ) : null}
                  <Text
                    style={[
                      styles.metaMono,
                      { color: colors.inkSecondary },
                    ]}
                  >
                    {dateLabel(task.deadlineAt)}
                  </Text>
                  <Text
                    style={[
                      styles.metaMono,
                      {
                        color: done ? colors.successInk : colors.inkMuted,
                      },
                    ]}
                  >
                    {done ? '0m' : `${task.remainingMinutes}m`}
                  </Text>
                  {noteStats.total > 0 ? (
                    <Text
                      style={[
                        styles.metaMono,
                        { color: colors.primary },
                      ]}
                    >
                      ☑ {noteStats.done}/{noteStats.total}
                    </Text>
                  ) : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );

  if (isDesktop) {
    return (
      <View style={styles.desktopGrid}>
        {columns.map(renderColumn)}
      </View>
    );
  }

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.mobileScroll}
    >
      {columns.map(renderColumn)}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  desktopGrid: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginBottom: 12,
  },
  mobileScroll: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingBottom: 8,
  },
  column: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 8,
    gap: 8,
  },
  colHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 4,
  },
  colDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  colTitle: {
    fontFamily: AppFonts.sans,
    fontSize: 12.5,
    fontWeight: '800',
    flex: 1,
  },
  countPill: {
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  countText: {
    fontFamily: AppFonts.mono,
    fontSize: 10.5,
    fontWeight: '700',
  },
  emptyCol: {
    paddingVertical: 18,
    alignItems: 'center',
  },
  emptyText: {
    fontFamily: AppFonts.sans,
    fontSize: 11.5,
  },
  cardStack: {
    gap: 6,
  },
  card: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 9,
    gap: 6,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
  },
  checkbox: {
    width: 17,
    height: 17,
    borderRadius: 5,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  cardTitle: {
    flex: 1,
    fontFamily: AppFonts.sans,
    fontSize: 12.5,
    lineHeight: 16,
    fontWeight: '700',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    paddingLeft: 24,
  },
  metaPill: {
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    maxWidth: 110,
  },
  metaPillText: {
    fontFamily: AppFonts.sans,
    fontSize: 10,
    fontWeight: '700',
  },
  metaMono: {
    fontFamily: AppFonts.mono,
    fontSize: 10,
    fontWeight: '600',
  },
});
