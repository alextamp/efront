import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';

import { formatScore } from '@/components';
import { useTheme } from '@/theme';
import { MAX_SCORE } from '../stats';

export interface ScorePoint {
  /** 'YYYY-MM-DD'. */
  date: string;
  score: number;
}

const HEIGHT = 170;
const PAD = { left: 30, right: 14, top: 14, bottom: 26 };

const shortDate = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

/** Γράφημα γραμμής της πορείας βαθμών στον χρόνο (κόκκινο στυλό), με οδηγούς στα 10 και 20. */
export function ScoreLineChart({ points }: { points: readonly ScorePoint[] }) {
  const { colors, fonts } = useTheme();
  const [width, setWidth] = useState(0);

  const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date));
  const innerW = Math.max(width - PAD.left - PAD.right, 1);
  const innerH = HEIGHT - PAD.top - PAD.bottom;
  const x = (i: number) =>
    PAD.left + (sorted.length === 1 ? innerW / 2 : (i / (sorted.length - 1)) * innerW);
  const y = (score: number) => PAD.top + (1 - score / MAX_SCORE) * innerH;

  const summary = sorted.map((p) => `${shortDate(p.date)}: ${formatScore(p.score)}`).join(', ');

  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      accessible
      accessibilityLabel={`Πορεία βαθμών. ${summary}`}
    >
      {width > 0 ? (
        <Svg width={width} height={HEIGHT}>
          {[0, 10, 20].map((tick) => (
            <Line
              key={tick}
              x1={PAD.left}
              x2={width - PAD.right}
              y1={y(tick)}
              y2={y(tick)}
              stroke={tick === 10 ? colors.marginLine : colors.dashed}
              strokeWidth={1}
              strokeDasharray="5 4"
            />
          ))}
          {[0, 10, 20].map((tick) => (
            <SvgText
              key={`l${tick}`}
              x={PAD.left - 6}
              y={y(tick) + 4}
              fontSize={12}
              fontFamily={fonts.sans}
              fill={colors.textMuted}
              textAnchor="end"
            >
              {tick}
            </SvgText>
          ))}
          {sorted.length > 1 ? (
            <Polyline
              points={sorted.map((p, i) => `${x(i)},${y(p.score)}`).join(' ')}
              fill="none"
              stroke={colors.danger}
              strokeWidth={2.5}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          ) : null}
          {sorted.map((p, i) => (
            <Circle key={`${p.date}-${i}`} cx={x(i)} cy={y(p.score)} r={4} fill={colors.danger} />
          ))}
          {sorted.length > 0 ? (
            <>
              <SvgText
                x={x(0)}
                y={HEIGHT - 6}
                fontSize={12}
                fontFamily={fonts.sans}
                fill={colors.textMuted}
                textAnchor={sorted.length > 1 ? 'start' : 'middle'}
              >
                {shortDate(sorted[0]?.date ?? '')}
              </SvgText>
              {sorted.length > 1 ? (
                <SvgText
                  x={x(sorted.length - 1)}
                  y={HEIGHT - 6}
                  fontSize={12}
                  fontFamily={fonts.sans}
                  fill={colors.textMuted}
                  textAnchor="end"
                >
                  {shortDate(sorted[sorted.length - 1]?.date ?? '')}
                </SvgText>
              ) : null}
            </>
          ) : null}
        </Svg>
      ) : null}
    </View>
  );
}
