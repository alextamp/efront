import { Stack } from 'expo-router';

import { useStackOptions } from '@/components';
import { t } from '@/i18n';

export default function StudentCoursesLayout() {
  return (
    <Stack screenOptions={useStackOptions()}>
      <Stack.Screen name="index" options={{ title: t('courses.title') }} />
      <Stack.Screen name="catalog" options={{ title: t('courses.catalogTitle') }} />
      <Stack.Screen name="[id]/index" options={{ title: t('courses.title') }} />
      <Stack.Screen name="[id]/attendance" options={{ title: t('attendance.title') }} />
      <Stack.Screen name="[id]/grades" options={{ title: t('grades.title') }} />
      <Stack.Screen name="[id]/assignments/index" options={{ title: t('assignments.title') }} />
      <Stack.Screen
        name="[id]/assignments/[assignmentId]"
        options={{ title: t('assignments.detailTitle') }}
      />
      <Stack.Screen name="[id]/syllabus" options={{ title: t('syllabus.title') }} />
      <Stack.Screen name="[id]/homework/index" options={{ title: t('homework.title') }} />
      <Stack.Screen
        name="[id]/homework/[homeworkId]"
        options={{ title: t('homework.detailTitle') }}
      />
    </Stack>
  );
}
