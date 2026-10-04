import { Stack } from 'expo-router';

import { useStackOptions } from '@/components';
import { t } from '@/i18n';

export default function TeacherClassesLayout() {
  return (
    <Stack screenOptions={useStackOptions()}>
      <Stack.Screen name="index" options={{ title: t('nav.classes') }} />
      <Stack.Screen name="take" options={{ title: t('attendance.takeTitle') }} />
      <Stack.Screen name="attendance" options={{ title: t('attendance.takeTitle') }} />
      <Stack.Screen name="grades" options={{ title: t('grades.testsTitle') }} />
      <Stack.Screen name="grade-entry" options={{ title: t('grades.entryTitle') }} />
      <Stack.Screen name="assignments" options={{ title: t('assignments.title') }} />
      <Stack.Screen name="assignment-detail" options={{ title: t('assignments.detailTitle') }} />
      <Stack.Screen name="assignment-form" options={{ title: t('assignments.newTitle') }} />
      <Stack.Screen name="submission" options={{ title: t('assignments.gradeTitle') }} />
      <Stack.Screen name="syllabus" options={{ title: t('syllabus.title') }} />
      <Stack.Screen name="homework" options={{ title: t('homework.title') }} />
      <Stack.Screen name="homework-detail" options={{ title: t('homework.detailTitle') }} />
      <Stack.Screen name="homework-form" options={{ title: t('homework.newTitle') }} />
      <Stack.Screen name="homework-pick" options={{ title: t('homework.pickClass') }} />
      <Stack.Screen name="[id]" options={{ title: t('courses.title') }} />
    </Stack>
  );
}
