import { Pressable } from 'react-native';

import { minTouchTarget, useTheme } from '@/theme';
import { Text } from './Text';

export interface ChipProps {
  label: string;
  selected: boolean;
  onPress: () => void;
  accessibilityLabel?: string;
}

/** Επιλέξιμο "χαπάκι" για φίλτρα και επιλογές (π.χ. ρόλος, ημέρα). */
export function Chip({ label, selected, onPress, accessibilityLabel }: ChipProps) {
  const { colors, radius, spacing } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected }}
      style={{
        minHeight: minTouchTarget - 8,
        justifyContent: 'center',
        paddingHorizontal: spacing.lg,
        borderRadius: radius.pill,
        borderWidth: 1,
        borderColor: selected ? colors.primary : colors.border,
        backgroundColor: selected ? colors.primaryTint : colors.surface,
      }}
    >
      <Text variant="bodyStrong" style={{ color: selected ? colors.onPrimaryTint : colors.text }}>
        {label}
      </Text>
    </Pressable>
  );
}
