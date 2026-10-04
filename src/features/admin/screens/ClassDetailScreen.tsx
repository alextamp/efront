import { useMemo } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';

import {
  SectionTitle,
  Avatar,
  Button,
  Card,
  ErrorState,
  ListItem,
  LoadingState,
  Screen,
  Text,
} from '@/components';
import { t, weekdayLabel } from '@/i18n';
import { confirmAction, showError } from '@/lib/confirm';
import { useTheme } from '@/theme';
import { adminErrorMessage } from '../errors';
import { useClasses, useDeleteClass, useEnrollmentCode, useSubjects, useUsers } from '../hooks';

export function ClassDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { spacing } = useTheme();
  const classes = useClasses();
  const users = useUsers();
  const subjects = useSubjects();
  const deleteClass = useDeleteClass();
  const cls0 = classes.data?.find((c) => c.id === id);
  const code = useEnrollmentCode(id, cls0?.enrollmentMode === 'code');

  const cls = classes.data?.find((c) => c.id === id);
  const byId = useMemo(() => new Map((users.data ?? []).map((u) => [u.id, u])), [users.data]);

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
  if (!cls)
    return (
      <Screen>
        <ErrorState title={t('admin.classes.notFound')} description="" />
      </Screen>
    );

  const subject = subjects.data?.find((s) => s.id === cls.subjectId)?.name;

  const onDelete = () =>
    confirmAction({
      title: t('admin.classes.deleteConfirmTitle'),
      message: t('admin.classes.deleteConfirmMessage'),
      confirmLabel: t('common.delete'),
      destructive: true,
      onConfirm: () => {
        deleteClass.mutateAsync(cls.id).then(
          () => router.back(),
          (error: unknown) => showError(adminErrorMessage(error)),
        );
      },
    });

  return (
    <Screen scroll>
      <Card style={{ gap: spacing.xs }}>
        <Text variant="heading">{cls.name}</Text>
        {subject ? <Text color="textMuted">{subject}</Text> : null}
        {cls.room ? <Text color="textMuted">{cls.room}</Text> : null}
        {cls.schoolYear ? <Text color="textMuted">{cls.schoolYear}</Text> : null}
        <Text color="textMuted">
          {`${t('admin.classes.enrollment')}: ${
            cls.enrollmentMode === 'open'
              ? t('admin.classes.enrollmentOpen')
              : cls.enrollmentMode === 'code'
                ? `${t('admin.classes.enrollmentCode')} (${code.data ?? '…'})`
                : t('admin.classes.enrollmentClosed')
          }`}
        </Text>
      </Card>

      <View style={{ gap: spacing.sm }}>
        <Button
          title={t('common.edit')}
          variant="secondary"
          onPress={() => router.push({ pathname: '/admin/classes/edit', params: { id: cls.id } })}
        />
        <Button
          title={t('common.delete')}
          variant="danger"
          loading={deleteClass.isPending}
          onPress={onDelete}
        />
      </View>

      <Card style={{ gap: spacing.sm }}>
        <SectionTitle>{t('admin.classes.schedule')}</SectionTitle>
        {cls.schedule.length === 0 ? (
          <Text color="textMuted">{t('admin.classes.noSchedule')}</Text>
        ) : (
          cls.schedule.map((slot, i) => (
            <Text key={i}>
              {weekdayLabel(slot.day)} · {slot.start}–{slot.end}
            </Text>
          ))
        )}
      </Card>

      <Card style={{ gap: spacing.sm }}>
        <SectionTitle>{t('admin.classes.teachers')}</SectionTitle>
        {cls.teacherIds.map((tid) => (
          <ListItem
            key={tid}
            title={byId.get(tid)?.fullName ?? tid}
            left={<Avatar name={byId.get(tid)?.fullName ?? '?'} size={36} />}
            onPress={() => router.push({ pathname: '/admin/users/[id]', params: { id: tid } })}
          />
        ))}
      </Card>

      <Card style={{ gap: spacing.sm }}>
        <SectionTitle>{`${t('admin.classes.students')} (${cls.studentIds.length})`}</SectionTitle>
        {cls.studentIds.length === 0 ? (
          <Text color="textMuted">{t('admin.classes.noStudents')}</Text>
        ) : (
          cls.studentIds.map((sid) => (
            <ListItem
              key={sid}
              title={byId.get(sid)?.fullName ?? sid}
              left={<Avatar name={byId.get(sid)?.fullName ?? '?'} size={36} />}
              onPress={() => router.push({ pathname: '/admin/users/[id]', params: { id: sid } })}
            />
          ))
        )}
      </Card>
    </Screen>
  );
}
