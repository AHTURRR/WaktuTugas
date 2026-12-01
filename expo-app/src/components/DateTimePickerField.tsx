import React, { useState } from 'react';
import { Modal, Platform, Pressable, Text, View } from 'react-native';
import DateTimePicker, {
  DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { useAppTheme } from '../theme/ThemeContext';
import { AppLayout } from '../theme/tokens';
import {
  AppButton,
  AppTextField,
  PickerField,
  SelectChip,
  uiTextStyles,
} from './ui';
import { pad2, pad4, parseTimeText, timeLabel } from '../planner/time';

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
  const [webText, setWebText] = useState(dateKey);

  const [y, m, d] = dateKey.split('-').map(Number);
  const currentDate = new Date(y || 2026, (m || 1) - 1, d || 1, 12, 0, 0);

  const handleNativeChange = (event: DateTimePickerEvent, selected?: Date) => {
    if (Platform.OS === 'android') {
      setOpen(false);
    }
    if (event.type === 'set' && selected) {
      const nextKey = `${pad4(selected.getFullYear())}-${pad2(selected.getMonth() + 1)}-${pad2(selected.getDate())}`;
      onChange(nextKey);
    }
  };

  return (
    <>
      <PickerField
        label={label}
        value={dateKey}
        icon="calendar"
        disabled={disabled}
        onPress={() => {
          setWebText(dateKey);
          setOpen(true);
        }}
      />
      {open && Platform.OS === 'android' ? (
        <DateTimePicker
          value={currentDate}
          mode="date"
          display="default"
          onChange={handleNativeChange}
        />
      ) : null}
      {open && Platform.OS !== 'android' ? (
        <Modal
          visible={open}
          transparent
          animationType="fade"
          onRequestClose={() => setOpen(false)}
        >
          <View
            style={{
              flex: 1,
              backgroundColor: 'rgba(16, 24, 38, 0.54)',
              justifyContent: 'center',
              alignItems: 'center',
              padding: AppLayout.page,
            }}
          >
            <View
              style={{
                width: '100%',
                maxWidth: 380,
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderWidth: 1,
                borderRadius: AppLayout.navigationRadius,
                padding: AppLayout.space16,
              }}
            >
              {Platform.OS === 'ios' ? (
                <DateTimePicker
                  value={currentDate}
                  mode="date"
                  display="inline"
                  onChange={handleNativeChange}
                />
              ) : (
                <View style={{ marginBottom: 4 }}>
                  <Text
                    style={[
                      uiTextStyles.bodySmall,
                      {
                        color: colors.inkSecondary,
                        fontWeight: '600',
                        marginBottom: 8,
                      },
                    ]}
                  >
                    {label}
                  </Text>
                  <input
                    type="date"
                    value={/^\d{4}-\d{2}-\d{2}$/.test(webText) ? webText : dateKey}
                    onChange={(e) => setWebText(e.target.value)}
                    aria-label={label}
                    style={{
                      width: '100%',
                      boxSizing: 'border-box',
                      minHeight: 46,
                      padding: '10px 14px',
                      borderRadius: 12,
                      border: `1.5px solid ${colors.outline}`,
                      backgroundColor: colors.surfaceMuted,
                      color: colors.ink,
                      fontSize: 15,
                      fontFamily: 'inherit',
                    }}
                  />
                </View>
              )}
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                <View style={{ flex: 1 }}>
                  <AppButton
                    label="Batal"
                    secondary
                    onPress={() => setOpen(false)}
                  />
                </View>
                {Platform.OS === 'web' ? (
                  <View style={{ flex: 1 }}>
                    <AppButton
                      label="Pilih"
                      onPress={() => {
                        if (/^\d{4}-\d{2}-\d{2}$/.test(webText.trim())) {
                          onChange(webText.trim());
                        }
                        setOpen(false);
                      }}
                    />
                  </View>
                ) : null}
              </View>
            </View>
          </View>
        </Modal>
      ) : null}
    </>
  );
}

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
  const [manualOpen, setManualOpen] = useState(false);
  const [textValue, setTextValue] = useState(timeLabel(minuteOfDay));
  const [textError, setTextError] = useState<string | null>(null);

  const clamped = Math.min(1439, Math.max(0, minuteOfDay));
  const currentTime = new Date(
    2026,
    0,
    1,
    Math.floor(clamped / 60),
    clamped % 60,
    0,
  );

  const handleNativeChange = (event: DateTimePickerEvent, selected?: Date) => {
    if (Platform.OS === 'android') {
      setOpen(false);
    }
    if (event.type === 'set' && selected) {
      const m = selected.getHours() * 60 + selected.getMinutes();
      onChange(m);
    }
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
    setManualOpen(false);
    setOpen(false);
  };

  return (
    <>
      <PickerField
        label={label}
        value={`${timeLabel(minuteOfDay)} WIB`}
        icon="clock"
        disabled={disabled}
        onPress={() => {
          setTextValue(timeLabel(minuteOfDay));
          setTextError(null);
          setOpen(true);
        }}
      />

      {Platform.OS !== 'web' ? (
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 8,
            marginTop: -6,
            marginBottom: AppLayout.space12,
          }}
        >
          <Pressable
            disabled={disabled}
            onPress={() => {
              setTextValue(timeLabel(minuteOfDay));
              setTextError(null);
              setManualOpen(true);
            }}
          >
            <Text
              style={[
                uiTextStyles.bodySmall,
                {
                  color: disabled ? colors.inkMuted : colors.primary,
                  fontWeight: '600',
                },
              ]}
            >
              Ketik jam manual (HH:mm)
            </Text>
          </Pressable>
          {allowEndOfDay ? (
            <SelectChip
              label="Akhir hari (24:00)"
              selected={minuteOfDay === 1440}
              disabled={disabled}
              onPress={() => onChange(1440)}
            />
          ) : null}
        </View>
      ) : null}

      {open && Platform.OS === 'android' ? (
        <DateTimePicker
          value={currentTime}
          mode="time"
          is24Hour
          display="default"
          onChange={handleNativeChange}
        />
      ) : null}

      {open && Platform.OS === 'ios' ? (
        <Modal
          visible={open}
          transparent
          animationType="fade"
          onRequestClose={() => setOpen(false)}
        >
          <View
            style={{
              flex: 1,
              backgroundColor: 'rgba(16, 24, 38, 0.54)',
              justifyContent: 'center',
              alignItems: 'center',
              padding: AppLayout.page,
            }}
          >
            <View
              style={{
                width: '100%',
                maxWidth: 360,
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderWidth: 1,
                borderRadius: AppLayout.navigationRadius,
                padding: AppLayout.space16,
              }}
            >
              <DateTimePicker
                value={currentTime}
                mode="time"
                is24Hour
                display="spinner"
                onChange={handleNativeChange}
              />
              <View style={{ marginTop: 12 }}>
                <AppButton
                  label="Tutup"
                  secondary
                  onPress={() => setOpen(false)}
                />
              </View>
            </View>
          </View>
        </Modal>
      ) : null}

      {(open && Platform.OS === 'web') || manualOpen ? (
        <Modal
          visible
          transparent
          animationType="fade"
          onRequestClose={() => {
            setManualOpen(false);
            setOpen(false);
          }}
        >
          <View
            style={{
              flex: 1,
              backgroundColor: 'rgba(16, 24, 38, 0.54)',
              justifyContent: 'center',
              alignItems: 'center',
              padding: AppLayout.page,
            }}
          >
            <View
              style={{
                width: '100%',
                maxWidth: 360,
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderWidth: 1,
                borderRadius: AppLayout.navigationRadius,
                padding: AppLayout.space16,
              }}
            >
              {Platform.OS === 'web' && !manualOpen ? (
                <View style={{ marginBottom: 10 }}>
                  <Text
                    style={[
                      uiTextStyles.bodySmall,
                      {
                        color: colors.inkSecondary,
                        fontWeight: '600',
                        marginBottom: 8,
                      },
                    ]}
                  >
                    {label.includes('WIB') ? label : `${label} (WIB)`}
                  </Text>
                  <input
                    type="time"
                    value={
                      /^\d{2}:\d{2}$/.test(textValue) && textValue !== '24:00'
                        ? textValue
                        : '23:59'
                    }
                    onChange={(e) => {
                      setTextValue(e.target.value);
                      setTextError(null);
                    }}
                    aria-label={label}
                    style={{
                      width: '100%',
                      boxSizing: 'border-box',
                      minHeight: 46,
                      padding: '10px 14px',
                      borderRadius: 12,
                      border: `1.5px solid ${colors.outline}`,
                      backgroundColor: colors.surfaceMuted,
                      color: colors.ink,
                      fontSize: 15,
                      fontFamily: 'inherit',
                    }}
                  />
                  {textError ? (
                    <Text
                      style={[
                        uiTextStyles.bodySmall,
                        { color: colors.dangerInk, marginTop: 6 },
                      ]}
                    >
                      {textError}
                    </Text>
                  ) : null}
                </View>
              ) : (
                <AppTextField
                  label={`${label} (HH:mm${allowEndOfDay ? ' atau 24:00' : ''})`}
                  value={textValue}
                  onChangeText={(next) => {
                    setTextValue(next);
                    setTextError(null);
                  }}
                  placeholder={allowEndOfDay ? '21:00 atau 24:00' : '19:00'}
                  errorText={textError ?? undefined}
                  onSubmitEditing={applyManualTime}
                />
              )}
              {allowEndOfDay ? (
                <View style={{ flexDirection: 'row', marginBottom: 8 }}>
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
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                <View style={{ flex: 1 }}>
                  <AppButton
                    label="Batal"
                    secondary
                    onPress={() => {
                      setManualOpen(false);
                      setOpen(false);
                    }}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <AppButton label="Pilih" onPress={applyManualTime} />
                </View>
              </View>
            </View>
          </View>
        </Modal>
      ) : null}
    </>
  );
}
