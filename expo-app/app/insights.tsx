import React from 'react';
import { Text, View } from 'react-native';
import {
  EmptyState,
  FocusPanel,
  PageContent,
  PaperCard,
  SectionHeader,
  StatusBadge,
  uiTextStyles,
} from '../src/components/ui';
import { formatMinutesDuration } from '../src/planner/time';
import { usePlanner } from '../src/state/PlannerContext';
import { useAppTheme } from '../src/theme/ThemeContext';
import { AppLayout } from '../src/theme/tokens';

function calibrationMessage(factor: number): string {
  if (factor > 1.1) {
    return `Cenderung butuh ${Math.round((factor - 1) * 100)}% lebih lama dari perkiraan awal — beri ruang napas ekstra saat mencatat tugas.`;
  }
  if (factor < 0.9) {
    return `Biasanya selesai ${Math.round((1 - factor) * 100)}% lebih cepat dari perkiraan — estimasi Anda cukup longgar.`;
  }
  return 'Estimasi Anda sudah sangat realistis dan dekat dengan durasi pengerjaan nyata.';
}

export default function StudyInsightsScreen() {
  const planner = usePlanner();
  const { colors } = useAppTheme();
  const report = planner.studyInsights;

  const maxCourseMinutes =
    report.courseStats.length === 0
      ? 1
      : Math.max(1, ...report.courseStats.map((c) => c.focusMinutes));

  return (
    <PageContent>
      <FocusPanel
        eyebrow="REFLEKSI PRIBADI"
        icon="checkCircle"
        title={
          report.isEmpty
            ? 'Mulai catat\nlangkah Anda.'
            : formatMinutesDuration(report.totalCompletedMinutes)
        }
        description={
          report.isEmpty
            ? 'Selesaikan sesi belajar pertama untuk melihat pola fokus, konsistensi, dan akurasi estimasi Anda.'
            : `${report.totalCompletedSessions} sesi selesai · ${report.activeDaysLast14} hari aktif dalam 14 hari terakhir.`
        }
        footer={
          report.completionRatePercent !== null ? (
            <StatusBadge
              label={`Tingkat penyelesaian ${report.completionRatePercent}%`}
              tone={report.completionRatePercent >= 75 ? 'success' : 'info'}
              icon="checkCircle"
            />
          ) : undefined
        }
      />

      {report.isEmpty ? (
        <EmptyState
          title="Belum ada data refleksi"
          message="Setiap sesi yang Anda tutup akan memperkaya ringkasan ini secara otomatis tanpa sistem hukuman."
        />
      ) : (
        <>
          <PaperCard>
            <SectionHeader
              title="Konsistensi sehat"
              subtitle="Melihat kemajuan jujur Anda tanpa tekanan streak yang menghukum."
            />
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <MetricTile
                label="Sesi selesai"
                value={String(report.totalCompletedSessions)}
                color={colors.successInk}
              />
              <MetricTile
                label="Sesi terlewat"
                value={String(report.totalMissedSessions)}
                color={colors.warningInk}
              />
              <MetricTile
                label="Hari aktif (14 hr)"
                value={String(report.activeDaysLast14)}
                color={colors.primary}
              />
            </View>
          </PaperCard>

          {report.courseStats.length > 0 ? (
            <PaperCard>
              <SectionHeader
                title="Waktu fokus per mata kuliah"
                subtitle="Distribusi durasi fokus aktual atau rencana dari sesi yang selesai."
              />
              {report.courseStats.map((stat) => {
                const ratio = Math.min(1, stat.focusMinutes / maxCourseMinutes);
                return (
                  <View key={stat.courseLabel} style={{ marginBottom: 14 }}>
                    <View
                      style={{
                        flexDirection: 'row',
                        justifyContent: 'space-between',
                        marginBottom: 6,
                      }}
                    >
                      <Text
                        style={[
                          uiTextStyles.bodyMedium,
                          { color: colors.ink, fontWeight: '700', flex: 1 },
                        ]}
                      >
                        {stat.courseLabel}
                      </Text>
                      <Text
                        style={[
                          uiTextStyles.bodySmall,
                          { color: colors.inkSecondary },
                        ]}
                      >
                        {formatMinutesDuration(stat.focusMinutes)} (
                        {stat.completedSessions} sesi)
                      </Text>
                    </View>
                    <View
                      style={{
                        height: 8,
                        borderRadius: 999,
                        backgroundColor: colors.primarySoft,
                        overflow: 'hidden',
                      }}
                    >
                      <View
                        style={{
                          height: '100%',
                          width: `${Math.round(ratio * 100)}%`,
                          backgroundColor: colors.primary,
                          borderRadius: 999,
                        }}
                      />
                    </View>
                    {stat.realityFactor !== null ? (
                      <Text
                        style={[
                          uiTextStyles.bodySmall,
                          { color: colors.infoInk, marginTop: 4 },
                        ]}
                      >
                        Reality Factor: {stat.realityFactor.toFixed(2)}x
                      </Text>
                    ) : null}
                  </View>
                );
              })}
            </PaperCard>
          ) : null}

          {report.overallCalibration ? (
            <PaperCard color={colors.infoBg}>
              <Text
                style={[
                  uiTextStyles.titleMedium,
                  { color: colors.infoInk, fontWeight: '700' },
                ]}
              >
                Akurasi estimasi Anda (
                {report.overallCalibration.realityFactor.toFixed(2)}x)
              </Text>
              <Text
                style={[
                  uiTextStyles.bodySmall,
                  { color: colors.infoInk, marginTop: AppLayout.space4 },
                ]}
              >
                {calibrationMessage(report.overallCalibration.realityFactor)}
              </Text>
              <Text
                style={[
                  uiTextStyles.bodySmall,
                  { color: colors.inkSecondary, marginTop: AppLayout.space8 },
                ]}
              >
                Dihitung dari {report.overallCalibration.sampleCount} sampel sesi
                ({report.overallCalibration.totalActualMinutes} mnt aktual vs{' '}
                {report.overallCalibration.totalReducedMinutes} mnt pengurangan
                estimasi).
              </Text>
            </PaperCard>
          ) : null}
        </>
      )}
    </PageContent>
  );
}

function MetricTile({
  label,
  value,
  color,
}: {
  label: string;
  value: string;
  color: string;
}) {
  const { colors } = useAppTheme();
  return (
    <View style={{ flex: 1 }}>
      <Text style={[uiTextStyles.headlineSmall, { color }]}>{value}</Text>
      <Text style={[uiTextStyles.bodySmall, { color: colors.inkSecondary }]}>
        {label}
      </Text>
    </View>
  );
}
