import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { Homework } from '@/types/firestore';
import {
  deleteHomework,
  fetchClassHomework,
  fetchClassStatuses,
  fetchHomework,
  fetchStudentStatuses,
  saveHomework,
  setDone,
  type SaveHomeworkInput,
  type TaskKind,
} from './api';

export const homeworkKeys = {
  list: (classId: string, kind: TaskKind = 'homework') =>
    ['homework', 'list', kind, classId] as const,
  one: (id: string, kind: TaskKind = 'homework') => ['homework', 'one', kind, id] as const,
  student: (classId: string, studentId: string) =>
    ['homework', 'student', classId, studentId] as const,
  statuses: (classId: string) => ['homework', 'statuses', classId] as const,
};

export const useClassHomework = (classId: string, kind: TaskKind = 'homework') =>
  useQuery({
    queryKey: homeworkKeys.list(classId, kind),
    queryFn: () => fetchClassHomework(classId, kind),
  });

export const useHomework = (homeworkId: string, kind: TaskKind = 'homework') =>
  useQuery({
    queryKey: homeworkKeys.one(homeworkId, kind),
    queryFn: () => fetchHomework(homeworkId, kind),
    enabled: homeworkId !== '',
  });

export const useStudentStatuses = (classId: string, studentId: string | undefined) =>
  useQuery({
    queryKey: homeworkKeys.student(classId, studentId ?? ''),
    queryFn: () => fetchStudentStatuses(classId, studentId as string),
    enabled: Boolean(studentId),
  });

export const useClassStatuses = (classId: string, enabled: boolean) =>
  useQuery({
    queryKey: homeworkKeys.statuses(classId),
    queryFn: () => fetchClassStatuses(classId),
    enabled,
  });

export function useSetDone(classId: string, studentId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (v: { homework: Pick<Homework, 'id' | 'classId'>; done: boolean }) =>
      setDone(v.homework, studentId, v.done),
    onSuccess: () =>
      client.invalidateQueries({ queryKey: homeworkKeys.student(classId, studentId) }),
  });
}

export function useSaveHomework() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: SaveHomeworkInput) => saveHomework(input),
    onSuccess: () => client.invalidateQueries({ queryKey: ['homework'] }),
  });
}

export function useDeleteHomework(kind: TaskKind = 'homework') {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (homework: Pick<Homework, 'id' | 'attachments'>) => deleteHomework(homework, kind),
    onSuccess: () => client.invalidateQueries({ queryKey: ['homework'] }),
  });
}
