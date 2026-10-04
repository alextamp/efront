import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useTheme } from '@/theme';
import { Text } from './Text';

export interface GradeCircleProps {
  /** Βαθμός στην κλίμακα 0–20. */
  score: number;
  size?: number;
}

/** Ελληνική μορφή αριθμού: 17.5 → "17,5". */
export function formatScore(score: number): string {
  return String(Math.round(score * 10) / 10).replace('.', ',');
}

// "Χειροποίητος" κύκλος: ξεκινά και τελειώνει με μικρή επικάλυψη, όπως όταν κυκλώνουμε με στυλό.
const CIRCLE_PATH =
  'M52 6 C80 5 95 24 93 49 C91 75 70 93 45 91 C20 89 6 70 8 45 C10 22 30 7 55 6 C63 5 69 7 74 11';

/** Βαθμός μέσα σε κόκκινο χειροποίητο κύκλο (χρώμα κόκκινου στυλό). */
export function GradeCircle({ score, size = 56 }: GradeCircleProps) {
  const { colors } = useTheme();
  const label = formatScore(score);
  return (
    <View
      accessible
      accessibilityLabel={`Βαθμός ${label} στα 20`}
      style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}
    >
      <Svg width={size} height={size} viewBox="0 0 100 100" style={{ position: 'absolute' }}>
        <Path
          d={CIRCLE_PATH}
          fill="none"
          stroke={colors.danger}
          strokeWidth={4}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
      <Text
        variant="subheading"
        style={{ color: colors.danger, fontSize: size * 0.34, lineHeight: size * 0.42 }}
      >
        {label}
      </Text>
    </View>
  );
}
