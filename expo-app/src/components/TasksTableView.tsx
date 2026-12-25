import React, { useMemo, useState } from 'react';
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
import { FOCUS_MODE_META, Task } from '../planner/models';
import { dateLabel } from '../planner/time';
import { useAppTheme } from '../theme/ThemeContext';
import { AppFonts } from '../theme/tokens';

interface TasksTableViewProps {
  tasks: readonly Task[];
  locked?: boolean;
  onOpenTask: (taskId: string) => void;
  onToggleComplete: (task: Task) => void;
}

type SortKey = 'title' | 'course' | 'deadline' | 'remaining' | 'mode';

export function TasksTableView({
  tasks,
  locked = false,
  onOpenTask,
  onToggleComplete,
}: TasksTableViewProps) {
  const { colors, isDark } = useAppTheme();
  const isDesktop = useIsDesktopWeb();
  const [sortKey, setSortKey] = useState<SortKey>('deadline');
  const [sortAsc, setSortAsc] = useState(true);

  const toggleSort = (nextKey: SortKey) => {
    if (sortKey === nextKey) {
      setSortAsc((prev) => !prev);
    } else {
      setSortKey(nextKey);
      setSortAsc(true);
    }
  };

  const sortedTasks = useMemo(() => {
    const dir = sortAsc ? 1 : -1;
    return [...tasks].sort((a, b) => {
      switch (sortKey) {
        case 'title':
          return a.title.localeCompare(b.title, 'id') * dir;
        case 'course':
          return (a.course ?? '').localeCompare(b.course ?? '', 'id') * dir;
        case 'remaining':
          return (a.remainingMinutes - b.remainingMinutes) * dir;
        case 'mode':
          return a.focusMode.localeCompare(b.focusMode) * dir;
        case 'deadline':
        default:
          return (a.deadlineAt.getTime() - b.deadlineAt.getTime()) * dir;
      }
    });
  }, [tasks, sortKey, sortAsc]);

  const sortArrow = (key: SortKey) =>
    sortKey === key ? (sortAsc ? ' ↑' : ' ↓') : '';

  const tableContent = (
    <View
      style={[
        styles.tableWrap,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          minWidth: isDesktop ? '100%' : 560,
        },
      ]}
    >
      {/* Table Header */}
      <View
        style={[
          styles.row,
          styles.headerRow,
          {
            backgroundColor: colors.surfaceMuted,
            borderBottomColor: colors.border,
          },
        ]}
      >
        <Text style={[styles.th, styles.colCheck, { color: colors.inkMuted }]}>
          ✓
        </Text>
        {(
          [
            { key: 'title', label: 'Tugas', colStyle: styles.colTitle },
            { key: 'course', label: 'Mata kuliah', colStyle: styles.colCourse },
            { key: 'deadline', label: 'Tenggat', colStyle: styles.colDate },
            { key: 'remaining', label: 'Sisa', colStyle: styles.colRem },
            { key: 'mode', label: 'Mode', colStyle: styles.colMode },
          ] as const
        ).map((col) => (
          <Pressable
            key={col.key}
            onPress={() => toggleSort(col.key)}
            accessibilityRole="button"
            accessibilityLabel={`Urutkan berdasarkan ${col.label}`}
            style={[
              col.colStyle,
              Platform.OS === 'web'
                ? ({ cursor: 'pointer' } as ViewStyle)
                : null,
            ]}
          >
            <Text
              numberOfLines={1}
              style={[
                styles.th,
                {
                  color:
                    sortKey === col.key ? colors.primary : colors.inkMuted,
                },
              ]}
            >
              {col.label}
              {sortArrow(col.key)}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* Rows */}
      {sortedTasks.length === 0 ? (
        <View style={{ paddingVertical: 20, alignItems: 'center' }}>
          <Text style={[styles.td, { color: colors.inkMuted }]}>
            Belum ada tugas pada tampilan ini.
          </Text>
        </View>
      ) : null}
      {sortedTasks.map((task, idx) => {
        const done = task.remainingMinutes === 0;
        const modeLabel =
          task.focusMode === 'deep'
            ? 'Mendalam'
            : task.focusMode === 'light'
              ? 'Ringan'
              : FOCUS_MODE_META[task.focusMode]?.label ?? 'Seimbang';

        return (
          <Pressable
            key={task.id}
            onPress={() => onOpenTask(task.id)}
            accessibilityRole="button"
            accessibilityLabel={task.title}
            style={({ pressed }) => [
              styles.row,
              idx < sortedTasks.length - 1 && {
                borderBottomWidth: 1,
                borderBottomColor: colors.border,
              },
              {
                backgroundColor: pressed
                  ? colors.surfaceMuted
                  : idx % 2 === 1
                    ? `${colors.canvas}99`
                    : colors.surface,
              },
              Platform.OS === 'web'
                ? ({ cursor: 'pointer' } as ViewStyle)
                : null,
            ]}
          >
            <View style={styles.colCheck}>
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
                    backgroundColor: done ? colors.successInk : colors.canvas,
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
            </View>

            <Text
              numberOfLines={1}
              style={[
                styles.td,
                styles.colTitle,
                {
                  color: done ? colors.inkMuted : colors.ink,
                  fontWeight: '700',
                  textDecorationLine: done ? 'line-through' : 'none',
                },
              ]}
            >
              {task.title}
            </Text>

            <Text
              numberOfLines={1}
              style={[
                styles.td,
                styles.colCourse,
                { color: colors.inkSecondary },
              ]}
            >
              {task.course || '—'}
            </Text>

            <Text
              numberOfLines={1}
              style={[
                styles.tdMono,
                styles.colDate,
                { color: colors.inkSecondary },
              ]}
            >
              {dateLabel(task.deadlineAt)}
            </Text>

            <Text
              numberOfLines={1}
              style={[
                styles.tdMono,
                styles.colRem,
                { color: done ? colors.successInk : colors.ink },
              ]}
            >
              {done ? 'Selesai' : `${task.remainingMinutes}m`}
            </Text>

            <View style={styles.colMode}>
              <View
                style={[
                  styles.modePill,
                  {
                    backgroundColor:
                      task.focusMode === 'deep'
                        ? colors.primarySoft
                        : colors.surfaceMuted,
                  },
                ]}
              >
                <Text
                  numberOfLines={1}
                  style={[
                    styles.modePillText,
                    {
                      color:
                        task.focusMode === 'deep'
                          ? colors.onPrimarySoft
                          : colors.inkSecondary,
                    },
                  ]}
                >
                  {modeLabel}
                </Text>
              </View>
            </View>
          </Pressable>
        );
      })}
    </View>
  );

  if (isDesktop) {
    return tableContent;
  }

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={Platform.OS === 'web'}
      contentContainerStyle={{ paddingBottom: 6 }}
    >
      {tableContent}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  tableWrap: {
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    minHeight: 38,
    gap: 8,
  },
  headerRow: {
    minHeight: 32,
    borderBottomWidth: 1,
  },
  th: {
    fontFamily: AppFonts.sans,
    fontSize: 10.5,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  td: {
    fontFamily: AppFonts.sans,
    fontSize: 12.5,
  },
  tdMono: {
    fontFamily: AppFonts.mono,
    fontSize: 11.5,
    fontWeight: '600',
  },
  colCheck: {
    width: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colTitle: {
    flex: 2.2,
    minWidth: 150,
  },
  colCourse: {
    flex: 1.2,
    minWidth: 100,
  },
  colDate: {
    width: 82,
  },
  colRem: {
    width: 64,
  },
  colMode: {
    width: 84,
    alignItems: 'flex-start',
  },
  checkbox: {
    width: 17,
    height: 17,
    borderRadius: 5,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modePill: {
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  modePillText: {
    fontFamily: AppFonts.sans,
    fontSize: 10,
    fontWeight: '700',
  },
});
