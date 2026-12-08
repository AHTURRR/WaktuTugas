import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { DesignIcon } from '../../src/components/DesignIcon';
import {
  AppButton,
  AppTextField,
  Divider,
  ErrorNotice,
  Notice,
  PageContent,
  PageHeading,
  PaperCard,
  SectionHeader,
  StatusBadge,
  uiTextStyles,
} from '../../src/components/ui';
import { pickIcsDocument } from '../../src/data/icsFileIo';
import {
  IcsParseResult,
  parseIcsCalendar,
  segmentToBlockedActivity,
} from '../../src/planner/icsImport';
import { ValidationFormatError } from '../../src/planner/models';
import { shortDateLabel, timeLabel } from '../../src/planner/time';
import { usePlanner } from '../../src/state/PlannerContext';
import { markImportedCandidatesAsDuplicate } from '../../src/state/plannerHelpers';
import { useAppTheme } from '../../src/theme/ThemeContext';
import { AppLayout } from '../../src/theme/tokens';
import { safeGoBack } from '../../src/utils/navigation';

interface ImportOutcome {
  summary: string;
  succeeded: boolean;
  detail: string;
}

export default function CalendarImportScreen() {
  const planner = usePlanner();
  const router = useRouter();
  const { colors } = useAppTheme();

  const [fileName, setFileName] = useState<string | null>(null);
  const [pasteMode, setPasteMode] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [parseError, setParseError] = useState<string | null>(null);
  const [parseResult, setParseResult] = useState<IcsParseResult | null>(null);
  const [selectedIndices, setSelectedIndices] = useState<Set<number>>(new Set());
  const [saving, setSaving] = useState(false);
  const [outcomes, setOutcomes] = useState<ImportOutcome[]>([]);

  const locked = saving || planner.isPending || planner.isOfflineSnapshot;

  const parseRaw = (raw: string, labelName: string) => {
    setFileName(labelName);
    setParseError(null);
    setOutcomes([]);
    try {
      const parsed = parseIcsCalendar(raw, planner.snapshot.activities);
      setParseResult(parsed);
      const nextSelected = new Set<number>();
      parsed.candidates.forEach((c, idx) => {
        if (!c.isDuplicate) nextSelected.add(idx);
      });
      setSelectedIndices(nextSelected);
    } catch (e) {
      setParseResult(null);
      setSelectedIndices(new Set());
      setParseError(
        e instanceof ValidationFormatError || e instanceof Error
          ? e.message
          : 'File .ics tidak dapat dibaca.',
      );
    }
  };

  const handlePickFile = async () => {
    try {
      const picked = await pickIcsDocument();
      if (!picked) return;
      parseRaw(picked.content, picked.name);
    } catch {
      setParseError('Gagal memilih atau membaca file .ics dari perangkat.');
    }
  };

  const toggleIndex = (idx: number) => {
    if (parseResult?.candidates[idx]?.isDuplicate) return;
    setSelectedIndices((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const handleSaveSelected = async () => {
    if (!parseResult || selectedIndices.size === 0 || locked) return;
    setSaving(true);
    setOutcomes([]);
    const results: ImportOutcome[] = [];
    const savedIndices = new Set<number>();
    const ordered = [...selectedIndices].sort((a, b) => a - b);

    for (const idx of ordered) {
      const cand = parseResult.candidates[idx];
      if (!cand || cand.isDuplicate) continue;
      let savedSegs = 0;
      let failedMsg: string | null = null;

      for (let sIdx = 0; sIdx < cand.segments.length; sIdx++) {
        const seg = cand.segments[sIdx];
        const latestRev = planner.getLatestRevision();
        const act = segmentToBlockedActivity(
          seg,
          `ics-${latestRev + 1}-${idx}-${sIdx}`,
        );
        const ok = await planner.saveActivity(act, {
          expectedRevision: latestRev,
        });
        if (!ok) {
          failedMsg = planner.getLatestError() ?? 'Gagal menyimpan ke server.';
          break;
        }
        savedSegs++;
      }

      if (failedMsg) {
        results.push({
          summary: cand.summary,
          succeeded: false,
          detail:
            savedSegs > 0
              ? `${savedSegs}/${cand.segments.length} segmen tersimpan, sisanya gagal: ${failedMsg}`
              : failedMsg,
        });
      } else {
        savedIndices.add(idx);
        results.push({
          summary: cand.summary,
          succeeded: true,
          detail: `${savedSegs} segmen waktu terblokir tersimpan.`,
        });
      }
    }

    if (savedIndices.size > 0) {
      const updated = markImportedCandidatesAsDuplicate(
        parseResult.candidates,
        savedIndices,
        selectedIndices,
      );
      setParseResult({
        ...parseResult,
        candidates: updated.candidates,
      });
      setSelectedIndices(updated.selectedIndices);
    }

    setOutcomes(results);
    setSaving(false);
  };

  return (
    <PageContent
      actions={
        parseResult && parseResult.candidates.length > 0 ? (
          <AppButton
            label={
              saving
                ? 'Menyimpan…'
                : `Impor ${selectedIndices.size} acara terpilih`
            }
            icon="download"
            loading={saving}
            disabled={locked || selectedIndices.size === 0}
            onPress={() => void handleSaveSelected()}
          />
        ) : (
          <AppButton
            label="Kembali ke Waktu"
            secondary
            onPress={() => safeGoBack(router, '/(tabs)/time')}
          />
        )
      }
    >
      <PageHeading
        title="Impor kalender (.ics)"
        subtitle="Impor satu arah acara kalender menjadi waktu terblokir WIB agar jadwal belajar tidak bertabrakan."
      />

      <PaperCard>
        <View style={{ gap: 10 }}>
          <AppButton
            label={fileName ? `Pilih ulang (${fileName})` : 'Pilih file .ics'}
            icon="upload"
            disabled={locked}
            onPress={() => void handlePickFile()}
          />
          <AppButton
            label={pasteMode ? 'Sembunyikan tempel teks' : 'Atau tempel teks .ics'}
            secondary
            compact
            disabled={locked}
            onPress={() => setPasteMode((v) => !v)}
          />
        </View>

        {pasteMode ? (
          <View style={{ marginTop: AppLayout.space12 }}>
            <AppTextField
              label="Isi file iCalendar (.ics)"
              value={pasteText}
              onChangeText={setPasteText}
              multiline
              placeholder="BEGIN:VCALENDAR..."
            />
            <AppButton
              label="Analisis teks .ics"
              compact
              disabled={pasteText.trim().length === 0}
              onPress={() => parseRaw(pasteText, 'Teks .ics')}
            />
          </View>
        ) : null}
      </PaperCard>

      <ErrorNotice message={parseError} />

      {outcomes.length > 0 ? (
        <PaperCard>
          <SectionHeader title="Hasil penyimpanan impor" />
          {outcomes.map((o, idx) => (
            <View key={`${o.summary}-${idx}`} style={{ marginBottom: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <StatusBadge
                  label={o.succeeded ? 'Tersimpan' : 'Gagal'}
                  tone={o.succeeded ? 'success' : 'danger'}
                />
                <Text
                  style={[
                    uiTextStyles.bodyMedium,
                    { color: colors.ink, fontWeight: '700', flex: 1 },
                  ]}
                >
                  {o.summary}
                </Text>
              </View>
              <Text
                style={[
                  uiTextStyles.bodySmall,
                  { color: colors.inkSecondary, marginTop: 2 },
                ]}
              >
                {o.detail}
              </Text>
            </View>
          ))}
        </PaperCard>
      ) : null}

      {parseResult ? (
        <>
          <SectionHeader
            title={`Kandidat acara (${parseResult.candidates.length})`}
            subtitle="Pilih acara yang ingin ditambahkan sebagai waktu terblokir WIB."
          />
          {parseResult.candidates.length === 0 ? (
            <Notice
              title="Tidak ada acara yang dapat diimpor"
              message="Periksa daftar acara yang dilewati di bawah ini."
              tone="warning"
            />
          ) : (
            <PaperCard>
              {parseResult.candidates.map((cand, idx) => {
                const checked = selectedIndices.has(idx);
                return (
                  <View key={`${cand.uid}-${idx}`}>
                    <Pressable
                      disabled={locked || cand.isDuplicate}
                      onPress={() => toggleIndex(idx)}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'flex-start',
                        paddingVertical: 8,
                        opacity: cand.isDuplicate ? 0.65 : 1,
                      }}
                    >
                      <View
                        style={{
                          width: 22,
                          height: 22,
                          borderRadius: 6,
                          borderWidth: 1.5,
                          borderColor: checked ? colors.primary : colors.outline,
                          backgroundColor: checked
                            ? colors.primary
                            : 'transparent',
                          alignItems: 'center',
                          justifyContent: 'center',
                          marginRight: 12,
                          marginTop: 2,
                        }}
                      >
                        {checked ? (
                          <DesignIcon
                            name="check"
                            size={14}
                            color={colors.onPrimary}
                          />
                        ) : null}
                      </View>
                      <View style={{ flex: 1 }}>
                        <View
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            flexWrap: 'wrap',
                            gap: 6,
                          }}
                        >
                          <Text
                            style={[
                              uiTextStyles.titleMedium,
                              { color: colors.ink },
                            ]}
                          >
                            {cand.summary}
                          </Text>
                          {cand.isDuplicate ? (
                            <StatusBadge label="Duplikat" tone="warning" />
                          ) : null}
                        </View>
                        <Text
                          style={[
                            uiTextStyles.bodySmall,
                            { color: colors.inkSecondary, marginTop: 2 },
                          ]}
                        >
                          Sumber zona: {cand.sourceTimeZone}
                        </Text>
                        {cand.segments.map((seg, sIdx) => (
                          <Text
                            key={`${seg.date}-${sIdx}`}
                            style={[
                              uiTextStyles.mono,
                              {
                                color: colors.onPrimarySoft,
                                fontSize: 12,
                                marginTop: 4,
                              },
                            ]}
                          >
                            {shortDateLabel(seg.date)} ·{' '}
                            {timeLabel(seg.startMinute)}–
                            {timeLabel(seg.endMinute)} WIB
                          </Text>
                        ))}
                      </View>
                    </Pressable>
                    {idx < parseResult.candidates.length - 1 ? <Divider /> : null}
                  </View>
                );
              })}
            </PaperCard>
          )}

          {parseResult.skipped.length > 0 ? (
            <>
              <SectionHeader
                title={`Acara dilewati (${parseResult.skipped.length})`}
                subtitle="Acara berikut tidak diimpor untuk menjaga keakuratan jadwal."
              />
              <PaperCard color={colors.surfaceMuted}>
                {parseResult.skipped.map((sk, idx) => (
                  <View key={`${sk.summary}-${idx}`} style={{ marginBottom: 8 }}>
                    <Text
                      style={[
                        uiTextStyles.bodyMedium,
                        { color: colors.ink, fontWeight: '700' },
                      ]}
                    >
                      {sk.summary}
                    </Text>
                    <Text
                      style={[
                        uiTextStyles.bodySmall,
                        { color: colors.inkSecondary },
                      ]}
                    >
                      {sk.reason}
                    </Text>
                  </View>
                ))}
              </PaperCard>
            </>
          ) : null}
        </>
      ) : null}
    </PageContent>
  );
}
