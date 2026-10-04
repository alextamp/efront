import type { ComponentProps } from 'react';
import type { Stack } from 'expo-router';

import { useTheme } from '@/theme';

type StackScreenOptions = NonNullable<ComponentProps<typeof Stack>['screenOptions']>;

/** Επιλογές header για nested Stack navigators, ώστε να ακολουθούν το θέμα της εφαρμογής. */
export function useStackOptions(): Extract<StackScreenOptions, object> {
  const { colors, fonts } = useTheme();
  return {
    headerStyle: { backgroundColor: colors.background },
    headerTitleStyle: { color: colors.text, fontFamily: fonts.serifBold, fontSize: 22 },
    headerTintColor: colors.primary,
    headerShadowVisible: false,
    headerBackButtonDisplayMode: 'minimal',
    contentStyle: { backgroundColor: colors.background },
  };
}
