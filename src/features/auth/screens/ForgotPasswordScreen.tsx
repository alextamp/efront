import { useState } from 'react';
import { useRouter } from 'expo-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { Button, ControlledTextField, Text } from '@/components';
import { t } from '@/i18n';
import { requestPasswordReset } from '../api';
import { authErrorMessage } from '../errors';
import { forgotPasswordSchema, type ForgotPasswordForm } from '../schemas';
import { AuthFrame } from './AuthLayoutFrame';

export function ForgotPasswordScreen() {
  const router = useRouter();
  const [sent, setSent] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<ForgotPasswordForm>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = handleSubmit(async ({ email }) => {
    setSubmitError(null);
    try {
      await requestPasswordReset(email);
      setSent(true);
    } catch (error) {
      setSubmitError(authErrorMessage(error));
    }
  });

  return (
    <AuthFrame title={t('auth.forgotTitle')} subtitle={t('auth.forgotSubtitle')}>
      <ControlledTextField
        control={control}
        name="email"
        label={t('common.email')}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        autoCorrect={false}
      />
      {sent ? (
        <Text color="textMuted" accessibilityLiveRegion="polite">
          {t('auth.forgotSent')}
        </Text>
      ) : null}
      {submitError ? (
        <Text color="danger" accessibilityLiveRegion="polite">
          {submitError}
        </Text>
      ) : null}
      <Button title={t('auth.forgotButton')} onPress={onSubmit} loading={isSubmitting} />
      <Button title={t('auth.backToLogin')} variant="ghost" onPress={() => router.back()} />
    </AuthFrame>
  );
}
