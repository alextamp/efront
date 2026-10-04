import { useLocalSearchParams } from 'expo-router';

import { HomeworkDetailScreen } from '@/features/homework/screens/HomeworkDetailScreen';

export default function TeacherHomeworkDetail() {
  const { classId, homeworkId } = useLocalSearchParams<{ classId: string; homeworkId: string }>();
  return <HomeworkDetailScreen classId={classId} homeworkId={homeworkId} />;
}
