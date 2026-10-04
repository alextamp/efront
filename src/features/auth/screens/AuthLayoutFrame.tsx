import type { ReactNode } from 'react';
import { View } from 'react-native';

import { SchoolLogo, Screen, Text } from '@/components';
import { useBrandingStore, useTheme } from '@/theme';

/** Κοινό πλαίσιο για τις οθόνες σύνδεσης/επαναφοράς/αλλαγής κωδικού. */
export function AuthFrame({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  const { spacing } = useTheme();
  const school = useBrandingStore((b) => b.last);
  return (
    <Screen scroll edges={['top', 'bottom', 'left', 'right']}>
      <View style={{ flex: 1, justifyContent: 'center', gap: spacing.xl }}>
        {school ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
            <SchoolLogo name={school.name} logoUrl={school.logoUrl} size={56} />
            <Text variant="heading" style={{ flex: 1 }}>
              {school.name}
            </Text>
          </View>
        ) : null}
        <View style={{ gap: spacing.sm }}>
          <Text variant="title" accessibilityRole="header">
            {title}
          </Text>
          <Text color="textMuted">{subtitle}</Text>
        </View>
        <View style={{ gap: spacing.lg }}>{children}</View>
      </View>
    </Screen>
  );
}
