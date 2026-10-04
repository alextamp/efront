import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import * as functions from '@/lib/functions';
import {
  fetchCatalog,
  fetchChildrenClasses,
  fetchClass,
  fetchProfiles,
  fetchStudentClasses,
  fetchSubjects,
  fetchTeacherClasses,
  fetchTeacherDirectory,
} from './api';

export const courseKeys = {
  student: (uid: string) => ['courses', 'student', uid] as const,
  children: (ids: readonly string[]) => ['courses', 'children', ...ids] as const,
  teacher: (uid: string) => ['courses', 'teacher', uid] as const,
  catalog: ['courses', 'catalog'] as const,
  one: (id: string) => ['courses', 'one', id] as const,
  teachers: ['courses', 'teacherDirectory'] as const,
  subjects: ['courses', 'subjects'] as const,
  profiles: (ids: readonly string[]) => ['courses', 'profiles', ...ids] as const,
};

export const useStudentClasses = (uid: string) =>
  useQuery({ queryKey: courseKeys.student(uid), queryFn: () => fetchStudentClasses(uid) });

export const useChildrenClasses = (childIds: readonly string[]) =>
  useQuery({
    queryKey: courseKeys.children(childIds),
    queryFn: () => fetchChildrenClasses(childIds),
  });

export const useTeacherClasses = (uid: string) =>
  useQuery({ queryKey: courseKeys.teacher(uid), queryFn: () => fetchTeacherClasses(uid) });

export const useCatalog = () => useQuery({ queryKey: courseKeys.catalog, queryFn: fetchCatalog });

export const useClass = (classId: string) =>
  useQuery({ queryKey: courseKeys.one(classId), queryFn: () => fetchClass(classId), retry: false });

export const useTeacherDirectory = () =>
  useQuery({
    queryKey: courseKeys.teachers,
    queryFn: fetchTeacherDirectory,
    staleTime: 5 * 60_000,
  });

export const useSubjectNames = () =>
  useQuery({
    queryKey: courseKeys.subjects,
    queryFn: fetchSubjects,
    staleTime: 5 * 60_000,
    select: (subjects) => new Map(subjects.map((s) => [s.id, s.name])),
  });

export const useProfiles = (ids: readonly string[]) =>
  useQuery({
    queryKey: courseKeys.profiles(ids),
    queryFn: () => fetchProfiles(ids),
    enabled: ids.length > 0,
  });

export function useEnroll() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (input: { classId: string; code?: string }) =>
      (await functions.enrollInClass(input)).data,
    onSuccess: () => client.invalidateQueries({ queryKey: ['courses'] }),
  });
}

export function useLeave() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (classId: string) => (await functions.leaveClass({ classId })).data,
    onSuccess: () => client.invalidateQueries({ queryKey: ['courses'] }),
  });
}
