import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { Button, Chip, ControlledTextField, Screen, Text } from '@/components';
import { t } from '@/i18n';
import { showError } from '@/lib/confirm';
import { useTheme } from '@/theme';
import type { Role } from '@/types/user';
import { CredentialsCard } from '../components/CredentialsCard';
import { adminErrorMessage } from '../errors';
import { useCreateUser } from '../hooks';
import { createUserSchema, type CreateUserForm } from '../schemas';

const ROLES: Role[] = ['student', 'parent', 'teacher', 'admin'];

export function NewUserScreen() {
  const router = useRouter();
  const { spacing } = useTheme();
  const createUser = useCreateUser();
  const [created, setCreated] = useState<{ email: string; tempPassword: string } | null>(null);

  const { control, handleSubmit, reset } = useForm<CreateUserForm>({
    resolver: zodResolver(createUserSchema),
    defaultValues: { role: 'student', fullName: '', email: '', phone: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    try {
      const result = await createUser.mutateAsync({
        email: values.email,
        fullName: values.fullName,
        role: values.role,
        phone: values.phone || undefined,
      });
      setCreated({ email: values.email, tempPassword: result.tempPassword });
    } catch (error) {
      showError(adminErrorMessage(error));
    }
  });

  if (created) {
    return (
      <Screen scroll>
        <Text variant="heading" accessibilityRole="header">
          {t('admin.users.created')}
        </Text>
        <CredentialsCard email={created.email} tempPassword={created.tempPassword} />
        <Button
          title={t('admin.users.new')}
          variant="secondary"
          onPress={() => {
            setCreated(null);
            reset();
          }}
        />
        <Button title={t('common.done')} onPress={() => router.back()} />
      </Screen>
    );
  }

  return (
    <Screen scroll>
      <Controller
        control={control}
        name="role"
        render={({ field }) => (
          <View style={{ gap: spacing.sm }}>
            <Text variant="bodyStrong">{t('admin.users.role')}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
              {ROLES.map((r) => (
                <Chip
                  key={r}
                  label={t(`roles.${r}`)}
                  selected={field.value === r}
                  onPress={() => field.onChange(r)}
                />
              ))}
            </View>
          </View>
        )}
      />
      <ControlledTextField
        control={control}
        name="fullName"
        label={t('common.name')}
        autoCapitalize="words"
      />
      <ControlledTextField
        control={control}
        name="email"
        label={t('common.email')}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
      />
      <ControlledTextField
        control={control}
        name="phone"
        label={`${t('common.phone')} (${t('common.optional')})`}
        keyboardType="phone-pad"
      />
      <Button
        title={t('admin.users.create')}
        loading={createUser.isPending}
        onPress={() => void onSubmit()}
      />
    </Screen>
  );
}
