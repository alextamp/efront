import { useMemo } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';

import { Button, QueryList, Screen } from '@/components';
import { useProfile } from '@/features/auth';
import { t } from '@/i18n';
import { courseHref } from '@/lib/routes';
import { useTheme } from '@/theme';
import { CourseRow } from '../components/CourseRow';
import { useCourseNames } from '../components/useNames';
import { useChildrenClasses, useProfiles, useStudentClasses } from '../hooks';

/** "Μαθήματα": ο μαθητής βλέπει τα μαθήματά του και μπορεί να εγγραφεί σε νέα· ο γονέας βλέπει των παιδιών του. */
export function CoursesScreen() {
  const profile = useProfile();
  const router = useRouter();
  const { spacing } = useTheme();
  const { teacherNames, subjectNames } = useCourseNames();

  const isParent = profile?.role === 'parent';
  const childIds = useMemo(() => profile?.childIds ?? [], [profile?.childIds]);
  const studentClasses = useStudentClasses(isParent ? '' : (profile?.id ?? ''));
  const childrenClasses = useChildrenClasses(isParent ? childIds : []);
  const children = useProfiles(isParent ? childIds : []);
  const query = isParent ? childrenClasses : studentClasses;

  if (!profile) return null;

  const childNames = new Map((children.data ?? []).map((c) => [c.id, c.fullName]));

  const header = isParent ? undefined : (
    <View style={{ marginBottom: spacing.md }}>
      <Button
        title={t('courses.enrollCta')}
        onPress={() => router.push('/student/courses/catalog')}
      />
    </View>
  );

  return (
    <Screen padded={false}>
      <QueryList
        query={query}
        data={query.data ?? []}
        header={header}
        keyExtractor={(c) => c.id}
        emptyTitle={t('courses.emptyTitle')}
        emptyDescription={isParent ? t('courses.emptyParent') : t('courses.emptyDescription')}
        renderItem={(course) => {
          const forChildren = isParent
            ? course.studentIds
                .filter((id) => childIds.includes(id))
                .map((id) => childNames.get(id))
                .filter(Boolean)
                .join(', ')
            : '';
          return (
            <CourseRow
              course={course}
              subjectNames={subjectNames}
              teacherNames={teacherNames}
              extra={forChildren ? `${t('courses.forChild')}: ${forChildren}` : undefined}
              onPress={() => router.push(courseHref(profile.role, course.id))}
            />
          );
        }}
      />
    </Screen>
  );
}
