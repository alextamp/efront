import { View } from 'react-native';

import { formatScore, Text } from '@/components';
import { useTheme } from '@/theme';
import { MAX_SCORE, type SubjectAverage } from '../stats';

export interface AverageBarsProps {
  subjects: readonly SubjectAverage[];
  subjectNames: ReadonlyMap<string, string> | undefined;
}

/** Οριζόντιες μπάρες μέσου όρου ανά μάθημα στην κλίμακα 0–20 (μελάνι σε "χαρτί"). */
export function AverageBars({ subjects, subjectNames }: AverageBarsProps) {
  const { colors, spacing, radius } = useTheme();
  return (
    <View style={{ gap: spacing.md }}>
      {subjects.map((s) => {
        const name = subjectNames?.get(s.subjectId) ?? s.subjectId;
        const value = formatScore(s.average);
        return (
          <View
            key={s.subjectId}
            accessible
            accessibilityLabel={`${name}: μέσος όρος ${value} στα ${MAX_SCORE}`}
            style={{ gap: spacing.xs }}
          >
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text variant="bodyStrong">{name}</Text>
              <Text variant="subheading" color="danger">
                {value}
              </Text>
            </View>
            <View
              style={{
                height: 14,
                borderRadius: radius.sm,
                borderWidth: 1,
                borderColor: colors.border,
                backgroundColor: colors.surface,
                overflow: 'hidden',
              }}
            >
              <View
                style={{
                  width: `${(s.average / MAX_SCORE) * 100}%`,
                  height: '100%',
                  backgroundColor: colors.primary,
                }}
              />
            </View>
          </View>
        );
      })}
    </View>
  );
}
