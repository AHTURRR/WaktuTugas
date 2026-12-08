import React, { useEffect, useState } from 'react';
import { BackHandler, Pressable, Text, View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import {
  DatePickerField,
  TimePickerField,
} from '../../src/components/DateTimePickerField';
import {
  AppTextField,
  ErrorNotice,
  FormActions,
  PageContent,
  PaperCard,
  uiTextStyles,
} from '../../src/components/ui';
import {
  Activity,
  ActivityKind,
  TimeWindow,
  ValidationFormatError,
  createActivity,
  createTimeWindow,
} from '../../src/planner/models';
import {
  WEEKDAYS_SHORT_ID,
  addDaysToDateKey,
  parseDateKeyParts,
  wibDateKey,
} from '../../src/planner/time';
import { usePlanner } from '../../src/state/PlannerContext';
import { useAppTheme } from '../../src/theme/ThemeContext';
import { AppLayout } from '../../src/theme/tokens';
import { safeGoBack } from '../../src/utils/navigation';

function daysBetweenDateKeys(startKey: string, endKey: string): number {
  const s = parseDateKeyParts(startKey);
  const e = parseDateKeyParts(endKey);
  const sMs = Date.UTC(s.year, s.month - 1, s.day);
  const eMs = Date.UTC(e.year, e.month - 1, e.day);
  return Math.round((eMs - sMs) / (24 * 60 * 60 * 1000));
}

export default function TimeFormScreen() {
  const params = useLocalSearchParams<{ id?: string; activity?: string }>();
  const isActivity = params.activity === '1';
  const planner = usePlanner();
  const router = useRouter();
  const { colors } = useAppTheme();

  const existing: TimeWindow | Activity | undefined = params.id
    ? isActivity
      ? planner.snapshot.activities.find((a) => a.id === params.id)
      : planner.snapshot.timeWindows.find((w) => w.id === params.id)
    : undefined;

  const existingAct = isActivity && existing ? (existing as Activity) : undefined;
  const todayKey = wibDateKey(planner.now);

  const [kind, setKind] = useState<ActivityKind>(existingAct?.kind ?? 'event');
  const [weekly, setWeekly] = useState<boolean>(
    existing
      ? existing.weekday !== null
      : isActivity
        ? false
        : false,
  );
  const [weekday, setWeekday] = useState<number>(existing?.weekday ?? 1);
  const [dateKey, setDateKey] = useState<string>(existing?.date ?? todayKey);
  const [endDateKey, setEndDateKey] = useState<string>(
    existing?.date ?? todayKey,
  );
  const [startMinute, setStartMinute] = useState<number>(
    existing?.startMinute ?? 1140,
  );
  const [endMinute, setEndMinute] = useState<number>(
    existing?.endMinute ?? 1260,
  );
  const [label, setLabel] = useState<string>(existingAct?.label ?? '');
  const [revision, setRevision] = useState<number>(planner.snapshot.revision);
  const [savedDays, setSavedDays] = useState<number>(0);
  const [saving, setSaving] = useState<boolean>(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [newId] = useState(
    `${isActivity ? 'activity' : 'window'}-${planner.snapshot.revision + 1}`,
  );

  const isDateRange = isActivity && kind === 'blocked' && !weekly && !existing;
  const locked = saving || planner.isPending || planner.isOfflineSnapshot;
  const fieldsLocked = locked || savedDays > 0;

  // Blokir tombol back perangkat selama proses simpan multi-tanggal berjalan (PopScope parity)
  useEffect(() => {
    if (!saving) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => sub.remove();
  }, [saving]);

  const heading = existing
    ? isActivity
      ? 'Edit kegiatan'
      : 'Edit jam luang'
    : isActivity
      ? 'Tambah kegiatan'
      : 'Tambah jam luang';

  const handleSave = async () => {
    setLocalError(null);
    if (endMinute <= startMinute) {
      setLocalError('Jam selesai harus setelah jam mulai dalam satu hari.');
      return;
    }
    if (isDateRange && daysBetweenDateKeys(dateKey, endDateKey) < 0) {
      setLocalError('Tanggal akhir harus sama atau setelah tanggal mulai.');
      return;
    }

    const totalDays = isDateRange
      ? daysBetweenDateKeys(dateKey, endDateKey) + 1
      : 1;
    if (totalDays > 31) {
      setLocalError(
        'Rentang tanggal maksimal 31 hari sekali simpan. Untuk pola berulang jangka panjang, pilih mode Mingguan.',
      );
      return;
    }
    setSaving(true);
    let currentRev = planner.getLatestRevision();
    let currentSaved = savedDays;
    try {
      for (let i = currentSaved; i < totalDays; i++) {
        const day = weekly ? null : addDaysToDateKey(dateKey, i);
        const entryId = existing?.id ?? (isDateRange ? `${newId}-${day}` : newId);
        const ok = isActivity
          ? await planner.saveActivity(
              createActivity({
                id: entryId,
                weekday: weekly ? weekday : null,
                date: day,
                startMinute,
                endMinute,
                kind,
                label: label.trim(),
              }),
              { expectedRevision: currentRev },
            )
          : await planner.saveWindow(
              createTimeWindow({
                id: entryId,
                weekday: weekly ? weekday : null,
                date: day,
                startMinute,
                endMinute,
              }),
              { expectedRevision: currentRev },
            );
        if (!ok) {
          setLocalError(
            `${currentSaved > 0 ? `${currentSaved} tanggal telah disimpan. ` : ''}${planner.getLatestError() ?? 'Belum tersimpan.'} Isian tetap tersedia.`,
          );
          return;
        }
        currentRev = planner.getLatestRevision();
        currentSaved = i + 1;
        setRevision(currentRev);
        setSavedDays(currentSaved);
      }
      safeGoBack(router, '/(tabs)/time');
    } catch (e) {
      if (e instanceof ValidationFormatError || e instanceof Error) {
        setLocalError(e.message);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: heading,
          gestureEnabled: !saving,
          headerBackVisible: false,
        }}
      />
      <PageContent
        actions={
          <FormActions
            label={
              saving
                ? 'Menyimpan…'
                : isActivity
                  ? 'Simpan kegiatan'
                  : 'Simpan jam luang'
            }
            saveDisabled={locked}
            cancelDisabled={locked}
            loading={saving}
            onSave={() => void handleSave()}
            onCancel={() => safeGoBack(router, '/(tabs)/time')}
          />
        }
      >
        <ErrorNotice message={localError ?? planner.error} />

        {/* Midnight Pill Mode Switcher */}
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
          {isActivity
            ? (
                [
                  ['routine', 'Rutin'],
                  ['event', 'Sekali'],
                  ['blocked', 'Tutup'],
                ] as [ActivityKind, string][]
              ).map(([k, text]) => {
                const selected = kind === k;
                return (
                  <Pressable
                    key={k}
                    disabled={fieldsLocked}
                    onPress={() => {
                      setKind(k);
                      setWeekly(k === 'routine');
                    }}
                    style={{
                      flex: 1,
                      paddingVertical: 8,
                      borderRadius: 999,
                      alignItems: 'center',
                      backgroundColor: selected ? colors.accent : 'transparent',
                      opacity: fieldsLocked ? 0.5 : 1,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 13,
                        fontWeight: '800',
                        color: selected
                          ? colors.onAccent
                          : 'rgba(255,255,255,0.78)',
                      }}
                    >
                      {text}
                    </Text>
                  </Pressable>
                );
              })
            : (
                [
                  [true, 'Mingguan'],
                  [false, 'Tanggal tertentu'],
                ] as [boolean, string][]
              ).map(([isW, text]) => {
                const selected = weekly === isW;
                return (
                  <Pressable
                    key={text}
                    disabled={fieldsLocked}
                    onPress={() => setWeekly(isW)}
                    style={{
                      flex: 1,
                      paddingVertical: 8,
                      borderRadius: 999,
                      alignItems: 'center',
                      backgroundColor: selected ? colors.accent : 'transparent',
                      opacity: fieldsLocked ? 0.5 : 1,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 13,
                        fontWeight: '800',
                        color: selected
                          ? colors.onAccent
                          : 'rgba(255,255,255,0.78)',
                      }}
                    >
                      {text}
                    </Text>
                  </Pressable>
                );
              })}
        </View>

        <PaperCard>
          {isActivity ? (
            <AppTextField
              label="Nama kegiatan (opsional)"
              value={label}
              onChangeText={setLabel}
              editable={!fieldsLocked}
              maxLength={120}
              placeholder={
                kind === 'blocked'
                  ? 'Contoh: Libur / Istirahat'
                  : 'Contoh: Kuliah Sistem Operasi'
              }
            />
          ) : null}

          {weekly ? (
            <View style={{ marginBottom: 14 }}>
              <Text
                style={[
                  uiTextStyles.bodySmall,
                  { color: colors.inkSecondary, marginBottom: 8, fontWeight: '700' },
                ]}
              >
                Pilih hari
              </Text>
              <View style={{ flexDirection: 'row', gap: 5 }}>
                {WEEKDAYS_SHORT_ID.map((dayShort, idx) => {
                  const selected = weekday === idx + 1;
                  return (
                    <Pressable
                      key={dayShort}
                      disabled={fieldsLocked}
                      onPress={() => setWeekday(idx + 1)}
                      style={{
                        flex: 1,
                        paddingVertical: 10,
                        borderRadius: 12,
                        alignItems: 'center',
                        backgroundColor: selected
                          ? colors.primary
                          : colors.surfaceMuted,
                        opacity: fieldsLocked ? 0.5 : 1,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: '800',
                          color: selected ? colors.onPrimary : colors.ink,
                        }}
                      >
                        {dayShort}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : (
            <View
              style={
                isDateRange
                  ? { flexDirection: 'row', gap: 10 }
                  : undefined
              }
            >
              <View style={isDateRange ? { flex: 1 } : undefined}>
                <DatePickerField
                  label={isDateRange ? 'Tgl mulai' : 'Tanggal (WIB)'}
                  dateKey={dateKey}
                  disabled={fieldsLocked}
                  onChange={(next) => {
                    setDateKey(next);
                    if (daysBetweenDateKeys(next, endDateKey) < 0) {
                      setEndDateKey(next);
                    }
                  }}
                />
              </View>
              {isDateRange ? (
                <View style={{ flex: 1 }}>
                  <DatePickerField
                    label="Tgl selesai"
                    dateKey={endDateKey}
                    disabled={fieldsLocked}
                    onChange={setEndDateKey}
                  />
                </View>
              ) : null}
            </View>
          )}

          {/* Side-by-Side Start & End Time */}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <TimePickerField
                label="Jam mulai"
                minuteOfDay={startMinute}
                onChange={setStartMinute}
                disabled={fieldsLocked}
              />
            </View>
            <View style={{ flex: 1 }}>
              <TimePickerField
                label="Jam selesai"
                minuteOfDay={endMinute}
                allowEndOfDay
                onChange={setEndMinute}
                disabled={fieldsLocked}
              />
            </View>
          </View>
        </PaperCard>
      </PageContent>
    </>
  );
}
