import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';

import {
  SectionTitle,
  Avatar,
  Badge,
  Button,
  Card,
  ErrorState,
  ListItem,
  LoadingState,
  PickerSheet,
  Screen,
  Text,
} from '@/components';
import { t } from '@/i18n';
import { confirmAction, showError } from '@/lib/confirm';
import { useTheme } from '@/theme';
import type { UserProfile } from '@/types/user';
import { CredentialsCard } from '../components/CredentialsCard';
import { adminErrorMessage } from '../errors';
import {
  useClasses,
  useLinkParentStudent,
  useResetPassword,
  useUpdateUser,
  useUsers,
} from '../hooks';

export function UserDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { spacing } = useTheme();
  const users = useUsers();
  const classes = useClasses();
  const updateUser = useUpdateUser();
  const resetPassword = useResetPassword();
  const link = useLinkParentStudent();
  const [tempPassword, setTempPassword] = useState<string | null>(null);
  const [pickingChild, setPickingChild] = useState(false);

  const user = users.data?.find((u) => u.id === id);
  const byId = useMemo(() => new Map((users.data ?? []).map((u) => [u.id, u])), [users.data]);

  if (users.isLoading)
    return (
      <Screen>
        <LoadingState />
      </Screen>
    );
  if (users.isError)
    return (
      <Screen>
        <ErrorState onRetry={() => void users.refetch()} />
      </Screen>
    );
  if (!user)
    return (
      <Screen>
        <ErrorState title={t('admin.users.notFound')} description="" />
      </Screen>
    );

  const userClasses = (classes.data ?? []).filter((c) =>
    user.role === 'teacher' ? c.teacherIds.includes(user.id) : c.studentIds.includes(user.id),
  );
  const unlinkedStudents = (users.data ?? []).filter(
    (u) => u.role === 'student' && !user.childIds.includes(u.id),
  );

  const run = async (action: () => Promise<unknown>) => {
    try {
      await action();
    } catch (error) {
      showError(adminErrorMessage(error));
    }
  };

  const onReset = () =>
    confirmAction({
      title: t('admin.users.resetConfirmTitle'),
      message: t('admin.users.resetConfirmMessage'),
      confirmLabel: t('admin.users.resetPassword'),
      onConfirm: () =>
        void run(async () =>
          setTempPassword((await resetPassword.mutateAsync(user.id)).tempPassword),
        ),
    });

  const onToggleActive = () =>
    confirmAction({
      title: user.active ? t('admin.users.deactivateConfirmTitle') : t('admin.users.activate'),
      message: user.active ? t('admin.users.deactivateConfirmMessage') : t('admin.users.activate'),
      confirmLabel: user.active ? t('admin.users.deactivate') : t('admin.users.activate'),
      destructive: user.active,
      onConfirm: () =>
        void run(() => updateUser.mutateAsync({ uid: user.id, active: !user.active })),
    });

  const unlink = (child: UserProfile) =>
    confirmAction({
      title: t('admin.users.removeChildTitle'),
      message: t('admin.users.removeChildMessage'),
      confirmLabel: t('common.delete'),
      destructive: true,
      onConfirm: () =>
        void run(() => link.mutateAsync({ parentId: user.id, studentId: child.id, link: false })),
    });

  return (
    <Screen scroll>
      <Card style={{ alignItems: 'center', gap: spacing.sm }}>
        <Avatar name={user.fullName} uri={user.avatarUrl} size={72} />
        <Text variant="heading" style={{ textAlign: 'center' }}>
          {user.fullName}
        </Text>
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <Badge label={t(`roles.${user.role}`)} tone="primary" />
          {user.active ? null : <Badge label={t('admin.users.inactive')} tone="danger" />}
        </View>
        <Text color="textMuted">{user.email}</Text>
        {user.phone ? <Text color="textMuted">{user.phone}</Text> : null}
      </Card>

      {tempPassword ? <CredentialsCard email={user.email} tempPassword={tempPassword} /> : null}

      <View style={{ gap: spacing.sm }}>
        <Button
          title={t('common.edit')}
          variant="secondary"
          onPress={() => router.push({ pathname: '/admin/users/edit', params: { id: user.id } })}
        />
        <Button
          title={t('admin.users.resetPassword')}
          variant="secondary"
          loading={resetPassword.isPending}
          onPress={onReset}
        />
        <Button
          title={user.active ? t('admin.users.deactivate') : t('admin.users.activate')}
          variant={user.active ? 'danger' : 'primary'}
          loading={updateUser.isPending}
          onPress={onToggleActive}
        />
      </View>

      {user.role === 'parent' ? (
        <Card style={{ gap: spacing.sm }}>
          <SectionTitle>{t('admin.users.children')}</SectionTitle>
          {user.childIds.length === 0 ? (
            <Text color="textMuted">{t('admin.users.noChildren')}</Text>
          ) : (
            user.childIds.map((childId) => {
              const child = byId.get(childId);
              return (
                <ListItem
                  key={childId}
                  title={child?.fullName ?? childId}
                  left={<Avatar name={child?.fullName ?? '?'} size={36} />}
                  right={
                    child ? (
                      <Button
                        title={t('common.delete')}
                        variant="ghost"
                        onPress={() => unlink(child)}
                      />
                    ) : undefined
                  }
                />
              );
            })
          )}
          <Button
            title={t('admin.users.addChild')}
            variant="secondary"
            onPress={() => setPickingChild(true)}
          />
          <Text variant="caption" color="textMuted">
            {t('admin.users.claimsNote')}
          </Text>
          <PickerSheet
            visible={pickingChild}
            title={t('admin.users.pickStudent')}
            options={unlinkedStudents.map((s) => ({
              value: s.id,
              label: s.fullName,
              subtitle: s.email,
            }))}
            onClose={() => setPickingChild(false)}
            onPick={(studentId) =>
              void run(() => link.mutateAsync({ parentId: user.id, studentId, link: true }))
            }
          />
        </Card>
      ) : null}

      {user.role === 'student' ? (
        <Card style={{ gap: spacing.sm }}>
          <SectionTitle>{t('admin.users.parents')}</SectionTitle>
          {user.parentIds.length === 0 ? (
            <Text color="textMuted">{t('admin.users.noParents')}</Text>
          ) : (
            user.parentIds.map((parentId) => (
              <ListItem
                key={parentId}
                title={byId.get(parentId)?.fullName ?? parentId}
                left={<Avatar name={byId.get(parentId)?.fullName ?? '?'} size={36} />}
                onPress={() =>
                  router.push({ pathname: '/admin/users/[id]', params: { id: parentId } })
                }
              />
            ))
          )}
        </Card>
      ) : null}

      {user.role === 'student' || user.role === 'teacher' ? (
        <Card style={{ gap: spacing.sm }}>
          <SectionTitle>{t('admin.users.classesOf')}</SectionTitle>
          {userClasses.length === 0 ? (
            <Text color="textMuted">{t('admin.users.noClasses')}</Text>
          ) : (
            userClasses.map((c) => (
              <ListItem
                key={c.id}
                title={c.name}
                onPress={() =>
                  router.push({ pathname: '/admin/classes/[id]', params: { id: c.id } })
                }
              />
            ))
          )}
        </Card>
      ) : null}
    </Screen>
  );
}
