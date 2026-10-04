import { useState } from 'react';
import { Alert, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation } from '@tanstack/react-query';

import { Button, Chip, ErrorState, LoadingState, Screen, Text, TextField } from '@/components';
import { useProfile } from '@/features/auth';
import { useTeacherClasses } from '@/features/courses/hooks';
import { t } from '@/i18n';
import { showError } from '@/lib/confirm';
import { sendClassBroadcast } from '@/lib/functions';
import { messageThreadHref } from '@/lib/routes';
import { useTheme } from '@/theme';

/** Μήνυμα προς ολόκληρο το τμήμα (μαθητές και γονείς). Ένα μόνιμο νήμα ανά τμήμα. */
export function BroadcastScreen() {
  const profile = useProfile();
  const router = useRouter();
  const { spacing } = useTheme();
  const classes = useTeacherClasses(profile?.id ?? '');
  const [classId, setClassId] = useState<string | undefined>();
  const [body, setBody] = useState('');

  const send = useMutation({
    mutationFn: async (input: { classId: string; body: string }) =>
      (await sendClassBroadcast(input)).data,
    onSuccess: ({ conversationId, recipients }) => {
      Alert.alert(t('messages.broadcastSent', { count: recipients }), undefined, [
        {
          text: t('common.done'),
          onPress: () => profile && router.replace(messageThreadHref(profile.role, conversationId)),
        },
      ]);
    },
    onError: () => showError(t('messages.sendFailed')),
  });

  if (!profile) return null;
  if (classes.isLoading)
    return (
      <Screen>
        <LoadingState />
      </Screen>
    );
  if (classes.isError)
    return (
      <Screen>
        <ErrorState onRetry={() => void classes.refetch()} />
      </Screen>
    );

  const selected = classId ?? (classes.data?.length === 1 ? classes.data[0]?.id : undefined);

  return (
    <Screen scroll>
      <View style={{ gap: spacing.sm }}>
        <Text variant="bodyStrong">{t('messages.pickClass')}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {(classes.data ?? []).map((c) => (
            <Chip
              key={c.id}
              label={c.name}
              selected={c.id === selected}
              onPress={() => setClassId(c.id)}
            />
          ))}
        </View>
      </View>
      <TextField
        label={t('messages.classMessage')}
        value={body}
        onChangeText={setBody}
        placeholder={t('messages.classMessagePlaceholder')}
        multiline
        numberOfLines={5}
        textAlignVertical="top"
        maxLength={2000}
      />
      <Button
        title={t('messages.send')}
        loading={send.isPending}
        disabled={!selected || body.trim().length === 0}
        onPress={() => selected && send.mutate({ classId: selected, body: body.trim() })}
      />
    </Screen>
  );
}
