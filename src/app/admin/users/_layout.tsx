import { Stack } from 'expo-router';

import { useStackOptions } from '@/components';
import { t } from '@/i18n';

export default function UsersLayout() {
  return (
    <Stack screenOptions={useStackOptions()}>
      <Stack.Screen name="index" options={{ title: t('admin.users.title') }} />
      <Stack.Screen name="new" options={{ title: t('admin.users.newTitle') }} />
      <Stack.Screen name="edit" options={{ title: t('admin.users.editTitle') }} />
      <Stack.Screen name="[id]" options={{ title: t('admin.users.detailTitle') }} />
    </Stack>
  );
}
