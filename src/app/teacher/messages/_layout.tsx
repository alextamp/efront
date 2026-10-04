import { Stack } from 'expo-router';

import { useStackOptions } from '@/components';
import { t } from '@/i18n';

export default function MessagesLayout() {
  return (
    <Stack screenOptions={useStackOptions()}>
      <Stack.Screen name="index" options={{ title: t('messages.title') }} />
      <Stack.Screen name="new" options={{ title: t('messages.newTitle') }} />
      <Stack.Screen name="[id]" options={{ title: t('messages.title') }} />
      <Stack.Screen name="broadcast" options={{ title: t('messages.broadcastTitle') }} />
    </Stack>
  );
}
