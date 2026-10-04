import { useEffect } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { Button, ControlledTextField, ErrorState, LoadingState, Screen } from '@/components';
import { t } from '@/i18n';
import { showError } from '@/lib/confirm';
import { adminErrorMessage } from '../errors';
import { useUpdateUser, useUsers } from '../hooks';
import { editUserSchema, type EditUserForm } from '../schemas';

export function EditUserScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const users = useUsers();
  const updateUser = useUpdateUser();
  const user = users.data?.find((u) => u.id === id);

  const { control, handleSubmit, reset } = useForm<EditUserForm>({
    resolver: zodResolver(editUserSchema),
    defaultValues: { fullName: '', phone: '' },
  });

  useEffect(() => {
    if (user) reset({ fullName: user.fullName, phone: user.phone ?? '' });
  }, [user, reset]);

  const onSubmit = handleSubmit(async (values) => {
    if (!user) return;
    try {
      await updateUser.mutateAsync({
        uid: user.id,
        fullName: values.fullName,
        phone: values.phone || null,
      });
      router.back();
    } catch (error) {
      showError(adminErrorMessage(error));
    }
  });

  if (users.isLoading)
    return (
      <Screen>
        <LoadingState />
      </Screen>
    );
  if (!user) {
    return (
      <Screen>
        <ErrorState
          title={t('admin.users.notFound')}
          description=""
          onRetry={() => void users.refetch()}
        />
      </Screen>
    );
  }

  return (
    <Screen scroll>
      <ControlledTextField
        control={control}
        name="fullName"
        label={t('common.name')}
        autoCapitalize="words"
      />
      <ControlledTextField
        control={control}
        name="phone"
        label={`${t('common.phone')} (${t('common.optional')})`}
        keyboardType="phone-pad"
      />
      <Button
        title={t('common.save')}
        loading={updateUser.isPending}
        onPress={() => void onSubmit()}
      />
    </Screen>
  );
}
