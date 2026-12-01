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
}

export const LIGHT_COLORS: AppColors = {
  canvas: '#F3F5FA',
  surface: '#FCFCFF',
  surfaceMuted: '#E9EEF8',
  ink: '#17213A',
  inkSecondary: '#44516A',
  inkMuted: '#5B6880',
  border: '#DDE4F0',
  outline: '#6B7890',
  primary: '#2145C9',
  onPrimary: '#FCFCFF',
  primaryPressed: '#1938A5',
  primarySoft: '#E7EDFF',
  onPrimarySoft: '#20335F',
  accent: '#2145C9',
  onAccent: '#FCFCFF',
  accentPressed: '#1938A5',
  panel: '#202A68',
  onPanel: '#EAF0FF',
  nav: '#FCFCFF',
  onNav: '#52607A',
  focus: '#315CFD',
  focusOnPanel: '#82D7F8',
  infoBg: '#E3F2FC',
  infoInk: '#1B4D6C',
  successBg: '#DCFCE7',
  successInk: '#166534',
  warningBg: '#FEF3C7',
  warningInk: '#92400E',
  dangerBg: '#FEE2E2',
  dangerInk: '#B91C1C',
  dangerPressed: '#991B1B',
  onDanger: '#FFFFFA',
};

export const DARK_COLORS: AppColors = {
  canvas: '#101815',
  surface: '#17231E',
  surfaceMuted: '#22312A',
  ink: '#EEF4EC',
  inkSecondary: '#C1CEC5',
  inkMuted: '#A6B7AC',
  border: '#34463D',
  outline: '#829588',
  primary: '#A5D3B6',
  onPrimary: '#11261B',
  primaryPressed: '#8CB99D',
  primarySoft: '#263D31',
  onPrimarySoft: '#CDEBD8',
  accent: '#D7ED98',
  onAccent: '#183D36',
  accentPressed: '#C7DF83',
  panel: '#213C32',
  onPanel: '#EDF3DF',
  nav: '#132820',
  onNav: '#EDF3DF',
  focus: '#B9E9C9',
  focusOnPanel: '#D7ED98',
  infoBg: '#1C3544',
  infoInk: '#B7E1F8',
  successBg: '#183826',
  successInk: '#A9E6B9',
  warningBg: '#3C2B16',
  warningInk: '#F9D790',
  dangerBg: '#472521',
  dangerInk: '#FFC4BC',
  dangerPressed: '#F2ABA3',
  onDanger: '#321311',
};

export const AppLayout = {
  space4: 4,
  space8: 8,
  space12: 12,
  space16: 16,
  page: 20,
  section: 24,
  radius: 20,
  controlRadius: 12,
  navigationRadius: 24,
  panelRadius: 28,
  control: 48,
  fieldHeight: 56,
  navigationHeight: 72,
  contentWidth: 560,
} as const;

export const AppFonts = {
  sans: 'PlusJakartaSans',
  mono: 'IBMPlexMono-Medium',
} as const;

export type ThemePreference = 'system' | 'light' | 'dark';
