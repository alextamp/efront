import { View } from 'react-native';

import { useTheme } from '@/theme';
import { Text } from './Text';

/** Τίτλος ενότητας με υπογράμμιση στο χρώμα του κόκκινου περιθωρίου. */
export function SectionTitle({ children }: { children: string }) {
  const { colors, layout } = useTheme();
  return (
    <View style={{ alignSelf: 'flex-start' }}>
      <Text variant="subheading" accessibilityRole="header">
        {children}
      </Text>
      <View
        style={{
          height: layout.sectionUnderline,
          backgroundColor: colors.marginLine,
          marginTop: 2,
        }}
      />
    </View>
  );
}
