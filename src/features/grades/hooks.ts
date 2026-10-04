import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  deleteTest,
  fetchClassGrades,
  fetchStudentGrades,
  saveTest,
  type SaveTestInput,
} from './api';

export const gradeKeys = {
  student: (studentId: string) => ['grades', 'student', studentId] as const,
  class: (classId: string) => ['grades', 'class', classId] as const,
};

export const useStudentGrades = (studentId: string | undefined) =>
  useQuery({
    queryKey: gradeKeys.student(studentId ?? ''),
    queryFn: () => fetchStudentGrades(studentId as string),
    enabled: Boolean(studentId),
  });

export const useClassGrades = (classId: string) =>
  useQuery({ queryKey: gradeKeys.class(classId), queryFn: () => fetchClassGrades(classId) });

export function useSaveTest() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: SaveTestInput) => saveTest(input),
    onSuccess: () => client.invalidateQueries({ queryKey: ['grades'] }),
  });
}

export function useDeleteTest() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { classId: string; testId: string }) =>
      deleteTest(input.classId, input.testId),
    onSuccess: () => client.invalidateQueries({ queryKey: ['grades'] }),
  });
}
