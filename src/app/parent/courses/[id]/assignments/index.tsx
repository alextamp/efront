import { useLocalSearchParams } from 'expo-router';

import { AssignmentListScreen } from '@/features/assignments/screens/AssignmentListScreen';

export default function CourseAssignments() {
  const { id, childId } = useLocalSearchParams<{ id: string; childId?: string }>();
  return <AssignmentListScreen classId={id} childId={childId} />;
}
