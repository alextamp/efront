import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import type { ReactNode } from 'react';

import { tiltFor, useTheme } from '@/theme';

export interface CardProps {
  children: ReactNode;
  onPress?: () => void;
  accessibilityLabel?: string;
  /**
   * Αν δοθεί, η κάρτα παίρνει ελαφριά κλίση (−1° … +1°) που προκύπτει από αυτό το string.
   * Να χρησιμοποιείται σε κάρτες προβολής, όχι σε φόρμες.
   */
  tiltSeed?: string;
  style?: StyleProp<ViewStyle>;
}

/** "Λευκό χαρτί": κάρτα με περίγραμμα 1px και διακριτική σκιά. */
export function Card({ children, onPress, accessibilityLabel, tiltSeed, style }: CardProps) {
  const { colors, radius, spacing, layout, shadow } = useTheme();
  const base: ViewStyle = {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: layout.cardBorderWidth,
    borderRadius: radius.sm,
    padding: spacing.lg,
    shadowColor: '#000000',
    ...shadow.card,
    ...(tiltSeed ? { transform: [{ rotate: `${tiltFor(tiltSeed)}deg` }] } : null),
  };

  if (!onPress) return <View style={[base, style]}>{children}</View>;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [base, { opacity: pressed ? 0.85 : 1 }, style]}
    >
      {children}
    </Pressable>
  );
}
