import React from 'react';
import { Image, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { useAppTheme } from '../theme/ThemeContext';

const LOGO_SOURCE = require('../../assets/images/waktutugas-logo.jpg');

export function BrandLogo({
  size = 38,
  style,
}: {
  size?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useAppTheme();
  const radius = Math.round(size * 0.28);
  const innerSize = Math.round(size * 0.84);

  return (
    <View
      style={[
        styles.frame,
        {
          width: size,
          height: size,
          borderRadius: radius,
          borderColor: colors.border,
        },
        style,
      ]}
    >
      <Image
        source={LOGO_SOURCE}
        style={{
          width: innerSize,
          height: innerSize,
          borderRadius: Math.max(4, radius - 3),
        }}
        resizeMode="contain"
        accessibilityLabel="Logo WaktuTugas"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    flexShrink: 0,
  },
});
