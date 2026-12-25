import React, { useEffect, useRef, useState } from 'react';
import { Animated, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { WeeklyWrappedModal } from '../src/components/WeeklyWrappedModal';
import {
  AppButton,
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
  const router = useRouter();
  const { colors, isDark } = useAppTheme();
  const params = useLocalSearchParams<{ wrapped?: string | string[] }>();
  const [wrappedOpen, setWrappedOpen] = useState(false);
  const report = planner.studyInsights;

  useEffect(() => {
    const raw = Array.isArray(params.wrapped)
      ? params.wrapped[0]
      : params.wrapped;
    if (raw === '1') {
      setWrappedOpen(true);
      router.setParams({ wrapped: undefined });
    }
  }, [params.wrapped, router]);

  const maxCourseMinutes =
    report.courseStats.length === 0
      ? 1
      : Math.max(1, ...report.courseStats.map((c) => c.focusMinutes));

  return (
    <>
    <PageContent>
      <FocusPanel
        useBrandLogo
        eyebrow="WAWASAN"
        icon="checkCircle"
        title={
          report.isEmpty
            ? 'Belum ada sesi'
            : formatMinutesDuration(report.totalCompletedMinutes)
        }
        description={
          report.isEmpty
            ? 'Selesaikan sesi pertama untuk melihat ringkasan.'
            : `${report.totalCompletedSessions} sesi · ${report.activeDaysLast14} hari aktif (14h)`
        }
        footer={
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 8,
            }}
          >
            {report.completionRatePercent !== null ? (
              <StatusBadge
                label={`Selesai ${report.completionRatePercent}%`}
                tone={report.completionRatePercent >= 75 ? 'success' : 'info'}
                icon="checkCircle"
              />
            ) : null}
            <AppButton
              label="Kartu Wrapped"
              icon="upload"
              highlighted
              compact
              onPress={() => setWrappedOpen(true)}
            />
          </View>
        }
      />

      {report.isEmpty ? (
        <EmptyState
          title="Belum ada data"
          message="Tutup sesi belajar untuk mulai mengisi wawasan."
        />
      ) : (
        <>
          <PaperCard>
            <SectionHeader
              title="Konsistensi"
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
                color={isDark ? colors.onPrimarySoft : colors.primary}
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
                    <AnimatedBar ratio={ratio} color={colors.primary} trackColor={colors.primarySoft} />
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
    <WeeklyWrappedModal
      visible={wrappedOpen}
      onClose={() => setWrappedOpen(false)}
    />
    </>
  );
}

function AnimatedBar({
  ratio,
  color,
  trackColor,
}: {
  ratio: number;
  color: string;
  trackColor: string;
}) {
  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(progress, {
      toValue: Math.max(0.04, Math.min(1, ratio)),
      duration: 420,
      useNativeDriver: false,
    }).start();
  }, [progress, ratio]);

  const width = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <View
      style={{
        height: 8,
        borderRadius: 999,
        backgroundColor: trackColor,
        overflow: 'hidden',
      }}
    >
      <Animated.View
        style={{
          height: '100%',
          backgroundColor: color,
          borderRadius: 999,
          width,
        }}
      />
    </View>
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
