import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useClasses } from '@/features/admin/hooks';
import { useProfile } from '@/features/auth';
import { useChildrenClasses, useStudentClasses, useTeacherClasses } from '@/features/courses/hooks';
import {
  createAnnouncement,
  deleteAnnouncement,
  fetchAnnouncements,
  updateAnnouncement,
  type NewAnnouncement,
} from './api';

const key = (uid: string) => ['announcements', uid] as const;

export function useAnnouncements() {
  const profile = useProfile();
  return useQuery({
    queryKey: key(profile?.id ?? ''),
    queryFn: () => fetchAnnouncements(profile as NonNullable<typeof profile>),
    enabled: Boolean(profile),
  });
}

export function useAnnouncementActions() {
  const client = useQueryClient();
  const onSuccess = () => client.invalidateQueries({ queryKey: ['announcements'] });
  return {
    create: useMutation({
      mutationFn: (input: NewAnnouncement) => createAnnouncement(input),
      onSuccess,
    }),
    update: useMutation({
      mutationFn: (v: { id: string; title: string; body: string; pinned: boolean }) =>
        updateAnnouncement(v.id, v),
      onSuccess,
    }),
    remove: useMutation({ mutationFn: (id: string) => deleteAnnouncement(id), onSuccess }),
  };
}

/** id → όνομα τμήματος για την ένδειξη κοινού (admin: όλα τα τμήματα· οι υπόλοιποι: τα δικά τους). */
export function useAnnouncementClassNames(): ReadonlyMap<string, string> {
  const profile = useProfile();
  const isAdmin = profile?.role === 'admin';
  const adminClasses = useClasses();
  const teacherClasses = useTeacherClasses(profile?.role === 'teacher' ? profile.id : '');
  const studentClasses = useStudentClasses(profile?.role === 'student' ? profile.id : '');
  const childrenClasses = useChildrenClasses(profile?.role === 'parent' ? profile.childIds : []);
  return useMemo(() => {
    const list = isAdmin
      ? (adminClasses.data ?? [])
      : [
          ...(teacherClasses.data ?? []),
          ...(studentClasses.data ?? []),
          ...(childrenClasses.data ?? []),
        ];
    return new Map(list.map((c) => [c.id, c.name]));
  }, [isAdmin, adminClasses.data, teacherClasses.data, studentClasses.data, childrenClasses.data]);
}
