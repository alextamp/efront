import { useLocalSearchParams } from 'expo-router';

import { GradesScreen } from '@/features/grades/screens/GradesScreen';

export default function CourseGrades() {
  const { id, childId } = useLocalSearchParams<{ id: string; childId?: string }>();
  return <GradesScreen classId={id} childId={childId} />;
}
