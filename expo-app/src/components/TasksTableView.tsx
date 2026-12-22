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

export function TasksTableView({
  tasks,
  locked = false,
  onOpenTask,
  onToggleComplete,
}: TasksTableViewProps) {
  const { colors } = useAppTheme();
  const isDesktop = useIsDesktopWeb();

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
        <Text style={[styles.th, styles.colTitle, { color: colors.inkMuted }]}>
          Tugas
        </Text>
        <Text style={[styles.th, styles.colCourse, { color: colors.inkMuted }]}>
          Mata kuliah
        </Text>
        <Text style={[styles.th, styles.colDate, { color: colors.inkMuted }]}>
          Tenggat
        </Text>
        <Text style={[styles.th, styles.colRem, { color: colors.inkMuted }]}>
          Sisa
        </Text>
        <Text style={[styles.th, styles.colMode, { color: colors.inkMuted }]}>
          Mode
        </Text>
      </View>

      {/* Rows */}
      {tasks.map((task, idx) => {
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
              idx < tasks.length - 1 && {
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
                accessibilityState={{ checked: done }}
                hitSlop={6}
                style={[
                  styles.checkbox,
                  {
                    backgroundColor: done ? colors.successInk : colors.canvas,
                    borderColor: done ? colors.successInk : colors.outline,
                  },
                ]}
              >
                {done ? (
                  <DesignIcon name="check" size={11} color="#FFFFFF" />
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
