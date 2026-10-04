import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';

import {
  Badge,
  Button,
  Chip,
  Divider,
  EmptyState,
  ErrorState,
  GradeCircle,
  LoadingState,
  Screen,
  SectionTitle,
  Text,
} from '@/components';
import { useRoster } from '@/features/attendance/hooks';
import { useProfile } from '@/features/auth';
import { useClass, useProfiles } from '@/features/courses/hooks';
import { useClassHomework } from '@/features/homework/hooks';
import { splitHomework } from '@/features/homework/logic';
import { t } from '@/i18n';
import { formatDate } from '@/lib/date';
import { assignmentDetailHref } from '@/lib/routes';
import { minTouchTarget, useTheme } from '@/theme';
import type { Homework, Submission } from '@/types/firestore';
import { useClassSubmissions, useStudentSubmissions } from '../hooks';
import { countSubmissions, submissionState, type SubmissionState } from '../logic';

const STATE_BADGE: Record<
  Exclude<SubmissionState, 'graded'>,
  { label: string; tone: 'neutral' | 'primary' | 'warning' }
> = {
  missing: { label: t('assignments.missing'), tone: 'neutral' },
  submitted: { label: t('assignments.submitted'), tone: 'primary' },
  late: { label: t('assignments.late'), tone: 'warning' },
};

/** Εργασίες ενός μαθήματος: κατάσταση παράδοσης για μαθητή/γονέα, μετρητές παραδόσεων για καθηγητή. */
export function AssignmentListScreen({ classId, childId }: { classId: string; childId?: string }) {
  const profile = useProfile();
  const router = useRouter();
  const { spacing } = useTheme();
  const role = profile?.role ?? 'student';
  const isTeacher = role === 'teacher';
  const isParent = role === 'parent';

  const course = useClass(classId);
  const assignments = useClassHomework(classId, 'assignments');
  const children = useProfiles(isParent ? (profile?.childIds ?? []) : []);
  const childrenInClass = (children.data ?? []).filter((c) =>
    course.data?.studentIds.includes(c.id),
  );
  const [pickedChild, setPickedChild] = useState<string | undefined>(childId);
  const studentId = isParent
    ? (pickedChild ?? childrenInClass[0]?.id)
    : isTeacher
      ? undefined
      : profile?.id;

  const mine = useStudentSubmissions(classId, studentId);
  const all = useClassSubmissions(classId, isTeacher);
  const roster = useRoster(isTeacher ? classId : '');

  if (!profile) return null;

  const now = new Date();
  const { upcoming, past } = splitHomework(assignments.data ?? [], now);
  const byAssignment = new Map<string, Submission>(
    (mine.data ?? []).map((s) => [s.assignmentId, s]),
  );
  const refresh = () => {
    void assignments.refetch();
    void mine.refetch();
    void all.refetch();
  };

  const row = (a: Homework, index: number) => {
    const submission = byAssignment.get(a.id);
    const state = submissionState(submission, a.dueAt);
    const counts = isTeacher
      ? countSubmissions(
          (roster.data ?? []).map((s) => s.id),
          (all.data ?? []).filter((s) => s.assignmentId === a.id),
        )
      : null;
    return (
      <View key={a.id}>
        {index > 0 ? <Divider /> : null}
        <Pressable
          onPress={() => router.push(assignmentDetailHref(role, classId, a.id, studentId))}
          accessibilityRole="button"
          accessibilityLabel={`${a.title}, ${t('homework.due', { date: formatDate(a.dueAt, 'EEEE d MMM, HH:mm') })}`}
          style={{
            minHeight: minTouchTarget,
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.md,
            paddingVertical: spacing.md,
          }}
        >
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="bodyStrong">{a.title}</Text>
            <Text variant="date" color="textMuted">
              {t('homework.due', { date: formatDate(a.dueAt, 'EEE d MMM, HH:mm') })}
            </Text>
          </View>
          {counts ? (
            <Badge tone="primary" label={`${counts.submitted}/${counts.total}`} />
          ) : state === 'graded' && submission?.score != null ? (
            <GradeCircle score={submission.score} size={48} />
          ) : state !== 'graded' ? (
            <Badge label={STATE_BADGE[state].label} tone={STATE_BADGE[state].tone} />
          ) : null}
        </Pressable>
      </View>
    );
  };

  return (
    <Screen scroll refreshing={assignments.isRefetching} onRefresh={refresh}>
      {isTeacher ? (
        <Button
          title={t('assignments.new')}
          onPress={() =>
            router.push({ pathname: '/teacher/classes/assignment-form', params: { classId } })
          }
        />
      ) : null}

      {isParent && childrenInClass.length > 1 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {childrenInClass.map((c) => (
            <Chip
              key={c.id}
              label={c.fullName}
              selected={c.id === studentId}
              onPress={() => setPickedChild(c.id)}
            />
          ))}
        </View>
      ) : null}

      {assignments.isLoading || course.isLoading ? (
        <LoadingState />
      ) : assignments.isError || course.isError ? (
        <ErrorState onRetry={refresh} />
      ) : (assignments.data ?? []).length === 0 ? (
        <EmptyState
          title={t('assignments.emptyTitle')}
          description={
            isTeacher ? t('assignments.emptyTeacher') : t('assignments.emptyDescription')
          }
        />
      ) : (
        <>
          {upcoming.length > 0 ? (
            <View style={{ gap: spacing.xs }}>
              <SectionTitle>{t('assignments.upcoming')}</SectionTitle>
              {upcoming.map(row)}
            </View>
          ) : null}
          {past.length > 0 ? (
            <View style={{ gap: spacing.xs }}>
              <SectionTitle>{t('assignments.past')}</SectionTitle>
              {past.map(row)}
            </View>
          ) : null}
        </>
      )}
    </Screen>
  );
}
