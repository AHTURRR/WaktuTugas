import React from 'react';
import { ColorValue, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useAppTheme } from '../theme/ThemeContext';

export type DesignIconName =
  | 'home'
  | 'tasks'
  | 'clock'
  | 'calendar'
  | 'user'
  | 'plus'
  | 'check'
  | 'checkCircle'
  | 'alertCircle'
  | 'arrowRight'
  | 'chevronLeft'
  | 'chevronRight'
  | 'refresh'
  | 'trash'
  | 'logOut'
  | 'mail'
  | 'eye'
  | 'eyeOff'
  | 'skipForward'
  | 'play'
  | 'pause'
  | 'square'
  | 'search'
  | 'filter'
  | 'copy'
  | 'download'
  | 'upload'
  | 'barChart'
  | 'bell'
  | 'link'
  | 'edit'
  | 'moon'
  | 'x'
  | 'sliders'
  | 'messageCircle';

const FEATHER_MAP: Record<
  DesignIconName,
  React.ComponentProps<typeof Feather>['name']
> = {
  home: 'home',
  tasks: 'check-square',
  clock: 'clock',
  calendar: 'calendar',
  user: 'user',
  plus: 'plus',
  check: 'check',
  checkCircle: 'check-circle',
  alertCircle: 'alert-circle',
  arrowRight: 'arrow-right',
  chevronLeft: 'chevron-left',
  chevronRight: 'chevron-right',
  refresh: 'refresh-cw',
  trash: 'trash-2',
  logOut: 'log-out',
  mail: 'mail',
  eye: 'eye',
  eyeOff: 'eye-off',
  skipForward: 'skip-forward',
  play: 'play',
  pause: 'pause',
  square: 'square',
  search: 'search',
  filter: 'filter',
  copy: 'copy',
  download: 'download',
  upload: 'upload',
  barChart: 'bar-chart-2',
  bell: 'bell',
  link: 'external-link',
  edit: 'edit-2',
  moon: 'moon',
  x: 'x',
  sliders: 'sliders',
  messageCircle: 'message-circle',
};

export function DesignIcon({
  name,
  size = 20,
  color,
}: {
  name: DesignIconName;
  size?: number;
  color?: ColorValue;
}) {
  const { colors } = useAppTheme();
  const resolved = typeof color === 'string' ? color : colors.inkSecondary;
  return (
    <View
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
    >
      <Feather name={FEATHER_MAP[name]} size={size} color={resolved} />
    </View>
  );
}
