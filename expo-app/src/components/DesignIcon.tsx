import React from 'react';
import { ColorValue, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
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
  | 'sun'
  | 'x'
  | 'sliders'
  | 'messageCircle'
  | 'camera'
  | 'image';

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

const ION_OUTLINE_MAP: Record<DesignIconName, IoniconName> = {
  home: 'grid-outline',
  tasks: 'checkbox-outline',
  clock: 'time-outline',
  calendar: 'calendar-outline',
  user: 'person-circle-outline',
  plus: 'add',
  check: 'checkmark',
  checkCircle: 'checkmark-circle',
  alertCircle: 'alert-circle',
  arrowRight: 'arrow-forward',
  chevronLeft: 'chevron-back',
  chevronRight: 'chevron-forward',
  refresh: 'refresh-outline',
  trash: 'trash-outline',
  logOut: 'log-out-outline',
  mail: 'mail-outline',
  eye: 'eye-outline',
  eyeOff: 'eye-off-outline',
  skipForward: 'play-skip-forward',
  play: 'play',
  pause: 'pause',
  square: 'stop',
  search: 'search-outline',
  filter: 'options-outline',
  copy: 'copy-outline',
  download: 'download-outline',
  upload: 'cloud-upload-outline',
  barChart: 'stats-chart-outline',
  bell: 'notifications-outline',
  link: 'open-outline',
  edit: 'create-outline',
  moon: 'moon-outline',
  sun: 'sunny-outline',
  x: 'close',
  sliders: 'options-outline',
  messageCircle: 'chatbubble-ellipses-outline',
  camera: 'camera-outline',
  image: 'images-outline',
};

const ION_FILLED_MAP: Partial<Record<DesignIconName, IoniconName>> = {
  home: 'grid',
  tasks: 'checkbox',
  clock: 'time',
  calendar: 'calendar',
  user: 'person-circle',
  barChart: 'stats-chart',
  bell: 'notifications',
  moon: 'moon',
  sun: 'sunny',
  messageCircle: 'chatbubble-ellipses',
  camera: 'camera',
  image: 'images',
};

export function DesignIcon({
  name,
  size = 20,
  color,
  filled = false,
}: {
  name: DesignIconName;
  size?: number;
  color?: ColorValue;
  filled?: boolean;
}) {
  const { colors } = useAppTheme();
  const resolved = typeof color === 'string' ? color : colors.inkSecondary;
  const glyph = (filled && ION_FILLED_MAP[name]) || ION_OUTLINE_MAP[name];
  return (
    <View
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
    >
      <Ionicons name={glyph} size={size} color={resolved} />
    </View>
  );
}
