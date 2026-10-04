import { useLocalSearchParams } from 'expo-router';

import { SyllabusScreen } from '@/features/syllabus/screens/SyllabusScreen';

export default function CourseSyllabus() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <SyllabusScreen classId={id} editable={false} />;
}
