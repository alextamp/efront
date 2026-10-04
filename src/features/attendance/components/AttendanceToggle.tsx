import { memo } from 'react';
import { Pressable, View } from 'react-native';

import { Text } from '@/components';
import { t } from '@/i18n';
import { minTouchTarget, useTheme } from '@/theme';
import type { DraftMark } from '../summary';

type Status = DraftMark['status'];

const OPTIONS: { status: Status; short: string; label: string }[] = [
  { status: 'present', short: t('attendance.presentShort'), label: t('attendance.present') },
  { status: 'absent', short: t('attendance.absentShort'), label: t('attendance.absent') },
  { status: 'late', short: t('attendance.lateShort'), label: t('attendance.late') },
];

export interface AttendanceToggleProps {
  studentName: string;
  value: Status;
  onChange: (status: Status) => void;
}

/**
 * Τρία κουμπιά Π / Α / Κ ανά μαθητή. Επιλεγμένο: Π = μπλε μελάνι, Α = κόκκινο στυλό,
 * Κ = highlighter. Στόχοι αφής 48×48.
 */
export const AttendanceToggle = memo(function AttendanceToggle({
  studentName,
  value,
  onChange,
}: AttendanceToggleProps) {
  const { colors, radius, spacing } = useTheme();

  const fills: Record<Status, { bg: string; fg: string; border: string }> = {
    present: { bg: colors.primary, fg: colors.onPrimary, border: colors.primary },
    absent: { bg: colors.danger, fg: colors.onDanger, border: colors.danger },
    late: { bg: colors.highlighter, fg: colors.onHighlighter, border: colors.onHighlighter },
  };

  return (
    <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: spacing.sm }}>
      {OPTIONS.map((option) => {
        const selected = value === option.status;
        const fill = fills[option.status];
        return (
          <Pressable
            key={option.status}
            onPress={() => onChange(option.status)}
            accessibilityRole="radio"
            accessibilityLabel={`${studentName}: ${option.label}`}
            accessibilityState={{ selected }}
            style={{
              width: minTouchTarget,
              height: minTouchTarget,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: radius.md,
              borderWidth: selected ? 2 : 1,
              borderColor: selected ? fill.border : colors.border,
              backgroundColor: selected ? fill.bg : colors.surface,
            }}
          >
            <Text variant="bodyStrong" style={{ color: selected ? fill.fg : colors.textMuted }}>
              {option.short}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
});
