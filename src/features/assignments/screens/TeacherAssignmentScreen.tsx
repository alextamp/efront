import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';

import {
  Badge,
  Button,
  Card,
  Divider,
  ErrorState,
  GradeCircle,
  ListItem,
  LoadingState,
  Screen,
  SectionTitle,
  Text,
} from '@/components';
import { useRoster } from '@/features/attendance/hooks';
import { AttachmentList } from '@/features/homework/components/AttachmentList';
import { useDeleteHomework, useHomework } from '@/features/homework/hooks';
import { t } from '@/i18n';
import { confirmAction, showError } from '@/lib/confirm';
import { formatDate } from '@/lib/date';
import { useTheme } from '@/theme';
import { useAssignmentSubmissions } from '../hooks';
import { countSubmissions, submissionState } from '../logic';

/** Εργασία (καθηγητής): περιεχόμενο, παραδόσεις ανά μαθητή, επεξεργασία/διαγραφή. */
export function TeacherAssignmentScreen() {
  const { classId, assignmentId } = useLocalSearchParams<{
    classId: string;
    assignmentId: string;
  }>();
  const router = useRouter();
  const { spacing } = useTheme();
  const assignment = useHomework(assignmentId, 'assignments');
  const submissions = useAssignmentSubmissions(classId, assignmentId);
  const roster = useRoster(classId);
  const remove = useDeleteHomework('assignments');

  if (assignment.isLoading || roster.isLoading)
    return (
      <Screen>
        <LoadingState />
      </Screen>
    );
  if (assignment.isError || !assignment.data) {
    return (
      <Screen>
        <ErrorState title={t('assignments.notFound')} description="" />
      </Screen>
    );
  }

  const a = assignment.data;
  const byStudent = new Map((submissions.data ?? []).map((s) => [s.studentId, s]));
  const counts = countSubmissions(
    (roster.data ?? []).map((s) => s.id),
    submissions.data ?? [],
  );

  const onDelete = () =>
    confirmAction({
      title: t('assignments.deleteConfirmTitle'),
      message: t('assignments.deleteConfirmMessage', { name: a.title }),
      confirmLabel: t('common.delete'),
      destructive: true,
      onConfirm: () =>
        remove.mutate(a, {
          onSuccess: () => router.back(),
          onError: () => showError(t('authErrors.unknown')),
        }),
    });

  return (
    <Screen
      scroll
      refreshing={submissions.isRefetching}
      onRefresh={() => void submissions.refetch()}
    >
      <Card tiltSeed={a.id} style={{ gap: spacing.sm }}>
        <Text variant="heading">{a.title}</Text>
        <Text variant="date" color="textMuted">
          {t('homework.due', { date: formatDate(a.dueAt, 'EEEE d MMMM, HH:mm') })}
        </Text>
        <Text>{a.description || t('homework.noDescription')}</Text>
      </Card>

      {a.attachments.length > 0 ? (
        <View style={{ gap: spacing.sm }}>
          <SectionTitle>{t('homework.attachments')}</SectionTitle>
          <AttachmentList attachments={a.attachments} />
        </View>
      ) : null}

      <View style={{ gap: spacing.xs }}>
        <SectionTitle>{t('assignments.submissions')}</SectionTitle>
        <Text variant="caption" color="textMuted">
          {t('assignments.counts', {
            submitted: counts.submitted,
            total: counts.total,
            graded: counts.graded,
          })}
        </Text>
        {submissions.isError ? <ErrorState onRetry={() => void submissions.refetch()} /> : null}
        {(roster.data ?? []).map((student, index) => {
          const submission = byStudent.get(student.id);
          const state = submissionState(submission, a.dueAt);
          return (
            <View key={student.id}>
              {index > 0 ? <Divider /> : null}
              <ListItem
                title={student.fullName}
                subtitle={
                  submission
                    ? t('assignments.submittedAt', {
                        date: formatDate(submission.submittedAt, 'd MMM, HH:mm'),
                      })
                    : undefined
                }
                right={
                  state === 'graded' && submission?.score != null ? (
                    <GradeCircle score={submission.score} size={44} />
                  ) : (
                    <Badge
                      label={
                        state === 'missing'
                          ? t('assignments.missing')
                          : state === 'late'
                            ? t('assignments.late')
                            : t('assignments.submitted')
                      }
                      tone={
                        state === 'missing' ? 'neutral' : state === 'late' ? 'warning' : 'primary'
                      }
                    />
                  )
                }
                onPress={
                  submission
                    ? () =>
                        router.push({
                          pathname: '/teacher/classes/submission',
                          params: { classId, assignmentId, studentId: student.id },
                        })
                    : undefined
                }
              />
            </View>
          );
        })}
      </View>

      <View style={{ gap: spacing.sm }}>
        <Button
          title={t('common.edit')}
          variant="secondary"
          onPress={() =>
            router.push({
              pathname: '/teacher/classes/assignment-form',
              params: { classId, assignmentId },
            })
          }
        />
        <Button
          title={t('assignments.delete')}
          variant="danger"
          loading={remove.isPending}
          onPress={onDelete}
        />
      </View>
    </Screen>
  );
}
