import { StyleSheet } from 'react-native';
import Svg, { Defs, Line, Pattern, Rect } from 'react-native-svg';

import { useTheme } from '@/theme';

/**
 * Φόντο τετραδίου: χαρτί, οριζόντιες γραμμές ανά 32px και κόκκινο περιθώριο στα 44px.
 * Σχεδιάζεται με ένα SVG pattern (1 στοιχείο, όχι δεκάδες Views), ώστε να είναι φθηνό.
 */
export function NotebookBackground() {
  const { colors, layout } = useTheme();
  return (
    <Svg
      style={StyleSheet.absoluteFill}
      width="100%"
      height="100%"
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Defs>
        <Pattern
          id="rules"
          width={layout.ruleSpacing}
          height={layout.ruleSpacing}
          patternUnits="userSpaceOnUse"
        >
          <Line
            x1={0}
            y1={layout.ruleSpacing - layout.ruleWidth / 2}
            x2={layout.ruleSpacing}
            y2={layout.ruleSpacing - layout.ruleWidth / 2}
            stroke={colors.ruleLine}
            strokeWidth={layout.ruleWidth}
          />
        </Pattern>
      </Defs>
      <Rect width="100%" height="100%" fill={colors.background} />
      <Rect width="100%" height="100%" fill="url(#rules)" />
      <Rect
        x={layout.marginLineX}
        y={0}
        width={layout.marginLineWidth}
        height="100%"
        fill={colors.marginLine}
      />
    </Svg>
  );
}
