import React from 'react';
import { Text, View } from 'react-native';
import { PaperCard, SectionHeader, StatusBadge, uiTextStyles } from './ui';
import { buildWeeklySummary } from '../planner/weeklySummary';
import {
  dateTimeLabel,
  dayMonthLabel,
  formatMinutesDuration,
  toWibParts,
} from '../planner/time';
import { usePlanner } from '../state/PlannerContext';
import { useAppTheme } from '../theme/ThemeContext';
import { AppLayout } from '../theme/tokens';

export function WeeklySummaryCard() {
  const planner = usePlanner();
  const { colors } = useAppTheme();
  const summary = buildWeeklySummary(planner.snapshot, planner.now);
  const endParts = toWibParts(summary.lastDayInclusive);
  const rangeLabel = `Sen ${dayMonthLabel(summary.weekStart)} – Min ${dayMonthLabel(summary.lastDayInclusive)} ${endParts.year} (WIB)`;

  return (
    <PaperCard>
      <SectionHeader title="Minggu ini" subtitle={rangeLabel} />

      {planner.isOfflineSnapshot ? (
        <View style={{ marginBottom: AppLayout.space8 }}>
          <StatusBadge
            label={
              planner.fetchedAt
                ? `Dari cache luring · ${dateTimeLabel(planner.fetchedAt)}`
                : 'Dari cache luring'
            }
            tone="warning"
            icon="alertCircle"
          />
        </View>
      ) : null}

      {summary.isEmpty ? (
        <Text style={[uiTextStyles.bodySmall, { color: colors.inkSecondary }]}>
          Belum ada sesi minggu ini.
        </Text>
      ) : (
        <>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'baseline',
              gap: 6,
              marginBottom: AppLayout.space8,
            }}
          >
            <Text style={[uiTextStyles.headlineSmall, { color: colors.ink }]}>
              {formatMinutesDuration(summary.scheduledMinutes)}
            </Text>
            <Text style={[uiTextStyles.bodySmall, { color: colors.inkMuted }]}>
              terjadwal
            </Text>
          </View>

          <View style={{ flexDirection: 'row', gap: 10 }}>
            <StatCol label="Selesai" value={String(summary.completedCount)} />
            <StatCol label="Terlewat" value={String(summary.missedCount)} />
            <StatCol label="Menunggu" value={String(summary.plannedCount)} />
          </View>

          {summary.cancelledCount > 0 ? (
            <Text
              style={[
                uiTextStyles.bodySmall,
                { color: colors.inkMuted, marginTop: 6 },
              ]}
            >
              {summary.cancelledCount} sesi dibatalkan.
            </Text>
          ) : null}
        </>
      )}
    </PaperCard>
  );
}

function StatCol({ label, value }: { label: string; value: string }) {
  const { colors } = useAppTheme();
  return (
    <View style={{ flex: 1 }}>
      <Text style={[uiTextStyles.titleLarge, { color: colors.ink }]}>
        {value}
      </Text>
      <Text style={[uiTextStyles.bodySmall, { color: colors.inkSecondary }]}>
        {label}
      </Text>
    </View>
  );
}
