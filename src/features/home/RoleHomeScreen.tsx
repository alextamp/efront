import type { ComponentProps } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { Badge, Card, SchoolLogo, Screen, SectionTitle, Text } from '@/components';
import { LatestAnnouncements } from '@/features/announcements/LatestAnnouncements';
import { useProfile, useSchool } from '@/features/auth';
import { t } from '@/i18n';
import { formatWeekdayDate } from '@/lib/date';
import { useTheme } from '@/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

type QuickHref =
  '/teacher/classes/take' | '/teacher/classes/homework-pick' | '/teacher/messages/broadcast';

const teacherActions: {
  icon: IconName;
  label: string;
  href?: QuickHref;
}[] = [
  { icon: 'checkbox-outline', label: t('home.takeAttendance'), href: '/teacher/classes/take' },
  { icon: 'book-outline', label: t('home.postHomework'), href: '/teacher/classes/homework-pick' },
  {
    icon: 'chatbubbles-outline',
    label: t('home.messageClass'),
    href: '/teacher/messages/broadcast',
  },
  { icon: 'megaphone-outline', label: t('home.newAnnouncement') },
];

function greeting(name: string): string {
  const hour = new Date().getHours();
  if (hour < 12) return t('greeting.morning', { name });
  if (hour < 20) return t('greeting.afternoon', { name });
  return t('greeting.evening', { name });
}

/** Προσωρινή αρχική οθόνη. Τα widgets κάθε ρόλου προστίθενται στις επόμενες φάσεις. */
export function RoleHomeScreen() {
  const profile = useProfile();
  const school = useSchool();
  const router = useRouter();
  const { colors, spacing } = useTheme();
  if (!profile) return null;
  const firstName = profile.fullName.split(' ')[0] ?? profile.fullName;

  return (
    <Screen scroll>
      {school ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
          <SchoolLogo name={school.name} logoUrl={school.logoUrl} size={40} />
          <Text variant="subheading" color="textMuted" style={{ flex: 1 }} numberOfLines={1}>
            {school.name}
          </Text>
        </View>
      ) : null}
      <View style={{ gap: spacing.xs }}>
        <Text variant="title" accessibilityRole="header">
          {greeting(firstName)}
        </Text>
        <Text color="textMuted">{formatWeekdayDate(new Date())}</Text>
      </View>

      {profile.role === 'teacher' ? (
        <View style={{ gap: spacing.md }}>
          <SectionTitle>{t('home.quickActions')}</SectionTitle>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md }}>
            {teacherActions.map((action) => {
              const href = action.href;
              return (
                <Card
                  key={action.label}
                  tiltSeed={action.label}
                  onPress={href ? () => router.push(href) : undefined}
                  accessibilityLabel={action.label}
                  style={{
                    flexBasis: '47%',
                    flexGrow: 1,
                    gap: spacing.sm,
                    alignItems: 'flex-start',
                  }}
                >
                  <Ionicons name={action.icon} size={28} color={colors.primary} />
                  <Text variant="bodyStrong">{action.label}</Text>
                  {action.href ? null : <Badge label={t('common.soon')} />}
                </Card>
              );
            })}
          </View>
        </View>
      ) : (
        <Card>
          <Text color="textMuted">{t('home.comingSoon')}</Text>
        </Card>
      )}
      {profile.role !== 'admin' ? <LatestAnnouncements /> : null}
    </Screen>
  );
}
