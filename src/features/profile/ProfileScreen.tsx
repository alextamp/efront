import { Alert, View } from 'react-native';

import { Avatar, Badge, Button, Card, Screen, SectionTitle, Text } from '@/components';
import { t } from '@/i18n';
import { useThemePreference, useTheme, type ThemePreference } from '@/theme';
import { SchoolBrandingCard } from '@/features/admin/components/SchoolBrandingCard';
import { signOutUser, useProfile, useSchool } from '@/features/auth';

const options: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: t('profile.themeSystem') },
  { value: 'light', label: t('profile.themeLight') },
  { value: 'dark', label: t('profile.themeDark') },
];

export function ProfileScreen() {
  const profile = useProfile();
  const school = useSchool();
  const { spacing } = useTheme();
  const preference = useThemePreference((s) => s.preference);
  const setPreference = useThemePreference((s) => s.setPreference);

  if (!profile) return null;

  const confirmLogout = () =>
    Alert.alert(t('auth.logoutConfirmTitle'), t('auth.logoutConfirmMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.logout'), style: 'destructive', onPress: () => void signOutUser() },
    ]);

  return (
    <Screen scroll>
      <Card tiltSeed={profile.id} style={{ alignItems: 'center', gap: spacing.md }}>
        <Avatar name={profile.fullName} uri={profile.avatarUrl} size={72} />
        <Text variant="heading" style={{ textAlign: 'center' }}>
          {profile.fullName}
        </Text>
        <Badge label={t(`roles.${profile.role}`)} tone="primary" />
        {school ? (
          <Text color="textMuted" accessibilityLabel={`${t('branding.school')}: ${school.name}`}>
            {school.name}
          </Text>
        ) : null}
        <View style={{ alignItems: 'center' }}>
          <Text color="textMuted">{profile.email}</Text>
          {profile.phone ? <Text color="textMuted">{profile.phone}</Text> : null}
        </View>
      </Card>

      <Card style={{ gap: spacing.md }}>
        <SectionTitle>{t('profile.appearance')}</SectionTitle>
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          {options.map((option) => (
            <View key={option.value} style={{ flex: 1 }}>
              <Button
                title={option.label}
                variant={preference === option.value ? 'primary' : 'secondary'}
                onPress={() => setPreference(option.value)}
              />
            </View>
          ))}
        </View>
      </Card>

      {profile.role === 'admin' ? <SchoolBrandingCard /> : null}

      <Button title={t('common.logout')} variant="danger" onPress={confirmLogout} />
    </Screen>
  );
}
