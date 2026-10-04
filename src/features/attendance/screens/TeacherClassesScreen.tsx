import { View } from 'react-native';
import { useRouter } from 'expo-router';

import { Badge, QueryList, Screen } from '@/components';
import { useProfile } from '@/features/auth';
import { CourseRow } from '@/features/courses/components/CourseRow';
import { useCourseNames } from '@/features/courses/components/useNames';
import { useTeacherClasses } from '@/features/courses/hooks';
import { t } from '@/i18n';
import { courseHref } from '@/lib/routes';
import { isoWeekday, slotsForDay } from '@/lib/schedule';

/**
 * Τα τμήματα του καθηγητή. mode="attendance": το πάτημα ανοίγει απευθείας τη λήψη παρουσιών
 * (χρησιμοποιείται από τη γρήγορη ενέργεια της αρχικής).
 */
export function TeacherClassesScreen({ mode }: { mode: 'browse' | 'attendance' | 'homework' }) {
  const profile = useProfile();
  const router = useRouter();
  const { teacherNames, subjectNames } = useCourseNames();
  const classes = useTeacherClasses(profile?.id ?? '');

  if (!profile) return null;
  const day = isoWeekday();

  return (
    <Screen padded={false}>
      <QueryList
        query={classes}
        data={classes.data ?? []}
        keyExtractor={(c) => c.id}
        emptyTitle={t('attendance.pickClassEmpty')}
        renderItem={(course) => {
          const todaySlots = slotsForDay(course.schedule, day);
          return (
            <CourseRow
              course={course}
              subjectNames={subjectNames}
              teacherNames={teacherNames}
              right={
                todaySlots.length > 0 ? (
                  <View>
                    <Badge
                      tone="primary"
                      label={t('courses.startsTodayAt', { time: todaySlots[0]?.start ?? '' })}
                    />
                  </View>
                ) : undefined
              }
              onPress={() =>
                mode === 'attendance'
                  ? router.push({
                      pathname: '/teacher/classes/attendance',
                      params: { classId: course.id },
                    })
                  : router.push(courseHref('teacher', course.id))
              }
            />
          );
        }}
      />
    </Screen>
  );
}
