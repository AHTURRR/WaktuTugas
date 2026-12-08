import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { Platform, useColorScheme } from 'react-native';
import { getPlatformSecureStorage } from '../data/platformStorage';
import { ThemePreferenceStorage } from './themeStorage';
import {
  AppColors,
  DARK_COLORS,
  LIGHT_COLORS,
  ThemePreference,
} from './tokens';

interface ThemeContextValue {
  preference: ThemePreference;
  setPreference: (next: ThemePreference) => void;
  isDark: boolean;
  colors: AppColors;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function AppThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const storage = useMemo(
    () => new ThemePreferenceStorage(getPlatformSecureStorage()),
    [],
  );
  const [preference, setPreferenceState] = useState<ThemePreference>('system');

  useEffect(() => {
    let active = true;
    void storage.read().then((saved) => {
      if (active) setPreferenceState(saved);
    });
    return () => {
      active = false;
    };
  }, [storage]);

  const setPreference = useCallback(
    (next: ThemePreference) => {
      setPreferenceState(next);
      void storage.write(next);
    },
    [storage],
  );

  const value = useMemo<ThemeContextValue>(() => {
    const isDark =
      preference === 'dark' ||
      (preference === 'system' && systemScheme === 'dark');
    return {
      preference,
      setPreference,
      isDark,
      colors: isDark ? DARK_COLORS : LIGHT_COLORS,
    };
  }, [preference, setPreference, systemScheme]);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const root = document.documentElement;
    root.dataset.theme = value.isDark ? 'dark' : 'light';
    root.style.colorScheme = value.isDark ? 'dark' : 'light';
    if (document.body) {
      document.body.style.backgroundColor = value.colors.canvas;
    }
  }, [value.isDark, value.colors.canvas]);

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useAppTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useAppTheme harus dipanggil di dalam AppThemeProvider.');
  }
  return ctx;
}
