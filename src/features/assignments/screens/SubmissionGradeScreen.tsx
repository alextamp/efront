import { useState } from 'react';
import { Alert, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';

import {
  Badge,
  Button,
  Card,
  ErrorState,
  LoadingState,
  Screen,
  SectionTitle,
  Text,
  TextField,
} from '@/components';
import { useRoster } from '@/features/attendance/hooks';
import { useProfile } from '@/features/auth';
import { parseScore } from '@/features/grades/stats';
import { AttachmentList } from '@/features/homework/components/AttachmentList';
import { useHomework } from '@/features/homework/hooks';
import { t } from '@/i18n';
import { showError } from '@/lib/confirm';
import { formatDate } from '@/lib/date';
import { useTheme } from '@/theme';
import { useAssignmentSubmissions, useGradeSubmission } from '../hooks';
import { wasLate } from '../logic';

/** Βαθμολόγηση (0–20) και σχόλιο για την παράδοση ενός μαθητή. */
export function SubmissionGradeScreen() {
  const { classId, assignmentId, studentId } = useLocalSearchParams<{
    classId: string;
    assignmentId: string;
    studentId: string;
  }>();
  const profile = useProfile();
  const router = useRouter();
  const { spacing } = useTheme();
  const assignment = useHomework(assignmentId, 'assignments');
  const submissions = useAssignmentSubmissions(classId, assignmentId);
  const roster = useRoster(classId);
  const grade = useGradeSubmission();
  const [draft, setDraft] = useState<{ score?: string; feedback?: string }>({});
  const [touched, setTouched] = useState(false);

  const submission = (submissions.data ?? []).find((s) => s.studentId === studentId);
  const student = (roster.data ?? []).find((s) => s.id === studentId);

  if (!profile) return null;
  if (submissions.isLoading || assignment.isLoading)
    return (
      <Screen>
        <LoadingState />
      </Screen>
    );
  if (submissions.isError || !submission || !assignment.data) {
    return (
      <Screen>
        <ErrorState title={t('assignments.notFound')} description="" />
      </Screen>
    );
  }

  const scoreText =
    draft.score ?? (submission.score != null ? String(submission.score).replace('.', ',') : '');
  const feedbackText = draft.feedback ?? submission.feedback ?? '';
  const parsed = parseScore(scoreText);
  const scoreError =
    touched && parsed.kind !== 'ok'
      ? parsed.kind === 'empty'
        ? t('assignments.scoreRequired')
        : t('assignments.invalidScore')
      : undefined;

  const onSave = () => {
    setTouched(true);
    if (parsed.kind !== 'ok') return;
    grade.mutate(
      {
        assignmentId,
        studentId,
        score: parsed.value,
        feedback: feedbackText,
        teacherId: profile.id,
      },
      {
        onSuccess: () =>
          Alert.alert(t('assignments.gradeSaved'), undefined, [
            { text: t('common.done'), onPress: () => router.back() },
          ]),
        onError: () => showError(t('authErrors.unknown')),
      },
    );
  };

  return (
    <Screen scroll>
      <Card tiltSeed={studentId} style={{ gap: spacing.xs }}>
        <Text variant="heading">{student?.fullName ?? studentId}</Text>
        <Text variant="subheading" color="textMuted">
          {assignment.data.title}
        </Text>
        <Text variant="date" color="textMuted">
          {t('assignments.submittedAt', {
            date: formatDate(submission.submittedAt, 'EEEE d MMM, HH:mm'),
          })}
        </Text>
        {wasLate(submission, assignment.data.dueAt) ? (
          <Badge label={t('assignments.late')} tone="warning" />
        ) : null}
      </Card>

      <View style={{ gap: spacing.sm }}>
        <SectionTitle>{t('assignments.files')}</SectionTitle>
        <AttachmentList attachments={submission.files} />
      </View>

      <View style={{ gap: spacing.md }}>
        <TextField
          label={`${t('assignments.score')} (0–20)`}
          value={scoreText}
          onChangeText={(score) => setDraft((d) => ({ ...d, score }))}
          keyboardType="decimal-pad"
          maxLength={5}
          error={scoreError}
        />
        <TextField
          label={t('assignments.feedback')}
          value={feedbackText}
          onChangeText={(feedback) => setDraft((d) => ({ ...d, feedback }))}
          placeholder={t('assignments.feedbackPlaceholder')}
          multiline
          numberOfLines={4}
          textAlignVertical="top"
          maxLength={2000}
        />
        <Button title={t('assignments.saveGrade')} loading={grade.isPending} onPress={onSave} />
      </View>
    </Screen>
  );
}
