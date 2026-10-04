import { useMemo } from 'react';

import { useSubjectNames, useTeacherDirectory } from '../hooks';

/** Χάρτες id → όνομα για μαθήματα και καθηγητές, για τις γραμμές/σελίδες μαθημάτων. */
export function useCourseNames() {
  const teachers = useTeacherDirectory();
  const subjects = useSubjectNames();
  const teacherNames = useMemo(
    () => new Map((teachers.data ?? []).map((u) => [u.id, u.fullName])),
    [teachers.data],
  );
  return { teacherNames, subjectNames: subjects.data, teachers: teachers.data ?? [] };
}
