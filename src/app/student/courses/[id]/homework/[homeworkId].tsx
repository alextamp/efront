import { useLocalSearchParams } from 'expo-router';

import { HomeworkDetailScreen } from '@/features/homework/screens/HomeworkDetailScreen';

export default function CourseHomeworkDetail() {
  const { id, homeworkId, childId } = useLocalSearchParams<{
    id: string;
    homeworkId: string;
    childId?: string;
  }>();
  return <HomeworkDetailScreen classId={id} homeworkId={homeworkId} childId={childId} />;
}
