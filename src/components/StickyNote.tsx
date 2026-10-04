import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { notebookTilt, tiltFor, useTheme } from '@/theme';
import { Text } from './Text';

export interface StickyNoteProps {
  /** Αν δοθεί, εμφανίζεται ως τίτλος (Alegreya). */
  title?: string;
  children: ReactNode;
  /** Η κλίση προκύπτει από αυτό το string (π.χ. id), ώστε να είναι σταθερή. */
  seed?: string;
  style?: StyleProp<ViewStyle>;
}

/** Κίτρινο χαρτάκι με σκιά και ελαφριά κλίση — για ανακοινώσεις και σημειώσεις. */
export function StickyNote({ title, children, seed = 'sticky', style }: StickyNoteProps) {
  const { colors, spacing, shadow } = useTheme();
  const tilt = tiltFor(seed, notebookTilt.stickyMax);

  return (
    <View
      style={[
        {
          backgroundColor: colors.sticky,
          padding: spacing.lg,
          gap: spacing.xs,
          transform: [{ rotate: `${tilt}deg` }],
          shadowColor: '#000000',
          ...shadow.sticky,
        },
        style,
      ]}
    >
      {title ? (
        <Text variant="subheading" style={{ color: colors.onSticky }}>
          {title}
        </Text>
      ) : null}
      {typeof children === 'string' ? (
        <Text variant="note" style={{ color: colors.onSticky }}>
          {children}
        </Text>
      ) : (
        children
      )}
    </View>
  );
}
