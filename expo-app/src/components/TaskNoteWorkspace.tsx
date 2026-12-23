import React, { useEffect, useRef, useState } from 'react';
import {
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
import { StatusBadge } from './ui';
import { FocusMode } from '../planner/models';
import {
  MAX_NOTE_LENGTH,
  NOTE_BLOCK_META,
  NOTE_BLOCK_ORDER,
  NOTE_TEMPLATES,
  NoteBlock,
  NoteBlockType,
  computeChecklistStats,
  createNoteBlock,
  isSlashTrigger,
  matchSlashCommands,
  parseNoteBlocks,
  serializeNoteBlocks,
} from '../planner/noteBlocks';
import {
  CopilotEstimate,
  generateCopilotOutlineBlocks,
  generateCopilotStrategyBlock,
  suggestCopilotEstimate,
} from '../planner/studyCopilot';
import { useAppTheme } from '../theme/ThemeContext';
import { AppFonts } from '../theme/tokens';

interface TaskNoteWorkspaceProps {
  value: string;
  onChangeText: (nextSerialized: string) => void;
  disabled?: boolean;
  taskTitle?: string;
  taskCourse?: string | null;
  deadlineAt?: Date | null;
  onApplyEstimate?: (estimate: CopilotEstimate) => void;
}

export function TaskNoteWorkspace({
  value,
  onChangeText,
  disabled = false,
  taskTitle = '',
  taskCourse = null,
  deadlineAt = null,
  onApplyEstimate,
}: TaskNoteWorkspaceProps) {
  const { colors } = useAppTheme();
  const [blocks, setBlocks] = useState<NoteBlock[]>(() =>
    parseNoteBlocks(value),
  );
  const [slashBlockId, setSlashBlockId] = useState<string | null>(null);
  const [rawMode, setRawMode] = useState(false);
  const lastEmittedRef = useRef<string>(value);

  // Sync external value changes (e.g. switching task or loading snapshot)
  useEffect(() => {
    if (value !== lastEmittedRef.current) {
      lastEmittedRef.current = value;
      setBlocks(parseNoteBlocks(value));
    }
  }, [value]);

  const commitBlocks = (next: NoteBlock[]) => {
    setBlocks(next);
    const serialized = serializeNoteBlocks(next);
    lastEmittedRef.current = serialized;
    onChangeText(serialized);
  };

  const handleUpdateText = (id: string, text: string) => {
    const next = blocks.map((b) => (b.id === id ? { ...b, text } : b));
    commitBlocks(next);
    if (isSlashTrigger(text) && !text.includes(' ')) {
      setSlashBlockId(id);
    } else if (slashBlockId === id) {
      setSlashBlockId(null);
    }
  };

  const handleToggleTodo = (id: string) => {
    if (disabled) return;
    const next = blocks.map((b) =>
      b.id === id ? { ...b, checked: !b.checked } : b,
    );
    commitBlocks(next);
  };

  const handleChangeType = (id: string, nextType: NoteBlockType) => {
    const next = blocks.map((b) =>
      b.id === id
        ? {
            ...b,
            type: nextType,
            text: isSlashTrigger(b.text) ? '' : b.text,
            checked: nextType === 'todo' ? Boolean(b.checked) : undefined,
          }
        : b,
    );
    setSlashBlockId(null);
    commitBlocks(next);
  };

  const handleAddBlock = (type: NoteBlockType) => {
    if (disabled) return;
    const next = [...blocks, createNoteBlock(type, '')];
    setBlocks(next);
  };

  const handleDeleteBlock = (id: string) => {
    if (disabled) return;
    if (slashBlockId === id) setSlashBlockId(null);
    const filtered = blocks.filter((b) => b.id !== id);
    const next =
      filtered.length > 0 ? filtered : [createNoteBlock('paragraph', '')];
    commitBlocks(next);
  };

  const handleApplyTemplate = (templateId: string) => {
    if (disabled) return;
    const tpl = NOTE_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;
    commitBlocks(tpl.blocks());
  };

  const handleCopilotOutline = () => {
    if (disabled) return;
    const generated = generateCopilotOutlineBlocks({
      title: taskTitle,
      course: taskCourse,
    });
    const nonEmpty = blocks.filter((b) => b.text.trim().length > 0);
    commitBlocks(nonEmpty.length > 0 ? [...nonEmpty, ...generated] : generated);
  };

  const handleCopilotStrategy = () => {
    if (disabled) return;
    const strategy = generateCopilotStrategyBlock({ deadlineAt });
    const nonEmpty = blocks.filter((b) => b.text.trim().length > 0);
    commitBlocks([...nonEmpty, strategy]);
  };

  const handleCopilotEstimate = () => {
    if (disabled || !onApplyEstimate) return;
    const est = suggestCopilotEstimate({
      title: taskTitle,
      course: taskCourse,
      currentNotes: value,
    });
    onApplyEstimate(est);
  };

  const checklist = computeChecklistStats(blocks);
  const charCount = serializeNoteBlocks(blocks).length;
  const isEmpty = blocks.every((b) => b.text.trim().length === 0);

  return (
    <View style={styles.wrap}>
      {/* Compact Header Strip */}
      <View style={styles.topRow}>
        <View style={styles.topLeft}>
          <Text style={[styles.sectionLabel, { color: colors.ink }]}>
            Workspace catatan
          </Text>
          {checklist.total > 0 ? (
            <StatusBadge
              label={`${checklist.done}/${checklist.total}`}
              tone={
                checklist.done === checklist.total ? 'success' : 'info'
              }
            />
          ) : null}
        </View>
        <View style={styles.topRight}>
          <Text
            style={[
              styles.charCount,
              {
                color:
                  charCount >= MAX_NOTE_LENGTH
                    ? colors.dangerInk
                    : colors.inkMuted,
              },
            ]}
          >
            {charCount}/{MAX_NOTE_LENGTH}
          </Text>
          <Pressable
            onPress={() => setRawMode((v) => !v)}
            accessibilityRole="button"
            accessibilityLabel={
              rawMode ? 'Beralih ke mode blok' : 'Beralih ke mode teks'
            }
            style={({ pressed }) => [
              styles.modePill,
              {
                backgroundColor: colors.surfaceMuted,
                transform: [{ scale: pressed ? 0.94 : 1 }],
              },
              Platform.OS === 'web'
                ? ({ cursor: 'pointer' } as ViewStyle)
                : null,
            ]}
          >
            <Text style={[styles.modePillText, { color: colors.inkSecondary }]}>
              {rawMode ? 'Blok' : 'Teks'}
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Compact Study Copilot Bar */}
      {!disabled ? (
        <View
          style={[
            styles.copilotBar,
            {
              backgroundColor: colors.primarySoft,
            },
          ]}
        >
          <Text style={[styles.copilotLabel, { color: colors.primary }]}>
            Copilot
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.copilotChips}
          >
            <Pressable
              onPress={handleCopilotOutline}
              accessibilityRole="button"
              accessibilityLabel="Buatkan outline dan checklist otomatis"
              style={({ pressed }) => [
                styles.copilotChip,
                {
                  backgroundColor: colors.primary,
                  transform: [{ scale: pressed ? 0.94 : 1 }],
                },
                Platform.OS === 'web'
                  ? ({ cursor: 'pointer' } as ViewStyle)
                  : null,
              ]}
            >
              <Text style={[styles.copilotChipText, { color: colors.onPrimary }]}>
                + Outline
              </Text>
            </Pressable>
            {onApplyEstimate ? (
              <Pressable
                onPress={handleCopilotEstimate}
                accessibilityRole="button"
                accessibilityLabel="Sarankan estimasi durasi realistis"
                style={({ pressed }) => [
                  styles.copilotChip,
                  {
                    backgroundColor: colors.accent,
                    transform: [{ scale: pressed ? 0.94 : 1 }],
                  },
                  Platform.OS === 'web'
                    ? ({ cursor: 'pointer' } as ViewStyle)
                    : null,
                ]}
              >
                <Text
                  style={[styles.copilotChipText, { color: colors.onAccent }]}
                >
                  Estimasi
                </Text>
              </Pressable>
            ) : null}
            <Pressable
              onPress={handleCopilotStrategy}
              accessibilityRole="button"
              accessibilityLabel="Tambahkan strategi belajar anti-SKS"
              style={({ pressed }) => [
                styles.copilotChip,
                {
                  backgroundColor: colors.surface,
                  transform: [{ scale: pressed ? 0.94 : 1 }],
                },
                Platform.OS === 'web'
                  ? ({ cursor: 'pointer' } as ViewStyle)
                  : null,
              ]}
            >
              <Text style={[styles.copilotChipText, { color: colors.ink }]}>
                Strategi
              </Text>
            </Pressable>
          </ScrollView>
        </View>
      ) : null}

      {rawMode ? (
        <TextInput
          value={value}
          onChangeText={(txt) => {
            const clipped = txt.slice(0, MAX_NOTE_LENGTH);
            lastEmittedRef.current = clipped;
            setBlocks(parseNoteBlocks(clipped));
            onChangeText(clipped);
          }}
          editable={!disabled}
          multiline
          maxLength={MAX_NOTE_LENGTH}
          placeholder="Tulis catatan dengan # Judul, - [ ] Checklist, - Poin, > Info…"
          placeholderTextColor={colors.inkMuted}
          style={[
            styles.rawInput,
            {
              backgroundColor: colors.canvas,
              color: colors.ink,
              borderColor: colors.border,
            },
          ]}
        />
      ) : (
        <View
          style={[
            styles.canvas,
            {
              backgroundColor: colors.canvas,
              borderColor: colors.border,
            },
          ]}
        >
          {/* Starter Templates when note is empty */}
          {isEmpty && !disabled ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.templateRow}
            >
              <Text style={[styles.tplHint, { color: colors.inkMuted }]}>
                Template:
              </Text>
              {NOTE_TEMPLATES.map((tpl) => (
                <Pressable
                  key={tpl.id}
                  onPress={() => handleApplyTemplate(tpl.id)}
                  style={({ pressed }) => [
                    styles.tplChip,
                    {
                      backgroundColor: colors.primarySoft,
                      transform: [{ scale: pressed ? 0.94 : 1 }],
                    },
                    Platform.OS === 'web'
                      ? ({ cursor: 'pointer' } as ViewStyle)
                      : null,
                  ]}
                >
                  <Text
                    style={[styles.tplChipText, { color: colors.primary }]}
                  >
                    {tpl.label}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          ) : null}

          {/* Block Rows */}
          {blocks.map((block) => {
            const meta = NOTE_BLOCK_META[block.type];
            const showSlashMenu = slashBlockId === block.id && !disabled;
            const slashMatches = showSlashMenu
              ? matchSlashCommands(block.text)
              : [];

            return (
              <View key={block.id} style={styles.blockOuter}>
                <View
                  style={[
                    styles.blockRow,
                    block.type === 'callout' && {
                      backgroundColor: colors.pastelAmberBg,
                      borderLeftWidth: 3,
                      borderLeftColor: colors.accent,
                      borderRadius: 10,
                      paddingHorizontal: 10,
                      paddingVertical: 6,
                    },
                  ]}
                >
                  {/* Prefix gutter */}
                  {block.type === 'todo' ? (
                    <Pressable
                      disabled={disabled}
                      onPress={() => handleToggleTodo(block.id)}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: Boolean(block.checked) }}
                      style={[
                        styles.checkbox,
                        {
                          backgroundColor: block.checked
                            ? colors.primary
                            : colors.surface,
                          borderColor: block.checked
                            ? colors.primary
                            : colors.outline,
                        },
                        Platform.OS === 'web'
                          ? ({ cursor: 'pointer' } as ViewStyle)
                          : null,
                      ]}
                    >
                      {block.checked ? (
                        <DesignIcon
                          name="check"
                          size={12}
                          color={colors.onPrimary}
                        />
                      ) : null}
                    </Pressable>
                  ) : block.type === 'bullet' ? (
                    <Text
                      style={[styles.bulletDot, { color: colors.primary }]}
                    >
                      •
                    </Text>
                  ) : block.type === 'heading' ? (
                    <Text
                      style={[styles.headingBadge, { color: colors.primary }]}
                    >
                      H
                    </Text>
                  ) : block.type === 'callout' ? (
                    <DesignIcon
                      name="alertCircle"
                      size={14}
                      color={colors.pastelAmberFg}
                    />
                  ) : null}

                  <TextInput
                    value={block.text}
                    onChangeText={(txt) => handleUpdateText(block.id, txt)}
                    editable={!disabled}
                    multiline
                    placeholder={meta.placeholder}
                    placeholderTextColor={colors.inkMuted}
                    style={[
                      styles.blockInput,
                      {
                        color:
                          block.type === 'callout'
                            ? colors.pastelAmberFg
                            : block.type === 'todo' && block.checked
                              ? colors.inkMuted
                              : colors.ink,
                        fontWeight: block.type === 'heading' ? '800' : '500',
                        fontSize: block.type === 'heading' ? 15 : 13,
                        textDecorationLine:
                          block.type === 'todo' && block.checked
                            ? 'line-through'
                            : 'none',
                      },
                    ]}
                  />

                  {!disabled && blocks.length > 1 ? (
                    <Pressable
                      onPress={() => handleDeleteBlock(block.id)}
                      accessibilityRole="button"
                      accessibilityLabel="Hapus blok"
                      hitSlop={6}
                      style={styles.removeBtn}
                    >
                      <DesignIcon name="x" size={13} color={colors.inkMuted} />
                    </Pressable>
                  ) : null}
                </View>

                {/* Inline Slash Command Menu */}
                {showSlashMenu && slashMatches.length > 0 ? (
                  <View
                    style={[
                      styles.slashMenu,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    {slashMatches.map((type) => (
                      <Pressable
                        key={type}
                        onPress={() => handleChangeType(block.id, type)}
                        style={({ pressed }) => [
                          styles.slashOption,
                          pressed && { backgroundColor: colors.surfaceMuted },
                          Platform.OS === 'web'
                            ? ({ cursor: 'pointer' } as ViewStyle)
                            : null,
                        ]}
                      >
                        <Text
                          style={[
                            styles.slashCode,
                            { color: colors.primary },
                          ]}
                        >
                          {NOTE_BLOCK_META[type].slash}
                        </Text>
                        <Text
                          style={[styles.slashLabel, { color: colors.ink }]}
                        >
                          {NOTE_BLOCK_META[type].label}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                ) : null}
              </View>
            );
          })}

          {/* Compact + Add Block Toolbar */}
          {!disabled ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.addToolbar}
            >
              {NOTE_BLOCK_ORDER.map((type) => (
                <Pressable
                  key={type}
                  onPress={() => handleAddBlock(type)}
                  accessibilityRole="button"
                  accessibilityLabel={`Tambah blok ${NOTE_BLOCK_META[type].label}`}
                  style={({ pressed }) => [
                    styles.addChip,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                      transform: [{ scale: pressed ? 0.94 : 1 }],
                    },
                    Platform.OS === 'web'
                      ? ({ cursor: 'pointer' } as ViewStyle)
                      : null,
                  ]}
                >
                  <Text style={[styles.addChipText, { color: colors.ink }]}>
                    + {NOTE_BLOCK_META[type].shortLabel}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          ) : null}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginBottom: 10,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 6,
  },
  topLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  topRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionLabel: {
    fontFamily: AppFonts.sans,
    fontSize: 12.5,
    fontWeight: '700',
  },
  charCount: {
    fontFamily: AppFonts.mono,
    fontSize: 10.5,
  },
  modePill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  modePillText: {
    fontFamily: AppFonts.sans,
    fontSize: 10.5,
    fontWeight: '700',
  },
  copilotBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginBottom: 6,
  },
  copilotLabel: {
    fontFamily: AppFonts.sans,
    fontSize: 11,
    fontWeight: '800',
  },
  copilotChips: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  copilotChip: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  copilotChipText: {
    fontFamily: AppFonts.sans,
    fontSize: 11,
    fontWeight: '800',
  },
  rawInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 92,
    fontFamily: AppFonts.mono,
    fontSize: 12,
    textAlignVertical: 'top',
  },
  canvas: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 10,
    gap: 6,
  },
  templateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingBottom: 6,
  },
  tplHint: {
    fontFamily: AppFonts.sans,
    fontSize: 11,
    fontWeight: '600',
  },
  tplChip: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  tplChipText: {
    fontFamily: AppFonts.sans,
    fontSize: 11,
    fontWeight: '700',
  },
  blockOuter: {
    gap: 4,
  },
  blockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    minHeight: 30,
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bulletDot: {
    fontSize: 18,
    lineHeight: 18,
    fontWeight: '800',
    width: 14,
    textAlign: 'center',
  },
  headingBadge: {
    fontFamily: AppFonts.mono,
    fontSize: 11,
    fontWeight: '800',
    width: 14,
    textAlign: 'center',
  },
  blockInput: {
    flex: 1,
    fontFamily: AppFonts.sans,
    paddingVertical: 3,
    paddingHorizontal: 2,
    minHeight: 24,
  },
  removeBtn: {
    padding: 4,
  },
  slashMenu: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    borderWidth: 1,
    borderRadius: 10,
    padding: 6,
  },
  slashOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  slashCode: {
    fontFamily: AppFonts.mono,
    fontSize: 11,
    fontWeight: '700',
  },
  slashLabel: {
    fontFamily: AppFonts.sans,
    fontSize: 11,
    fontWeight: '600',
  },
  addToolbar: {
    flexDirection: 'row',
    gap: 5,
    paddingTop: 6,
  },
  addChip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  addChipText: {
    fontFamily: AppFonts.sans,
    fontSize: 11,
    fontWeight: '700',
  },
});
