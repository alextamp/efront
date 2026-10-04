import { Stack } from 'expo-router';

import { useStackOptions } from '@/components';
import { t } from '@/i18n';

export default function AnnouncementsLayout() {
  return (
    <Stack screenOptions={useStackOptions()}>
      <Stack.Screen name="index" options={{ title: t('announcements.title') }} />
      <Stack.Screen name="form" options={{ title: t('announcements.newTitle') }} />
    </Stack>
  );
}
