import { useLocalSearchParams } from 'expo-router';

import { AssignmentDetailScreen } from '@/features/assignments/screens/AssignmentDetailScreen';

export default function CourseAssignmentDetail() {
  const { id, assignmentId, childId } = useLocalSearchParams<{
    id: string;
    assignmentId: string;
    childId?: string;
  }>();
  return <AssignmentDetailScreen classId={id} assignmentId={assignmentId} childId={childId} />;
}
