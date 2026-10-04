import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  fetchAssignmentSubmissions,
  fetchClassSubmissions,
  fetchStudentSubmissions,
  gradeSubmission,
  submitAssignment,
  type GradeInput,
  type SubmitInput,
} from './api';

export const submissionKeys = {
  assignment: (classId: string, assignmentId: string) =>
    ['submissions', 'assignment', classId, assignmentId] as const,
  student: (classId: string, studentId: string) =>
    ['submissions', 'student', classId, studentId] as const,
  class: (classId: string) => ['submissions', 'class', classId] as const,
};

export const useAssignmentSubmissions = (classId: string, assignmentId: string) =>
  useQuery({
    queryKey: submissionKeys.assignment(classId, assignmentId),
    queryFn: () => fetchAssignmentSubmissions(classId, assignmentId),
  });

export const useStudentSubmissions = (classId: string, studentId: string | undefined) =>
  useQuery({
    queryKey: submissionKeys.student(classId, studentId ?? ''),
    queryFn: () => fetchStudentSubmissions(classId, studentId as string),
    enabled: Boolean(studentId),
  });

export const useClassSubmissions = (classId: string, enabled: boolean) =>
  useQuery({
    queryKey: submissionKeys.class(classId),
    queryFn: () => fetchClassSubmissions(classId),
    enabled,
  });

export function useSubmitAssignment() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: SubmitInput) => submitAssignment(input),
    onSuccess: () => client.invalidateQueries({ queryKey: ['submissions'] }),
  });
}

export function useGradeSubmission() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: GradeInput) => gradeSubmission(input),
    onSuccess: () => client.invalidateQueries({ queryKey: ['submissions'] }),
  });
}
