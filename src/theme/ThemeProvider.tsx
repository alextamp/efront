import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { Appearance, useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { useAuthStore } from '@/features/auth/store';
import { applyAccent } from './accent';
import { useBrandingStore } from './branding';
import { darkColors, lightColors, type ColorPalette } from './colors';
import { notebookFonts, notebookShadow } from './notebook';
import { layout, radius, spacing, typography } from './tokens';

export type ThemePreference = 'system' | 'light' | 'dark';

interface ThemePreferenceState {
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
}

export const useThemePreference = create<ThemePreferenceState>()(
  persist(
    (set) => ({
      preference: 'system',
      setPreference: (preference) => set({ preference }),
    }),
    {
      name: 'theme-preference',
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);

export interface Theme {
  isDark: boolean;
  colors: ColorPalette;
  spacing: typeof spacing;
  radius: typeof radius;
  typography: typeof typography;
  layout: typeof layout;
  fonts: typeof notebookFonts;
  shadow: typeof notebookShadow;
}

const ThemeContext = createContext<Theme | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const preference = useThemePreference((s) => s.preference);

  // Η επιλογή του χρήστη εφαρμόζεται στο native επίπεδο, ώστε και το StatusBar
  // και τα native components να ακολουθούν το ίδιο θέμα.
  useEffect(() => {
    Appearance.setColorScheme(preference === 'system' ? 'unspecified' : preference);
  }, [preference]);

  const scheme = useColorScheme();
  const isDark = scheme === 'dark';

  // Χρώμα σχολείου: του συνδεδεμένου χρήστη, αλλιώς του τελευταίου σχολείου (π.χ. στην οθόνη σύνδεσης).
  const schoolAccent = useAuthStore((a) =>
    a.status === 'ready' || a.status === 'mustChangePassword' ? a.school.accentColor : null,
  );
  const rememberedAccent = useBrandingStore((b) => b.last?.accentColor ?? null);
  const accent = schoolAccent ?? rememberedAccent;

  const theme = useMemo<Theme>(
    () => ({
      isDark,
      colors: applyAccent(isDark ? darkColors : lightColors, accent, isDark),
      spacing,
      radius,
      typography,
      layout,
      fonts: notebookFonts,
      shadow: notebookShadow,
    }),
    [isDark, accent],
  );

  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  const theme = useContext(ThemeContext);
  if (!theme) throw new Error('useTheme πρέπει να χρησιμοποιείται μέσα σε ThemeProvider');
  return theme;
}
