export interface AppColors {
  readonly canvas: string;
  readonly surface: string;
  readonly surfaceMuted: string;
  readonly ink: string;
  readonly inkSecondary: string;
  readonly inkMuted: string;
  readonly border: string;
  readonly outline: string;
  readonly primary: string;
  readonly onPrimary: string;
  readonly primaryPressed: string;
  readonly primarySoft: string;
  readonly onPrimarySoft: string;
  readonly accent: string;
  readonly onAccent: string;
  readonly accentPressed: string;
  readonly panel: string;
  readonly panelMuted: string;
  readonly onPanel: string;
  readonly nav: string;
  readonly onNav: string;
  readonly focus: string;
  readonly focusOnPanel: string;
  readonly infoBg: string;
  readonly infoInk: string;
  readonly successBg: string;
  readonly successInk: string;
  readonly warningBg: string;
  readonly warningInk: string;
  readonly dangerBg: string;
  readonly dangerInk: string;
  readonly dangerPressed: string;
  readonly onDanger: string;
  readonly gradientStart: string;
  readonly gradientMid: string;
  readonly gradientEnd: string;
  readonly pastelAmberBg: string;
  readonly pastelAmberFg: string;
  readonly pastelSkyBg: string;
  readonly pastelSkyFg: string;
  readonly pastelIndigoBg: string;
  readonly pastelIndigoFg: string;
  readonly pastelGreenBg: string;
  readonly pastelGreenFg: string;
}

/**
 * iOS 27 Liquid Glass + Electric Cobalt / Butter Yellow / Midnight Ink — Light Mode
 * Latar putih sejuk (#F6F7FB / #FFFFFF), teks midnight ink (#131229),
 * Electric Cobalt (#3B49FF), Butter Yellow (#FFD426), pastel Blush/Mint/Periwinkle.
 * Seluruh pasangan kontras memenuhi WCAG AA (>= 4.5:1).
 */
export const LIGHT_COLORS: AppColors = {
  canvas: '#F6F7FB',
  surface: '#FFFFFF',
  surfaceMuted: '#EFEFF7',
  ink: '#131229',
  inkSecondary: '#4B4A68',
  inkMuted: '#727190',
  border: '#E4E5F2',
  outline: '#CBCDE3',
  primary: '#3B49FF',
  onPrimary: '#FFFFFF',
  primaryPressed: '#2C38DB',
  primarySoft: '#E7E9FF',
  onPrimarySoft: '#222DB8',
  accent: '#FFD426',
  onAccent: '#131229',
  accentPressed: '#EAC015',
  panel: '#131229',
  panelMuted: '#222044',
  onPanel: '#F8F9FF',
  nav: '#131229',
  onNav: '#9D9CBC',
  focus: '#3B49FF',
  focusOnPanel: '#FFD426',
  infoBg: '#E7E9FF',
  infoInk: '#2B38D6',
  successBg: '#D8F8E5',
  successInk: '#0F6E3C',
  warningBg: '#FFF4C2',
  warningInk: '#8A6100',
  dangerBg: '#FFE2EC',
  dangerInk: '#B81450',
  dangerPressed: '#970E40',
  onDanger: '#FFFFFF',
  gradientStart: '#3B49FF',
  gradientMid: '#636EFF',
  gradientEnd: '#FFD426',
  pastelAmberBg: '#FFF4C2',
  pastelAmberFg: '#946800',
  pastelSkyBg: '#FFD6EC',
  pastelSkyFg: '#B81450',
  pastelIndigoBg: '#DCE2FF',
  pastelIndigoFg: '#2B38D6',
  pastelGreenBg: '#C6F6D5',
  pastelGreenFg: '#0F6E3C',
};

/**
 * iOS 27 Liquid Glass + Deep Midnight Ink — Dark Mode (WCAG AA >= 4.5:1)
 */
export const DARK_COLORS: AppColors = {
  canvas: '#0E0D20',
  surface: '#171631',
  surfaceMuted: '#222146',
  ink: '#F6F7FF',
  inkSecondary: '#BDBCE0',
  inkMuted: '#8E8DB5',
  border: '#2D2B59',
  outline: '#424078',
  primary: '#5663FF',
  onPrimary: '#FFFFFF',
  primaryPressed: '#3B49FF',
  primarySoft: '#22255A',
  onPrimarySoft: '#C5CAFF',
  accent: '#FFD426',
  onAccent: '#131229',
  accentPressed: '#E6BD19',
  panel: '#1C1B3D',
  panelMuted: '#292854',
  onPanel: '#F8F9FF',
  nav: '#161530',
  onNav: '#9A99BF',
  focus: '#FFD426',
  focusOnPanel: '#FFD426',
  infoBg: '#22255A',
  infoInk: '#B8C0FF',
  successBg: '#123326',
  successInk: '#7CE8A8',
  warningBg: '#3B3010',
  warningInk: '#FFE066',
  dangerBg: '#42162A',
  dangerInk: '#FF9EC2',
  dangerPressed: '#FF75A8',
  onDanger: '#2A0817',
  gradientStart: '#5663FF',
  gradientMid: '#3B49FF',
  gradientEnd: '#FFD426',
  pastelAmberBg: '#3B3010',
  pastelAmberFg: '#FFD426',
  pastelSkyBg: '#42162A',
  pastelSkyFg: '#FF9EC2',
  pastelIndigoBg: '#22255A',
  pastelIndigoFg: '#B8C0FF',
  pastelGreenBg: '#123326',
  pastelGreenFg: '#7CE8A8',
};

export const AppLayout = {
  space4: 4,
  space8: 8,
  space12: 12,
  space16: 16,
  page: 20,
  section: 24,
  radius: 20,
  miniCardRadius: 16,
  controlRadius: 14,
  pillRadius: 9999,
  navigationRadius: 24,
  panelRadius: 24,
  control: 48,
  fieldHeight: 52,
  navigationHeight: 72,
  contentWidth: 580,
  webContentWidth: 1140,
  sidebarWidth: 256,
  desktopBreakpoint: 920,
} as const;

export const AppFonts = {
  sans: 'PlusJakartaSans',
  mono: 'IBMPlexMono-Medium',
} as const;

export type ThemePreference = 'system' | 'light' | 'dark';
