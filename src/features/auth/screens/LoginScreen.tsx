import { useState } from 'react';
import { useRouter } from 'expo-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { Button, ControlledTextField, Text } from '@/components';
import { t } from '@/i18n';
import { signIn } from '../api';
import { authErrorMessage } from '../errors';
import { loginSchema, type LoginForm } from '../schemas';
import { AuthFrame } from './AuthLayoutFrame';

export function LoginScreen() {
  const router = useRouter();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = handleSubmit(async ({ email, password }) => {
    setSubmitError(null);
    try {
      await signIn(email, password);
      // Η πλοήγηση γίνεται αυτόματα από τα guards του root layout.
    } catch (error) {
      setSubmitError(authErrorMessage(error));
    }
  });

  return (
    <AuthFrame title={t('auth.loginTitle')} subtitle={t('auth.loginSubtitle')}>
      <ControlledTextField
        control={control}
        name="email"
        label={t('common.email')}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        autoCorrect={false}
        textContentType="username"
      />
      <ControlledTextField
        control={control}
        name="password"
        label={t('common.password')}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={onSubmit}
      />
      {submitError ? (
        <Text color="danger" accessibilityLiveRegion="polite">
          {submitError}
        </Text>
      ) : null}
      <Button title={t('auth.loginButton')} onPress={onSubmit} loading={isSubmitting} />
      <Button
        title={t('auth.forgotPassword')}
        variant="ghost"
        onPress={() => router.push('/forgot-password')}
      />
    </AuthFrame>
  );
}
