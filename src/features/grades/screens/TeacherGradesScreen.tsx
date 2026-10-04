import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { Badge, Button, formatScore, ListItem, QueryList, Screen } from '@/components';
import { useRoster } from '@/features/attendance/hooks';
import { t } from '@/i18n';
import { useTheme } from '@/theme';
import { useClassGrades } from '../hooks';
import { formatGreekDate, groupByTest } from '../stats';

/** Λίστα βαθμολογήσεων (τεστ) ενός τμήματος + δημιουργία νέας. */
export function TeacherGradesScreen() {
  const { classId } = useLocalSearchParams<{ classId: string }>();
  const router = useRouter();
  const { spacing } = useTheme();
  const grades = useClassGrades(classId);
  const roster = useRoster(classId);
  const tests = groupByTest(grades.data ?? []);
  const total = roster.data?.length ?? 0;

  const header = (
    <View style={{ marginBottom: spacing.md }}>
      <Button
        title={t('grades.newTest')}
        onPress={() =>
          router.push({ pathname: '/teacher/classes/grade-entry', params: { classId } })
        }
      />
    </View>
  );

  return (
    <Screen padded={false}>
      <QueryList
        query={grades}
        data={tests}
        header={header}
        keyExtractor={(g) => g.testId}
        emptyTitle={t('grades.testsEmptyTitle')}
        emptyDescription={t('grades.testsEmptyDescription')}
        renderItem={(test) => (
          <ListItem
            title={test.title}
            subtitle={`${formatGreekDate(test.date)} · ${t('grades.graded', { done: test.grades.length, total })}`}
            right={
              <Badge
                tone="danger"
                label={t('grades.average', { value: formatScore(test.average) })}
              />
            }
            onPress={() =>
              router.push({
                pathname: '/teacher/classes/grade-entry',
                params: { classId, testId: test.testId },
              })
            }
          />
        )}
      />
    </Screen>
  );
}
