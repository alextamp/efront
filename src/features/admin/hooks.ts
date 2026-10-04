import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import * as functions from '@/lib/functions';
import type { SchoolClass } from '@/types/firestore';
import type { UserProfile } from '@/types/user';
import {
  createSubject,
  deleteClass,
  fetchClasses,
  fetchEnrollmentCode,
  fetchSubjects,
  fetchUsers,
  saveClass,
  type ClassInput,
} from './api';

export const adminKeys = {
  users: ['admin', 'users'] as const,
  classes: ['admin', 'classes'] as const,
  subjects: ['admin', 'subjects'] as const,
};

export const useUsers = () => useQuery({ queryKey: adminKeys.users, queryFn: fetchUsers });
export const useClasses = () => useQuery({ queryKey: adminKeys.classes, queryFn: fetchClasses });
export const useSubjects = () => useQuery({ queryKey: adminKeys.subjects, queryFn: fetchSubjects });

function useInvalidate() {
  const client = useQueryClient();
  return (...keys: (readonly string[])[]) =>
    Promise.all(keys.map((queryKey) => client.invalidateQueries({ queryKey })));
}

export function useCreateUser() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: async (input: functions.CreateUserInput) =>
      (await functions.createUser(input)).data,
    onSuccess: () => invalidate(adminKeys.users),
  });
}

export function useUpdateUser() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: async (input: functions.UpdateUserInput) =>
      (await functions.updateUser(input)).data,
    // Η αλλαγή ονόματος αλλάζει και τα roster, άρα ανανεώνονται και τα τμήματα.
    onSuccess: () => invalidate(adminKeys.users, adminKeys.classes),
  });
}

export function useResetPassword() {
  return useMutation({
    mutationFn: async (uid: string) => (await functions.resetUserPassword({ uid })).data,
  });
}

export function useLinkParentStudent() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: async (input: functions.LinkParentStudentInput) =>
      (await functions.linkParentStudent(input)).data,
    onSuccess: () => invalidate(adminKeys.users, adminKeys.classes),
  });
}

export function useSaveClass(existing: SchoolClass | null, users: readonly UserProfile[]) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (input: ClassInput) => saveClass(input, existing, users),
    onSuccess: () => invalidate(adminKeys.classes),
  });
}

export function useDeleteClass() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: deleteClass,
    onSuccess: () => invalidate(adminKeys.classes),
  });
}

export function useCreateSubject() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: createSubject,
    onSuccess: () => invalidate(adminKeys.subjects),
  });
}

export const useEnrollmentCode = (classId: string | undefined, enabled: boolean) =>
  useQuery({
    queryKey: ['admin', 'enrollmentCode', classId] as const,
    queryFn: () => fetchEnrollmentCode(classId as string),
    enabled: enabled && Boolean(classId),
  });
