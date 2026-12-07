import React, { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import {
  MONTHS_LONG_ID,
  WEEKDAYS_SHORT_ID,
  addDaysToDateKey,
  pad2,
  pad4,
  parseTimeText,
  timeLabel,
  toWibParts,
  wibDateKey,
  wibDateToUtc,
} from '../planner/time';
import { useAppTheme } from '../theme/ThemeContext';
import { AppFonts, AppLayout } from '../theme/tokens';
import { DesignIcon } from './DesignIcon';
import {
  AppButton,
  AppTextField,
  PickerField,
  SelectChip,
  uiTextStyles,
} from './ui';

function buildMonthGrid(year: number, month: number) {
  const firstUtc = wibDateToUtc(year, month, 1);
  const fp = toWibParts(firstUtc);
  const leading = fp.weekday - 1; // 0 (Mon) .. 6 (Sun)
  const nextUtc = wibDateToUtc(fp.year, fp.month + 1, 1);
  const daysInMonth = Math.round(
    (nextUtc.getTime() - firstUtc.getTime()) / (24 * 60 * 60 * 1000),
  );
  const totalCells = Math.ceil((leading + daysInMonth) / 7) * 7;

  const cells: Array<{
    dateKey: string;
    dayNum: number;
    inCurrentMonth: boolean;
  }> = [];

  for (let i = 0; i < totalCells; i++) {
    const cellUtc = wibDateToUtc(fp.year, fp.month, 1 - leading + i);
    const cp = toWibParts(cellUtc);
    cells.push({
      dateKey: `${pad4(cp.year)}-${pad2(cp.month)}-${pad2(cp.day)}`,
      dayNum: cp.day,
      inCurrentMonth: cp.month === fp.month && cp.year === fp.year,
    });
  }

  return {
    title: `${MONTHS_LONG_ID[fp.month - 1]} ${fp.year}`,
    year: fp.year,
    month: fp.month,
    cells,
  };
}

export function DatePickerField({
  label,
  dateKey,
  onChange,
  disabled = false,
}: {
  label: string;
  dateKey: string; // YYYY-MM-DD
  onChange: (nextDateKey: string) => void;
  disabled?: boolean;
}) {
  const { colors } = useAppTheme();
  const [open, setOpen] = useState(false);

  const todayKey = wibDateKey(new Date());
  const [draftDateKey, setDraftDateKey] = useState(dateKey);
  const [viewYear, setViewYear] = useState(() => {
    const [y] = dateKey.split('-').map(Number);
    return y || toWibParts(new Date()).year;
  });
  const [viewMonth, setViewMonth] = useState(() => {
    const [, m] = dateKey.split('-').map(Number);
    return m || toWibParts(new Date()).month;
  });

  const openPicker = () => {
    const valid = /^\d{4}-\d{2}-\d{2}$/.test(dateKey) ? dateKey : todayKey;
    const [y, m] = valid.split('-').map(Number);
    setDraftDateKey(valid);
    setViewYear(y || toWibParts(new Date()).year);
    setViewMonth(m || toWibParts(new Date()).month);
    setOpen(true);
  };

  const monthData = useMemo(
    () => buildMonthGrid(viewYear, viewMonth),
    [viewYear, viewMonth],
  );

  const shiftMonth = (delta: number) => {
    const nextUtc = wibDateToUtc(viewYear, viewMonth + delta, 1);
    const np = toWibParts(nextUtc);
    setViewYear(np.year);
    setViewMonth(np.month);
  };

  const selectShortcut = (offsetDays: number) => {
    const target = addDaysToDateKey(todayKey, offsetDays);
    const [y, m] = target.split('-').map(Number);
    setDraftDateKey(target);
    if (y && m) {
      setViewYear(y);
      setViewMonth(m);
    }
  };

  return (
    <>
      <PickerField
        label={label}
        value={dateKey}
        icon="calendar"
        disabled={disabled}
        onPress={openPicker}
      />

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: 'rgba(19, 18, 41, 0.72)',
            justifyContent: 'center',
            alignItems: 'center',
            padding: AppLayout.space16,
          }}
        >
          <View
            style={{
              width: '100%',
              maxWidth: 380,
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderWidth: 1,
              borderRadius: 26,
              padding: 18,
              gap: 12,
            }}
          >
            {/* Header */}
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <View>
                <Text
                  style={[
                    uiTextStyles.bodySmall,
                    { color: colors.inkMuted, fontWeight: '700' },
                  ]}
                >
                  {label}
                </Text>
                <Text
                  style={{
                    fontFamily: AppFonts.sans,
                    fontSize: 18,
                    fontWeight: '800',
                    color: colors.ink,
                    marginTop: 2,
                  }}
                >
                  {monthData.title}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                <Pressable
                  onPress={() => shiftMonth(-1)}
                  accessibilityLabel="Bulan sebelumnya"
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 12,
                    backgroundColor: colors.surfaceMuted,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <DesignIcon name="chevronLeft" size={18} color={colors.ink} />
                </Pressable>
                <Pressable
                  onPress={() => shiftMonth(1)}
                  accessibilityLabel="Bulan berikutnya"
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 12,
                    backgroundColor: colors.surfaceMuted,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <DesignIcon name="chevronRight" size={18} color={colors.ink} />
                </Pressable>
              </View>
            </View>

            {/* Quick Shortcuts */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {(
                [
                  { label: 'Hari ini', days: 0 },
                  { label: 'Besok', days: 1 },
                  { label: '+3 hari', days: 3 },
                  { label: '+7 hari', days: 7 },
                ] as const
              ).map((item) => {
                const target = addDaysToDateKey(todayKey, item.days);
                return (
                  <SelectChip
                    key={item.label}
                    label={item.label}
                    selected={draftDateKey === target}
                    onPress={() => selectShortcut(item.days)}
                  />
                );
              })}
            </View>

            {/* Weekday Header */}
            <View style={{ flexDirection: 'row' }}>
              {WEEKDAYS_SHORT_ID.map((wd) => (
                <View key={wd} style={{ flex: 1, alignItems: 'center', paddingVertical: 4 }}>
                  <Text
                    style={{
                      fontFamily: AppFonts.sans,
                      fontSize: 11.5,
                      fontWeight: '700',
                      color: colors.inkMuted,
                    }}
                  >
                    {wd}
                  </Text>
                </View>
              ))}
            </View>

            {/* Calendar Grid */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {monthData.cells.map((cell) => {
                const isSelected = cell.dateKey === draftDateKey;
                const isToday = cell.dateKey === todayKey;
                return (
                  <Pressable
                    key={cell.dateKey}
                    onPress={() => {
                      setDraftDateKey(cell.dateKey);
                      if (!cell.inCurrentMonth) {
                        const [ny, nm] = cell.dateKey.split('-').map(Number);
                        if (ny && nm) {
                          setViewYear(ny);
                          setViewMonth(nm);
                        }
                      }
                    }}
                    style={{
                      width: `${100 / 7}%`,
                      aspectRatio: 1,
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: 2,
                    }}
                  >
                    <View
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 12,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: isSelected
                          ? colors.primary
                          : isToday
                            ? colors.accent
                            : 'transparent',
                      }}
                    >
                      <Text
                        style={{
                          fontFamily: AppFonts.mono,
                          fontSize: 13.5,
                          fontWeight: isSelected || isToday ? '800' : '600',
                          color: isSelected
                            ? colors.onPrimary
                            : isToday
                              ? colors.onAccent
                              : cell.inCurrentMonth
                                ? colors.ink
                                : colors.inkMuted,
                          opacity: cell.inCurrentMonth || isSelected || isToday ? 1 : 0.45,
                        }}
                      >
                        {cell.dayNum}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>

            {/* Actions */}
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
              <View style={{ flex: 1 }}>
                <AppButton
                  label="Batal"
                  secondary
                  compact
                  onPress={() => setOpen(false)}
                />
              </View>
              <View style={{ flex: 1.4 }}>
                <AppButton
                  label={`Pilih (${draftDateKey})`}
                  compact
                  onPress={() => {
                    onChange(draftDateKey);
                    setOpen(false);
                  }}
                />
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const MINUTE_OPTIONS = [0, 5, 10, 15, 20, 30, 40, 45, 50, 55, 59] as const;

export function TimePickerField({
  label,
  minuteOfDay,
  allowEndOfDay = false,
  onChange,
  disabled = false,
}: {
  label: string;
  minuteOfDay: number;
  allowEndOfDay?: boolean;
  onChange: (nextMinute: number) => void;
  disabled?: boolean;
}) {
  const { colors } = useAppTheme();
  const [open, setOpen] = useState(false);
  const [manualMode, setManualMode] = useState(false);
  const [draftHour, setDraftHour] = useState(Math.floor(Math.min(1439, Math.max(0, minuteOfDay)) / 60));
  const [draftMinute, setDraftMinute] = useState(Math.min(1439, Math.max(0, minuteOfDay)) % 60);
  const [textValue, setTextValue] = useState(timeLabel(minuteOfDay));
  const [textError, setTextError] = useState<string | null>(null);

  const openPicker = () => {
    const safe = Math.max(0, Math.min(allowEndOfDay ? 1440 : 1439, minuteOfDay));
    if (safe === 1440) {
      setDraftHour(23);
      setDraftMinute(59);
    } else {
      setDraftHour(Math.floor(safe / 60));
      setDraftMinute(safe % 60);
    }
    setTextValue(timeLabel(minuteOfDay));
    setTextError(null);
    setManualMode(false);
    setOpen(true);
  };

  const applyManualTime = () => {
    const parsed = parseTimeText(textValue, { allowEnd: allowEndOfDay });
    if (parsed === null) {
      setTextError(
        allowEndOfDay
          ? 'Gunakan format HH:mm (00:00–24:00).'
          : 'Gunakan format HH:mm (00:00–23:59).',
      );
      return;
    }
    setTextError(null);
    onChange(parsed);
    setOpen(false);
  };

  const formattedDraft = `${pad2(draftHour)}:${pad2(draftMinute)}`;

  return (
    <>
      <PickerField
        label={label}
        value={`${timeLabel(minuteOfDay)} WIB`}
        icon="clock"
        disabled={disabled}
        onPress={openPicker}
      />

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: 'rgba(19, 18, 41, 0.72)',
            justifyContent: 'center',
            alignItems: 'center',
            padding: AppLayout.space16,
          }}
        >
          <View
            style={{
              width: '100%',
              maxWidth: 380,
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderWidth: 1,
              borderRadius: 26,
              padding: 18,
              gap: 12,
            }}
          >
            {/* Header + Mode Switch */}
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <Text
                style={{
                  fontFamily: AppFonts.sans,
                  fontSize: 16,
                  fontWeight: '800',
                  color: colors.ink,
                }}
              >
                {label}
              </Text>
              <Pressable
                onPress={() => {
                  setTextValue(formattedDraft);
                  setTextError(null);
                  setManualMode((v) => !v);
                }}
                style={{
                  paddingHorizontal: 10,
                  paddingVertical: 5,
                  borderRadius: 999,
                  backgroundColor: colors.surfaceMuted,
                }}
              >
                <Text
                  style={{
                    fontFamily: AppFonts.sans,
                    fontSize: 12,
                    fontWeight: '700',
                    color: colors.primary,
                  }}
                >
                  {manualMode ? 'Pilih jam' : 'Ketik HH:mm'}
                </Text>
              </Pressable>
            </View>

            {manualMode ? (
              <View style={{ gap: 8 }}>
                <AppTextField
                  label={`Format HH:mm${allowEndOfDay ? ' (atau 24:00)' : ''}`}
                  value={textValue}
                  onChangeText={(next) => {
                    setTextValue(next);
                    setTextError(null);
                  }}
                  placeholder={allowEndOfDay ? '21:00 atau 24:00' : '23:59'}
                  errorText={textError ?? undefined}
                  onSubmitEditing={applyManualTime}
                />
                {allowEndOfDay ? (
                  <View style={{ flexDirection: 'row' }}>
                    <SelectChip
                      label="24:00 (Akhir hari)"
                      selected={textValue.trim() === '24:00'}
                      onPress={() => {
                        setTextValue('24:00');
                        setTextError(null);
                      }}
                    />
                  </View>
                ) : null}
              </View>
            ) : (
              <>
                {/* High-Contrast Digital Time Display */}
                <View
                  style={{
                    backgroundColor: colors.panel,
                    borderRadius: 18,
                    paddingVertical: 14,
                    alignItems: 'center',
                  }}
                >
                  <Text
                    style={{
                      fontFamily: AppFonts.mono,
                      fontSize: 34,
                      fontWeight: '800',
                      color: '#FFFFFF',
                      fontVariant: ['tabular-nums'],
                    }}
                  >
                    {formattedDraft}{' '}
                    <Text style={{ fontSize: 15, color: colors.accent }}>WIB</Text>
                  </Text>
                </View>

                {/* Quick Presets */}
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {(
                    [
                      { label: '08:00', h: 8, m: 0 },
                      { label: '13:00', h: 13, m: 0 },
                      { label: '19:00', h: 19, m: 0 },
                      { label: '21:00', h: 21, m: 0 },
                      { label: '23:59', h: 23, m: 59 },
                    ] as const
                  ).map((p) => (
                    <SelectChip
                      key={p.label}
                      label={p.label}
                      selected={draftHour === p.h && draftMinute === p.m}
                      onPress={() => {
                        setDraftHour(p.h);
                        setDraftMinute(p.m);
                      }}
                    />
                  ))}
                  {allowEndOfDay ? (
                    <SelectChip
                      label="24:00"
                      selected={false}
                      onPress={() => {
                        onChange(1440);
                        setOpen(false);
                      }}
                    />
                  ) : null}
                </View>

                {/* Hour Picker Row */}
                <View style={{ gap: 6 }}>
                  <Text
                    style={[
                      uiTextStyles.bodySmall,
                      { color: colors.inkSecondary, fontWeight: '700' },
                    ]}
                  >
                    Jam (00–23)
                  </Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ gap: 6 }}
                  >
                    {Array.from({ length: 24 }, (_, h) => {
                      const active = draftHour === h;
                      return (
                        <Pressable
                          key={h}
                          onPress={() => setDraftHour(h)}
                          style={{
                            width: 42,
                            height: 38,
                            borderRadius: 12,
                            alignItems: 'center',
                            justifyContent: 'center',
                            backgroundColor: active
                              ? colors.primary
                              : colors.surfaceMuted,
                          }}
                        >
                          <Text
                            style={{
                              fontFamily: AppFonts.mono,
                              fontSize: 14,
                              fontWeight: '800',
                              color: active ? colors.onPrimary : colors.ink,
                            }}
                          >
                            {pad2(h)}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                </View>

                {/* Minute Picker Row */}
                <View style={{ gap: 6 }}>
                  <Text
                    style={[
                      uiTextStyles.bodySmall,
                      { color: colors.inkSecondary, fontWeight: '700' },
                    ]}
                  >
                    Menit
                  </Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ gap: 6 }}
                  >
                    {MINUTE_OPTIONS.map((m) => {
                      const active = draftMinute === m;
                      return (
                        <Pressable
                          key={m}
                          onPress={() => setDraftMinute(m)}
                          style={{
                            width: 42,
                            height: 38,
                            borderRadius: 12,
                            alignItems: 'center',
                            justifyContent: 'center',
                            backgroundColor: active
                              ? colors.accent
                              : colors.surfaceMuted,
                          }}
                        >
                          <Text
                            style={{
                              fontFamily: AppFonts.mono,
                              fontSize: 14,
                              fontWeight: '800',
                              color: active ? colors.onAccent : colors.ink,
                            }}
                          >
                            {pad2(m)}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                </View>
              </>
            )}

            {/* Actions */}
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
              <View style={{ flex: 1 }}>
                <AppButton
                  label="Batal"
                  secondary
                  compact
                  onPress={() => setOpen(false)}
                />
              </View>
              <View style={{ flex: 1.4 }}>
                <AppButton
                  label={manualMode ? 'Simpan' : `Pilih (${formattedDraft})`}
                  compact
                  onPress={() => {
                    if (manualMode) {
                      applyManualTime();
                    } else {
                      onChange(draftHour * 60 + draftMinute);
                      setOpen(false);
                    }
                  }}
                />
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}
