import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import {
  Badge,
  Button,
  Chip,
  Divider,
  EmptyState,
  ErrorState,
  LoadingState,
  Screen,
  SectionTitle,
  Text,
} from '@/components';
import { useRoster } from '@/features/attendance/hooks';
import { useProfile } from '@/features/auth';
import { useClass, useProfiles } from '@/features/courses/hooks';
import { t } from '@/i18n';
import { showError } from '@/lib/confirm';
import { formatDate } from '@/lib/date';
import { homeworkDetailHref } from '@/lib/routes';
import { minTouchTarget, useTheme } from '@/theme';
import type { Homework } from '@/types/firestore';
import { useClassHomework, useClassStatuses, useSetDone, useStudentStatuses } from '../hooks';
import { completionCount, dueState, splitHomework, type DueState } from '../logic';

const DUE_BADGE: Record<
  DueState,
  { label: string; tone: 'success' | 'danger' | 'warning' | 'neutral' } | null
> = {
  done: { label: t('homework.done'), tone: 'success' },
  overdue: { label: t('homework.overdue'), tone: 'danger' },
  dueSoon: { label: t('homework.dueSoon'), tone: 'warning' },
  upcoming: null,
};

/** Homework ενός μαθήματος: μαθητής (με "έγινε"), γονέας (ανάγνωση), καθηγητής (πρόοδος τάξης). */
export function HomeworkListScreen({ classId, childId }: { classId: string; childId?: string }) {
  const profile = useProfile();
  const router = useRouter();
  const { colors, spacing } = useTheme();
  const role = profile?.role ?? 'student';
  const isTeacher = role === 'teacher';
  const isParent = role === 'parent';

  const course = useClass(classId);
  const homework = useClassHomework(classId);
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

  const studentStatuses = useStudentStatuses(classId, studentId);
  const classStatuses = useClassStatuses(classId, isTeacher);
  const roster = useRoster(isTeacher ? classId : '');
  const setDone = useSetDone(classId, profile?.id ?? '');

  const now = new Date();
  const { upcoming, past } = splitHomework(homework.data ?? [], now);
  const doneIds = useMemo(
    () => new Set((studentStatuses.data ?? []).filter((s) => s.done).map((s) => s.homeworkId)),
    [studentStatuses.data],
  );

  if (!profile) return null;

  const loading = homework.isLoading || course.isLoading;
  const failed = homework.isError || course.isError;
  const refresh = () => {
    void homework.refetch();
    void studentStatuses.refetch();
    void classStatuses.refetch();
  };

  const toggle = (h: Homework) =>
    setDone.mutate(
      { homework: h, done: !doneIds.has(h.id) },
      { onError: () => showError(t('authErrors.unknown')) },
    );

  const row = (h: Homework, index: number) => {
    const done = doneIds.has(h.id);
    const state = dueState(h.dueAt, !isTeacher && done, now);
    const badge = isTeacher ? null : DUE_BADGE[state];
    const counts = isTeacher
      ? completionCount(
          (roster.data ?? []).map((s) => s.id),
          (classStatuses.data ?? []).filter((s) => s.homeworkId === h.id),
        )
      : null;

    return (
      <View key={h.id}>
        {index > 0 ? <Divider /> : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          {!isTeacher && !isParent ? (
            <Pressable
              onPress={() => toggle(h)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: done }}
              accessibilityLabel={`${t('homework.done')}: ${h.title}`}
              style={{
                width: minTouchTarget,
                height: minTouchTarget,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons
                name={done ? 'checkbox' : 'square-outline'}
                size={28}
                color={done ? colors.success : colors.textMuted}
              />
            </Pressable>
          ) : null}
          <Pressable
            onPress={() => router.push(homeworkDetailHref(role, classId, h.id, studentId))}
            accessibilityRole="button"
            accessibilityLabel={`${h.title}, ${t('homework.due', { date: formatDate(h.dueAt, 'EEEE d MMM, HH:mm') })}`}
            style={{ flex: 1, minHeight: minTouchTarget, paddingVertical: spacing.md, gap: 2 }}
          >
            <Text
              variant="bodyStrong"
              style={done ? { textDecorationLine: 'line-through' } : undefined}
            >
              {h.title}
            </Text>
            <Text variant="date" color="textMuted">
              {t('homework.due', { date: formatDate(h.dueAt, 'EEE d MMM, HH:mm') })}
            </Text>
          </Pressable>
          {badge ? <Badge label={badge.label} tone={badge.tone} /> : null}
          {counts ? <Badge label={t('homework.doneCount', counts)} tone="primary" /> : null}
        </View>
      </View>
    );
  };

  return (
    <Screen scroll refreshing={homework.isRefetching} onRefresh={refresh}>
      {isTeacher ? (
        <Button
          title={t('homework.new')}
          onPress={() =>
            router.push({ pathname: '/teacher/classes/homework-form', params: { classId } })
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

      {loading ? (
        <LoadingState />
      ) : failed ? (
        <ErrorState onRetry={refresh} />
      ) : (homework.data ?? []).length === 0 ? (
        <EmptyState
          title={t('homework.emptyTitle')}
          description={isTeacher ? t('homework.emptyTeacher') : t('homework.emptyDescription')}
        />
      ) : (
        <>
          {upcoming.length > 0 ? (
            <View style={{ gap: spacing.xs }}>
              <SectionTitle>{t('homework.upcoming')}</SectionTitle>
              {upcoming.map(row)}
            </View>
          ) : null}
          {past.length > 0 ? (
            <View style={{ gap: spacing.xs }}>
              <SectionTitle>{t('homework.past')}</SectionTitle>
              {past.map(row)}
            </View>
          ) : null}
        </>
      )}
    </Screen>
  );
}
