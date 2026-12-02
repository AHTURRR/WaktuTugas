import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useAppTheme } from '../theme/ThemeContext';
import { AppLayout } from '../theme/tokens';

function SkeletonBlock({
  width = '100%',
  height = 14,
  borderRadius = 8,
}: {
  width?: number | `${number}%`;
  height?: number;
  borderRadius?: number;
}) {
  const { colors } = useAppTheme();
  const pulse = useSharedValue(0.45);

  useEffect(() => {
    pulse.value = withRepeat(
      withSequence(
        withTiming(0.95, { duration: 700 }),
        withTiming(0.45, { duration: 700 }),
      ),
      -1,
      false,
    );
  }, [pulse]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: pulse.value,
  }));

  return (
    <Animated.View
      style={[
        {
          width,
          height,
          borderRadius,
          backgroundColor: colors.surfaceMuted,
        },
        animStyle,
      ]}
    />
  );
}

export function KpiSkeleton() {
  const { colors } = useAppTheme();
  return (
    <View style={styles.kpiRow}>
      {[0, 1, 2].map((i) => (
        <View
          key={i}
          style={[
            styles.kpiTile,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.kpiTop}>
            <SkeletonBlock width={28} height={28} borderRadius={9} />
            <SkeletonBlock width={38} height={22} borderRadius={6} />
          </View>
          <SkeletonBlock width="70%" height={12} />
        </View>
      ))}
    </View>
  );
}

export function ListCardSkeleton({ rows = 3 }: { rows?: number }) {
  const { colors } = useAppTheme();
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      {Array.from({ length: rows }).map((_, idx) => (
        <View
          key={idx}
          style={[
            styles.row,
            idx < rows - 1 && {
              borderBottomWidth: 1,
              borderBottomColor: colors.border,
            },
          ]}
        >
          <SkeletonBlock width={68} height={46} borderRadius={12} />
          <View style={styles.rowBody}>
            <SkeletonBlock width="72%" height={15} />
            <SkeletonBlock width="46%" height={11} />
          </View>
          <SkeletonBlock width={58} height={24} borderRadius={999} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  kpiRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: AppLayout.space16,
  },
  kpiTile: {
    flex: 1,
    borderRadius: AppLayout.miniCardRadius,
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  kpiTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  card: {
    borderRadius: AppLayout.radius,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 6,
    marginBottom: AppLayout.space12,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
  },
  rowBody: {
    flex: 1,
    gap: 6,
  },
});
