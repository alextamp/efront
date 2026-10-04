import { View } from 'react-native';
import { useRouter } from 'expo-router';

import {
  Badge,
  Button,
  Card,
  Divider,
  ErrorState,
  ListItem,
  LoadingState,
  Screen,
  SectionTitle,
  Text,
} from '@/components';
import { useRoster } from '@/features/attendance/hooks';
import { useProfile } from '@/features/auth';
import { t } from '@/i18n';
import { confirmAction, showError } from '@/lib/confirm';
import { formatDate } from '@/lib/date';
import { useTheme } from '@/theme';
import { AttachmentList } from '../components/AttachmentList';
import {
  useClassStatuses,
  useDeleteHomework,
  useHomework,
  useSetDone,
  useStudentStatuses,
} from '../hooks';
import { completionCount, dueState } from '../logic';

export interface HomeworkDetailProps {
  classId: string;
  homeworkId: string;
  /** Για γονείς: το παιδί του οποίου η κατάσταση εμφανίζεται. */
  childId?: string;
}

export function HomeworkDetailScreen({ classId, homeworkId, childId }: HomeworkDetailProps) {
  const profile = useProfile();
  const router = useRouter();
  const { spacing } = useTheme();
  const homework = useHomework(homeworkId);
  const isTeacher = profile?.role === 'teacher';
  const isParent = profile?.role === 'parent';
  const studentId = isParent ? childId : isTeacher ? undefined : profile?.id;

  const statuses = useStudentStatuses(classId, studentId);
  const classStatuses = useClassStatuses(classId, isTeacher);
  const roster = useRoster(isTeacher ? classId : '');
  const setDone = useSetDone(classId, profile?.id ?? '');
  const remove = useDeleteHomework();

  if (!profile) return null;
  if (homework.isLoading)
    return (
      <Screen>
        <LoadingState />
      </Screen>
    );
  if (homework.isError || !homework.data) {
    return (
      <Screen>
        <ErrorState title={t('homework.notFound')} description="" />
      </Screen>
    );
  }

  const h = homework.data;
  const done = (statuses.data ?? []).some((s) => s.homeworkId === h.id && s.done);
  const state = dueState(h.dueAt, !isTeacher && done, new Date());
  const doneByStudent = new Map(
    (classStatuses.data ?? [])
      .filter((s) => s.homeworkId === h.id)
      .map((s) => [s.studentId, s.done]),
  );
  const counts = completionCount(
    (roster.data ?? []).map((s) => s.id),
    [...doneByStudent].map(([id, d]) => ({ studentId: id, done: d })),
  );

  const onDelete = () =>
    confirmAction({
      title: t('homework.deleteConfirmTitle'),
      message: t('homework.deleteConfirmMessage', { name: h.title }),
      confirmLabel: t('common.delete'),
      destructive: true,
      onConfirm: () =>
        remove.mutate(h, {
          onSuccess: () => router.back(),
          onError: () => showError(t('authErrors.unknown')),
        }),
    });

  return (
    <Screen scroll>
      <Card tiltSeed={h.id} style={{ gap: spacing.sm }}>
        <Text variant="heading">{h.title}</Text>
        <Text variant="date" color="textMuted">
          {t('homework.due', { date: formatDate(h.dueAt, 'EEEE d MMMM, HH:mm') })}
        </Text>
        {!isTeacher && state !== 'upcoming' ? (
          <Badge
            label={
              state === 'done'
                ? t('homework.done')
                : state === 'overdue'
                  ? t('homework.overdue')
                  : t('homework.dueSoon')
            }
            tone={state === 'done' ? 'success' : state === 'overdue' ? 'danger' : 'warning'}
          />
        ) : null}
        <Text>{h.description || t('homework.noDescription')}</Text>
      </Card>

      {h.attachments.length > 0 ? (
        <View style={{ gap: spacing.sm }}>
          <SectionTitle>{t('homework.attachments')}</SectionTitle>
          <AttachmentList attachments={h.attachments} />
        </View>
      ) : null}

      {!isTeacher && !isParent ? (
        <Button
          title={done ? t('homework.markUndone') : t('homework.markDone')}
          variant={done ? 'secondary' : 'primary'}
          loading={setDone.isPending}
          onPress={() =>
            setDone.mutate(
              { homework: h, done: !done },
              { onError: () => showError(t('authErrors.unknown')) },
            )
          }
        />
      ) : null}

      {isTeacher ? (
        <>
          <View style={{ gap: spacing.sm }}>
            <SectionTitle>{`${t('homework.completion')} · ${t('homework.doneCount', counts)}`}</SectionTitle>
            {(roster.data ?? []).map((s, index) => (
              <View key={s.id}>
                {index > 0 ? <Divider /> : null}
                <ListItem
                  title={s.fullName}
                  right={
                    <Badge
                      label={doneByStudent.get(s.id) ? t('homework.done') : t('homework.notDone')}
                      tone={doneByStudent.get(s.id) ? 'success' : 'neutral'}
                    />
                  }
                />
              </View>
            ))}
          </View>
          <View style={{ gap: spacing.sm }}>
            <Button
              title={t('common.edit')}
              variant="secondary"
              onPress={() =>
                router.push({
                  pathname: '/teacher/classes/homework-form',
                  params: { classId, homeworkId: h.id },
                })
              }
            />
            <Button
              title={t('homework.delete')}
              variant="danger"
              loading={remove.isPending}
              onPress={onDelete}
            />
          </View>
        </>
      ) : null}
    </Screen>
  );
}
