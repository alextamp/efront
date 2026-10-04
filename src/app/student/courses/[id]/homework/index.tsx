import { useLocalSearchParams } from 'expo-router';

import { HomeworkListScreen } from '@/features/homework/screens/HomeworkListScreen';

export default function CourseHomework() {
  const { id, childId } = useLocalSearchParams<{ id: string; childId?: string }>();
  return <HomeworkListScreen classId={id} childId={childId} />;
}
