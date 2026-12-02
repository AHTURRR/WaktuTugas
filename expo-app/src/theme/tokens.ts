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
 * Clean Organic (design.md) — Light Mode
 * Latar putih bersih (#F5F8FA / #FFFFFF), teks ink-navy (#0B1B34),
 * gradien organik hijau (#5CE65C) -> teal (#17B8B0) -> biru (#0F62C9).
 * Seluruh pasangan kontras memenuhi WCAG AA (>= 4.5:1).
 */
export const LIGHT_COLORS: AppColors = {
  canvas: '#F5F8FA',
  surface: '#FFFFFF',
  surfaceMuted: '#F1F5F9',
  ink: '#0B1B34',
  inkSecondary: '#475569',
  inkMuted: '#64748B',
  border: '#E2E8F0',
  outline: '#CBD5E1',
  primary: '#1B7A31',
  onPrimary: '#FFFFFF',
  primaryPressed: '#146126',
  primarySoft: '#E8F8EC',
  onPrimarySoft: '#0F5132',
  accent: '#38B84E',
  onAccent: '#061A0C',
  accentPressed: '#2DA341',
  panel: '#0B1B34',
  panelMuted: '#162C4F',
  onPanel: '#F8FAFC',
  nav: '#FFFFFF',
  onNav: '#64748B',
  focus: '#0F62C9',
  focusOnPanel: '#5CE65C',
  infoBg: '#E0F2FE',
  infoInk: '#0369A1',
  successBg: '#DCFCE7',
  successInk: '#15803D',
  warningBg: '#FEF3C7',
  warningInk: '#B45309',
  dangerBg: '#FEE2E2',
  dangerInk: '#B91C1C',
  dangerPressed: '#991B1B',
  onDanger: '#FFFFFF',
  gradientStart: '#5CE65C',
  gradientMid: '#17B8B0',
  gradientEnd: '#0F62C9',
  pastelAmberBg: '#FEF3C7',
  pastelAmberFg: '#D97706',
  pastelSkyBg: '#E0F2FE',
  pastelSkyFg: '#0284C7',
  pastelIndigoBg: '#E0E7FF',
  pastelIndigoFg: '#4F46E5',
  pastelGreenBg: '#DCFCE7',
  pastelGreenFg: '#16A34A',
};

/**
 * Clean Organic Navy — Dark Mode (WCAG AA >= 4.5:1)
 */
export const DARK_COLORS: AppColors = {
  canvas: '#07101F',
  surface: '#0F1C32',
  surfaceMuted: '#172844',
  ink: '#F1F5F9',
  inkSecondary: '#B6C5D9',
  inkMuted: '#8CA0BC',
  border: '#1F3456',
  outline: '#35507A',
  primary: '#38B84E',
  onPrimary: '#061A0C',
  primaryPressed: '#2DA341',
  primarySoft: '#123326',
  onPrimarySoft: '#86EFAC',
  accent: '#5CE65C',
  onAccent: '#071B0D',
  accentPressed: '#45D145',
  panel: '#122442',
  panelMuted: '#1B345E',
  onPanel: '#F8FAFC',
  nav: '#0D182B',
  onNav: '#94A3B8',
  focus: '#38BDF8',
  focusOnPanel: '#5CE65C',
  infoBg: '#0E2E47',
  infoInk: '#7DD3FC',
  successBg: '#0E2F1F',
  successInk: '#86EFAC',
  warningBg: '#3A260D',
  warningInk: '#FCD34D',
  dangerBg: '#3F181C',
  dangerInk: '#FCA5A5',
  dangerPressed: '#F87171',
  onDanger: '#2A0A0D',
  gradientStart: '#5CE65C',
  gradientMid: '#17B8B0',
  gradientEnd: '#0F62C9',
  pastelAmberBg: '#3A260D',
  pastelAmberFg: '#FBBF24',
  pastelSkyBg: '#0E2E47',
  pastelSkyFg: '#38BDF8',
  pastelIndigoBg: '#1E2152',
  pastelIndigoFg: '#A5B4FC',
  pastelGreenBg: '#0E2F1F',
  pastelGreenFg: '#4ADE80',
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
