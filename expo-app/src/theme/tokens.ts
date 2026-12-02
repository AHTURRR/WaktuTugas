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
 * WaktuTugas Brand Palette — Cobalt Blue -> Ocean Teal -> Leaf Green (Light Mode)
 * Terinspirasi langsung dari logo WaktuTugas (jam biru -> pita teal -> daun hijau).
 * Seluruh pasangan warna terverifikasi WCAG AA (>= 4.5:1).
 */
export const LIGHT_COLORS: AppColors = {
  canvas: '#F4F7FB',
  surface: '#FFFFFF',
  surfaceMuted: '#EBF1F7',
  ink: '#0B1A2E',
  inkSecondary: '#44566C',
  inkMuted: '#5D7087',
  border: '#DCE5F0',
  outline: '#C4D1E0',
  primary: '#0B5ED7',
  onPrimary: '#FFFFFF',
  primaryPressed: '#084BB0',
  primarySoft: '#E7F1FF',
  onPrimarySoft: '#084298',
  accent: '#0F766E',
  onAccent: '#FFFFFF',
  accentPressed: '#0B5D56',
  panel: '#0A192F',
  panelMuted: '#152B4A',
  onPanel: '#F8FAFC',
  nav: '#FFFFFF',
  onNav: '#5D7087',
  focus: '#0B5ED7',
  focusOnPanel: '#38BDF8',
  infoBg: '#E7F1FF',
  infoInk: '#084298',
  successBg: '#DCFCE7',
  successInk: '#15803D',
  warningBg: '#FEF3C7',
  warningInk: '#B45309',
  dangerBg: '#FEE2E2',
  dangerInk: '#B91C1C',
  dangerPressed: '#991B1B',
  onDanger: '#FFFFFF',
  gradientStart: '#0B5ED7',
  gradientMid: '#06B6D4',
  gradientEnd: '#22C55E',
  pastelAmberBg: '#FEF3C7',
  pastelAmberFg: '#B45309',
  pastelSkyBg: '#E0F2FE',
  pastelSkyFg: '#0369A1',
  pastelIndigoBg: '#E7F1FF',
  pastelIndigoFg: '#0B5ED7',
  pastelGreenBg: '#DCFCE7',
  pastelGreenFg: '#15803D',
};

/**
 * WaktuTugas Brand Palette — Midnight Navy, Luminous Cyan & Leaf Emerald (Dark Mode)
 * Terverifikasi WCAG AA (>= 4.5:1).
 */
export const DARK_COLORS: AppColors = {
  canvas: '#070D16',
  surface: '#0F1826',
  surfaceMuted: '#172336',
  ink: '#F1F5F9',
  inkSecondary: '#A8B8CC',
  inkMuted: '#8B9EB5',
  border: '#22324A',
  outline: '#334868',
  primary: '#38BDF8',
  onPrimary: '#051923',
  primaryPressed: '#0EA5E9',
  primarySoft: '#0F263D',
  onPrimarySoft: '#7DD3FC',
  accent: '#2DD4BF',
  onAccent: '#042019',
  accentPressed: '#14B8A6',
  panel: '#101E33',
  panelMuted: '#1B3152',
  onPanel: '#F8FAFC',
  nav: '#0B1320',
  onNav: '#8B9EB5',
  focus: '#38BDF8',
  focusOnPanel: '#4ADE80',
  infoBg: '#0F263D',
  infoInk: '#7DD3FC',
  successBg: '#0D291E',
  successInk: '#6EE7B7',
  warningBg: '#2D200B',
  warningInk: '#FCD34D',
  dangerBg: '#311418',
  dangerInk: '#FCA5A5',
  dangerPressed: '#F87171',
  onDanger: '#2A0A0D',
  gradientStart: '#38BDF8',
  gradientMid: '#2DD4BF',
  gradientEnd: '#4ADE80',
  pastelAmberBg: '#2D200B',
  pastelAmberFg: '#FBBF24',
  pastelSkyBg: '#0F263D',
  pastelSkyFg: '#38BDF8',
  pastelIndigoBg: '#162544',
  pastelIndigoFg: '#60A5FA',
  pastelGreenBg: '#0D291E',
  pastelGreenFg: '#4ADE80',
};

export const AppLayout = {
  space4: 4,
  space8: 8,
  space12: 12,
  space16: 16,
  page: 20,
  section: 24,
  radius: 18,
  miniCardRadius: 16,
  controlRadius: 12,
  pillRadius: 9999,
  navigationRadius: 22,
  panelRadius: 24,
  control: 44,
  fieldHeight: 50,
  navigationHeight: 68,
  contentWidth: 560,
  webContentWidth: 1140,
  sidebarWidth: 252,
  desktopBreakpoint: 920,
} as const;

export const AppFonts = {
  sans: 'PlusJakartaSans',
  mono: 'IBMPlexMono-Medium',
} as const;

export type ThemePreference = 'system' | 'light' | 'dark';
