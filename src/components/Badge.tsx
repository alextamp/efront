import { View } from 'react-native';

import { useTheme } from '@/theme';
import { Text } from './Text';

export type BadgeTone = 'neutral' | 'primary' | 'success' | 'warning' | 'danger';

export interface BadgeProps {
  label: string;
  tone?: BadgeTone;
}

export function Badge({ label, tone = 'neutral' }: BadgeProps) {
  const { colors, radius, spacing, fonts } = useTheme();
  const palette = {
    neutral: { bg: colors.surfaceAlt, fg: colors.textMuted },
    primary: { bg: colors.primaryTint, fg: colors.onPrimaryTint },
    success: { bg: colors.successTint, fg: colors.onSuccessTint },
    warning: { bg: colors.warningTint, fg: colors.onWarningTint },
    danger: { bg: colors.dangerTint, fg: colors.onDangerTint },
  }[tone];

  return (
    <View
      style={{
        alignSelf: 'flex-start',
        backgroundColor: palette.bg,
        borderRadius: radius.pill,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.xs,
      }}
    >
      <Text variant="caption" style={{ color: palette.fg, fontFamily: fonts.sansBold }}>
        {label}
      </Text>
    </View>
  );
}
