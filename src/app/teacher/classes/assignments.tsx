import { useLocalSearchParams } from 'expo-router';

import { AssignmentListScreen } from '@/features/assignments/screens/AssignmentListScreen';

export default function TeacherAssignments() {
  const { classId } = useLocalSearchParams<{ classId: string }>();
  return <AssignmentListScreen classId={classId} />;
}
