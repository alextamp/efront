import { Alert, View } from 'react-native';
import { useRouter } from 'expo-router';

import {
  Badge,
  Button,
  Card,
  ErrorState,
  GradeCircle,
  LoadingState,
  Screen,
  SectionTitle,
  Text,
} from '@/components';
import { useProfile } from '@/features/auth';
import { FileSourceButtons } from '@/features/files/FileSourceButtons';
import { useFileDraft } from '@/features/files/useFileDraft';
import { AttachmentList } from '@/features/homework/components/AttachmentList';
import { useHomework } from '@/features/homework/hooks';
import { t } from '@/i18n';
import { showError } from '@/lib/confirm';
import { formatDate } from '@/lib/date';
import { MAX_FILES_PER_ITEM } from '@/lib/limits';
import { useTheme } from '@/theme';
import { useStudentSubmissions, useSubmitAssignment } from '../hooks';
import { canResubmit, submissionState, wasLate } from '../logic';

export interface AssignmentDetailProps {
  classId: string;
  assignmentId: string;
  /** Για γονείς: το παιδί του οποίου η παράδοση εμφανίζεται. */
  childId?: string;
}

/** Εργασία για μαθητή (παράδοση αρχείων/φωτογραφιών) ή γονέα (προβολή της παράδοσης του παιδιού). */
export function AssignmentDetailScreen({ classId, assignmentId, childId }: AssignmentDetailProps) {
  const profile = useProfile();
  const router = useRouter();
  const { spacing } = useTheme();
  const assignment = useHomework(assignmentId, 'assignments');
  const isParent = profile?.role === 'parent';
  const studentId = isParent ? childId : profile?.id;
  const submissions = useStudentSubmissions(classId, studentId);
  const submit = useSubmitAssignment();

  const mine = (submissions.data ?? []).find((s) => s.assignmentId === assignmentId);
  const files = useFileDraft(mine?.files ?? []);

  if (!profile) return null;
  if (assignment.isLoading || submissions.isLoading)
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
  const state = submissionState(mine, a.dueAt);
  const editable = !isParent && canResubmit(mine);
  const canSend = files.total > 0;

  const onSubmit = () => {
    if (!studentId) return;
    if (!canSend) return showError(t('assignments.needFile'));
    submit.mutate(
      {
        assignment: { id: a.id, classId },
        studentId,
        existing: mine,
        keep: files.keep,
        upload: files.added,
        removed: files.removed,
      },
      {
        onSuccess: () =>
          Alert.alert(t('assignments.submittedOk'), undefined, [
            { text: t('common.done'), onPress: () => router.back() },
          ]),
        onError: () => showError(t('assignments.submitFailed')),
      },
    );
  };

  return (
    <Screen scroll>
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

      <View style={{ gap: spacing.sm }}>
        <SectionTitle>
          {isParent ? t('assignments.childSubmission') : t('assignments.mySubmission')}
        </SectionTitle>

        {mine ? (
          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: spacing.sm,
            }}
          >
            <Badge
              label={
                state === 'graded'
                  ? t('assignments.graded')
                  : state === 'late'
                    ? t('assignments.late')
                    : t('assignments.submitted')
              }
              tone={state === 'graded' ? 'success' : state === 'late' ? 'warning' : 'primary'}
            />
            {wasLate(mine, a.dueAt) && state === 'graded' ? (
              <Badge label={t('assignments.late')} tone="warning" />
            ) : null}
            <Text variant="date" color="textMuted">
              {t('assignments.submittedAt', { date: formatDate(mine.submittedAt, 'd MMM, HH:mm') })}
            </Text>
          </View>
        ) : (
          <Text color="textMuted">{t('assignments.noSubmission')}</Text>
        )}

        {mine?.gradedAt && mine.score != null ? (
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.lg }}>
            <GradeCircle score={mine.score} size={72} />
            <View style={{ flex: 1, gap: spacing.xs }}>
              <Text variant="subheading">{t('assignments.feedback')}</Text>
              <Text variant="note">{mine.feedback ?? t('common.none')}</Text>
            </View>
          </Card>
        ) : null}

        {editable ? (
          <>
            <Text variant="caption" color="textMuted">
              {t('assignments.submitHint', { max: MAX_FILES_PER_ITEM })}
            </Text>
            <AttachmentList attachments={files.items} onRemove={files.remove} />
            <FileSourceButtons onPick={(source) => void files.add(source)} />
            <Button
              title={mine ? t('assignments.resubmit') : t('assignments.submit')}
              loading={submit.isPending}
              disabled={!canSend}
              onPress={onSubmit}
            />
          </>
        ) : (
          <>
            {mine ? <AttachmentList attachments={mine.files} /> : null}
            {!isParent && mine ? (
              <Text variant="caption" color="textMuted">
                {t('assignments.locked')}
              </Text>
            ) : null}
          </>
        )}
      </View>
    </Screen>
  );
}
