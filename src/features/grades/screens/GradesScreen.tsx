import { useMemo, useState } from 'react';
import { View } from 'react-native';

import {
  Card,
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
import { useProfile } from '@/features/auth';
import { useProfiles, useSubjectNames } from '@/features/courses/hooks';
import { t } from '@/i18n';
import { useTheme } from '@/theme';
import { AverageBars } from '../components/AverageBars';
import { ScoreLineChart } from '../components/ScoreLineChart';
import { useStudentGrades } from '../hooks';
import { averagesBySubject, formatGreekDate, overallAverage } from '../stats';

export interface GradesScreenProps {
  /** Αν δοθεί, εμφανίζονται μόνο οι βαθμοί αυτού του μαθήματος. */
  classId?: string;
  /** Για γονείς: ποιο παιδί εμφανίζεται αρχικά. */
  childId?: string;
}

/**
 * Βαθμολογίες μαθητή (ή του παιδιού, για γονείς): γενικός μέσος όρος, μέσος όρος ανά μάθημα,
 * πορεία σε γράφημα και ιστορικό. Χρησιμοποιείται και για ένα μόνο μάθημα (classId).
 */
export function GradesScreen({ classId, childId }: GradesScreenProps) {
  const profile = useProfile();
  const { spacing } = useTheme();
  const subjectNames = useSubjectNames();
  const isParent = profile?.role === 'parent';
  const children = useProfiles(isParent ? (profile?.childIds ?? []) : []);
  const [pickedChild, setPickedChild] = useState<string | undefined>(childId);
  const [pickedSubject, setPickedSubject] = useState<string | null>(null);

  const studentId = isParent ? (pickedChild ?? profile?.childIds[0]) : profile?.id;
  const query = useStudentGrades(studentId);

  const grades = useMemo(
    () => (query.data ?? []).filter((g) => !classId || g.classId === classId),
    [query.data, classId],
  );
  const subjects = useMemo(() => averagesBySubject(grades), [grades]);
  const overall = overallAverage(subjects);
  const activeSubject =
    pickedSubject && subjects.some((s) => s.subjectId === pickedSubject) ? pickedSubject : null;
  const chartPoints = useMemo(
    () =>
      grades
        .filter((g) => !activeSubject || g.subjectId === activeSubject)
        .map((g) => ({ date: g.date, score: g.score })),
    [grades, activeSubject],
  );

  if (!profile) return null;

  const refresh = () => {
    void query.refetch();
  };

  const childPicker =
    isParent && (children.data?.length ?? 0) > 1 ? (
      <View style={{ gap: spacing.sm }}>
        <Text variant="bodyStrong">{t('grades.forChild')}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {(children.data ?? []).map((c) => (
            <Chip
              key={c.id}
              label={c.fullName}
              selected={c.id === studentId}
              onPress={() => {
                setPickedChild(c.id);
                setPickedSubject(null);
              }}
            />
          ))}
        </View>
      </View>
    ) : null;

  return (
    <Screen scroll refreshing={query.isRefetching} onRefresh={refresh}>
      {childPicker}

      {query.isLoading ? (
        <LoadingState />
      ) : query.isError ? (
        <ErrorState onRetry={refresh} />
      ) : grades.length === 0 ? (
        <EmptyState title={t('grades.emptyTitle')} description={t('grades.emptyDescription')} />
      ) : (
        <>
          <Card tiltSeed={`overall-${studentId}`}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.lg }}>
              <GradeCircle score={overall ?? 0} size={80} />
              <View style={{ flex: 1 }}>
                <Text variant="subheading">
                  {classId ? t('grades.courseAverage') : t('grades.overall')}
                </Text>
                <Text variant="caption" color="textMuted">
                  {`${t('grades.outOf')} · ${t('grades.count', { count: grades.length })}`}
                </Text>
              </View>
            </View>
          </Card>

          <View style={{ gap: spacing.md }}>
            <SectionTitle>{t('grades.bySubject')}</SectionTitle>
            <AverageBars subjects={subjects} subjectNames={subjectNames.data} />
          </View>

          <View style={{ gap: spacing.md }}>
            <SectionTitle>{t('grades.progress')}</SectionTitle>
            {subjects.length > 1 ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                <Chip
                  label={t('grades.allSubjects')}
                  selected={activeSubject === null}
                  onPress={() => setPickedSubject(null)}
                />
                {subjects.map((s) => (
                  <Chip
                    key={s.subjectId}
                    label={subjectNames.data?.get(s.subjectId) ?? s.subjectId}
                    selected={activeSubject === s.subjectId}
                    onPress={() => setPickedSubject(s.subjectId)}
                  />
                ))}
              </View>
            ) : null}
            <ScoreLineChart points={chartPoints} />
          </View>

          <View style={{ gap: spacing.sm }}>
            <SectionTitle>{t('grades.history')}</SectionTitle>
            {grades.map((g, index) => (
              <View key={g.id}>
                {index > 0 ? <Divider /> : null}
                <View
                  accessible
                  accessibilityLabel={`${g.title}, ${formatGreekDate(g.date)}, ${t('grades.outOf')} ${g.score}${g.comment ? `, ${g.comment}` : ''}`}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: spacing.md,
                    paddingVertical: spacing.md,
                  }}
                >
                  <GradeCircle score={g.score} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text variant="bodyStrong">{g.title}</Text>
                    <Text variant="date" color="textMuted">
                      {`${formatGreekDate(g.date)} · ${subjectNames.data?.get(g.subjectId) ?? ''}`}
                    </Text>
                    {g.comment ? <Text variant="note">{g.comment}</Text> : null}
                  </View>
                </View>
              </View>
            ))}
          </View>
        </>
      )}
    </Screen>
  );
}
