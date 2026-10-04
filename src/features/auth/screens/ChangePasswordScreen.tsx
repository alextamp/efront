import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { Button, ControlledTextField, Text } from '@/components';
import { t } from '@/i18n';
import { changeOwnPassword, signOutUser } from '../api';
import { authErrorMessage } from '../errors';
import { changePasswordSchema, type ChangePasswordForm } from '../schemas';
import { AuthFrame } from './AuthLayoutFrame';

export function ChangePasswordScreen() {
  const [submitError, setSubmitError] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<ChangePasswordForm>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });

  const onSubmit = handleSubmit(async ({ currentPassword, newPassword }) => {
    setSubmitError(null);
    try {
      await changeOwnPassword(currentPassword, newPassword);
      // Το onSnapshot του προφίλ θα δει mustChangePassword=false και θα μας μεταφέρει στην αρχική.
    } catch (error) {
      setSubmitError(authErrorMessage(error));
    }
  });

  return (
    <AuthFrame title={t('auth.changePasswordTitle')} subtitle={t('auth.changePasswordSubtitle')}>
      <ControlledTextField
        control={control}
        name="currentPassword"
        label={t('auth.currentPassword')}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="current-password"
      />
      <ControlledTextField
        control={control}
        name="newPassword"
        label={t('auth.newPassword')}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="new-password"
      />
      <ControlledTextField
        control={control}
        name="confirmPassword"
        label={t('auth.confirmPassword')}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="new-password"
        onSubmitEditing={onSubmit}
      />
      {submitError ? (
        <Text color="danger" accessibilityLiveRegion="polite">
          {submitError}
        </Text>
      ) : null}
      <Button title={t('auth.changePasswordButton')} onPress={onSubmit} loading={isSubmitting} />
      <Button title={t('common.logout')} variant="ghost" onPress={() => void signOutUser()} />
    </AuthFrame>
  );
}
