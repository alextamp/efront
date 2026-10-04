import Svg, { Line } from 'react-native-svg';

import { useTheme } from '@/theme';

/** Διακεκομμένος διαχωριστής μεταξύ γραμμών λίστας. */
export function Divider() {
  const { colors } = useTheme();
  return (
    <Svg
      width="100%"
      height={2}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Line
        x1={0}
        y1={1}
        x2="100%"
        y2={1}
        stroke={colors.dashed}
        strokeWidth={1}
        strokeDasharray="6 4"
      />
    </Svg>
  );
}
