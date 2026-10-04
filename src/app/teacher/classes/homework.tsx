import { useLocalSearchParams } from 'expo-router';

import { HomeworkListScreen } from '@/features/homework/screens/HomeworkListScreen';

export default function TeacherHomework() {
  const { classId } = useLocalSearchParams<{ classId: string }>();
  return <HomeworkListScreen classId={classId} />;
}
