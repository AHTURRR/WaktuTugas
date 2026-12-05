import React, { useEffect, useState } from 'react';
import { BackHandler, Text, View } from 'react-native';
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
  PageHeading,
  PaperCard,
  SelectChip,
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
  WEEKDAYS_ID,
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

  const heading = isActivity
    ? kind === 'blocked'
      ? 'Penutupan bertanggal'
      : weekly
        ? 'Aktivitas mingguan'
        : 'Aktivitas sekali'
    : weekly
      ? 'Rentang mingguan'
      : 'Rentang tambahan';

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
          headerBackVisible: !saving,
        }}
      />
      <PageContent
        actions={
          <FormActions
            label={saving ? 'Menyimpan…' : 'Simpan waktu'}
            saveDisabled={locked}
            cancelDisabled={locked}
            loading={saving}
            onSave={() => void handleSave()}
            onCancel={() => safeGoBack(router, '/(tabs)/time')}
          />
        }
      >
        <PageHeading
          title={
            isActivity
              ? 'Jaga ruang\nuntuk hidup.'
              : 'Sediakan waktu\nuntuk maju.'
          }
          subtitle={
            isActivity
              ? 'Kegiatan dan penutupan mengurangi waktu pengerjaan.'
              : 'Tentukan kapan tugas boleh dikerjakan.'
          }
        />

        <ErrorNotice message={localError ?? planner.error} />

        <PaperCard>
          {isActivity ? (
            <>
              <Text
                style={[
                  uiTextStyles.bodySmall,
                  { color: colors.inkSecondary, marginBottom: 8, fontWeight: '600' },
                ]}
              >
                Jenis kegiatan
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
                {(
                  [
                    ['routine', 'Rutin mingguan'],
                    ['event', 'Kegiatan sekali'],
                    ['blocked', 'Penutupan waktu'],
                  ] as [ActivityKind, string][]
                ).map(([k, text]) => (
                  <SelectChip
                    key={k}
                    label={text}
                    selected={kind === k}
                    disabled={fieldsLocked}
                    onPress={() => {
                      setKind(k);
                      setWeekly(k === 'routine');
                    }}
                  />
                ))}
              </View>
              <AppTextField
                label="Label kegiatan (opsional)"
                value={label}
                onChangeText={setLabel}
                editable={!fieldsLocked}
                maxLength={120}
                placeholder="Contoh: Kuliah Sistem Operasi"
              />
            </>
          ) : (
            <>
              <Text
                style={[
                  uiTextStyles.bodySmall,
                  { color: colors.inkSecondary, marginBottom: 8, fontWeight: '600' },
                ]}
              >
                Pola rentang
              </Text>
              <View style={{ flexDirection: 'row', gap: 8, marginBottom: 16 }}>
                <SelectChip
                  label="Tanggal tertentu"
                  selected={!weekly}
                  disabled={fieldsLocked}
                  onPress={() => setWeekly(false)}
                />
                <SelectChip
                  label="Mingguan"
                  selected={weekly}
                  disabled={fieldsLocked}
                  onPress={() => setWeekly(true)}
                />
              </View>
            </>
          )}

          {weekly ? (
            <View style={{ marginBottom: 16 }}>
              <Text
                style={[
                  uiTextStyles.bodySmall,
                  { color: colors.inkSecondary, marginBottom: 8, fontWeight: '600' },
                ]}
              >
                Hari setiap minggu *
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {WEEKDAYS_ID.map((dayName, idx) => (
                  <SelectChip
                    key={dayName}
                    label={dayName}
                    selected={weekday === idx + 1}
                    disabled={fieldsLocked}
                    onPress={() => setWeekday(idx + 1)}
                  />
                ))}
              </View>
            </View>
          ) : (
            <>
              <DatePickerField
                label={isDateRange ? 'Tanggal mulai (WIB)' : 'Tanggal (WIB)'}
                dateKey={dateKey}
                disabled={fieldsLocked}
                onChange={(next) => {
                  setDateKey(next);
                  if (daysBetweenDateKeys(next, endDateKey) < 0) {
                    setEndDateKey(next);
                  }
                }}
              />
              {isDateRange ? (
                <DatePickerField
                  label="Tanggal selesai (WIB)"
                  dateKey={endDateKey}
                  disabled={fieldsLocked}
                  onChange={setEndDateKey}
                />
              ) : null}
            </>
          )}

          <TimePickerField
            label="Jam mulai (WIB)"
            minuteOfDay={startMinute}
            onChange={setStartMinute}
            disabled={fieldsLocked}
          />
          <TimePickerField
            label="Jam selesai (WIB)"
            minuteOfDay={endMinute}
            allowEndOfDay
            onChange={setEndMinute}
            disabled={fieldsLocked}
          />
        </PaperCard>
      </PageContent>
    </>
  );
}
