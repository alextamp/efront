import { Stack } from 'expo-router';

import { useStackOptions } from '@/components';
import { t } from '@/i18n';

export default function ClassesLayout() {
  return (
    <Stack screenOptions={useStackOptions()}>
      <Stack.Screen name="index" options={{ title: t('admin.classes.title') }} />
      <Stack.Screen name="new" options={{ title: t('admin.classes.newTitle') }} />
      <Stack.Screen name="edit" options={{ title: t('admin.classes.editTitle') }} />
      <Stack.Screen name="[id]" options={{ title: t('admin.classes.detailTitle') }} />
    </Stack>
  );
}
