import { useLocalSearchParams } from 'expo-router';

import { SyllabusScreen } from '@/features/syllabus/screens/SyllabusScreen';

export default function TeacherSyllabus() {
  const { classId } = useLocalSearchParams<{ classId: string }>();
  return <SyllabusScreen classId={classId} editable />;
}
