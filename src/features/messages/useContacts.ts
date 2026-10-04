import { useMemo } from 'react';
import { useQueries, useQuery } from '@tanstack/react-query';

import { fetchRoster } from '@/features/attendance/api';
import { useProfile } from '@/features/auth';
import {
  fetchChildrenClasses,
  fetchStudentClasses,
  fetchTeacherClasses,
} from '@/features/courses/api';
import { useTeacherDirectory } from '@/features/courses/hooks';
import { learnerContacts, teacherContacts, type Contact } from './logic';

/**
 * Πιθανοί παραλήπτες για νέα συνομιλία: ο καθηγητής βλέπει μαθητές/γονείς των τμημάτων του,
 * ο μαθητής/γονέας τους καθηγητές των μαθημάτων του (ή των παιδιών του).
 */
export function useContacts(): {
  contacts: Contact[];
  loading: boolean;
  error: boolean;
  refetch: () => void;
} {
  const profile = useProfile();
  const role = profile?.role;
  const uid = profile?.id ?? '';
  const childIds = profile?.childIds ?? [];

  const classes = useQuery({
    queryKey: ['contacts', 'classes', role, uid, ...childIds],
    queryFn: () =>
      role === 'teacher'
        ? fetchTeacherClasses(uid)
        : role === 'parent'
          ? fetchChildrenClasses(childIds)
          : fetchStudentClasses(uid),
    enabled: role === 'teacher' || role === 'student' || role === 'parent',
  });
  const teachers = useTeacherDirectory();

  const rosters = useQueries({
    queries: (role === 'teacher' ? (classes.data ?? []) : []).map((c) => ({
      queryKey: ['contacts', 'roster', c.id],
      queryFn: () => fetchRoster(c.id),
    })),
  });

  const rosterData = rosters.map((r) => r.data);
  const rosterKey = rosters.map((r) => r.dataUpdatedAt).join(',');

  const contacts = useMemo(() => {
    if (role === 'teacher') {
      return teacherContacts(
        (classes.data ?? []).map((c, i) => ({
          className: c.name,
          students: (rosterData[i] ?? []).map((s) => ({
            id: s.id,
            fullName: s.fullName,
            parents: s.parents,
          })),
        })),
        uid,
      );
    }
    return learnerContacts(
      classes.data ?? [],
      new Map((teachers.data ?? []).map((u) => [u.id, u.fullName])),
    );
    // rosterKey αλλάζει όταν φορτώνει/ανανεώνεται κάποιο roster.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role, classes.data, teachers.data, rosterKey, uid]);

  const loading = classes.isLoading || teachers.isLoading || rosters.some((r) => r.isLoading);
  const error = classes.isError || teachers.isError || rosters.some((r) => r.isError);
  return {
    contacts,
    loading,
    error,
    refetch: () => {
      void classes.refetch();
      void teachers.refetch();
      rosters.forEach((r) => void r.refetch());
    },
  };
}
