import type { Href } from 'expo-router';

import type { Role } from '@/types/user';

/** Διεύθυνση της σελίδας ενός μαθήματος για τον κάθε ρόλο. */
export function courseHref(role: Role, classId: string, childId?: string): Href {
  const pathname =
    role === 'teacher'
      ? '/teacher/classes/[id]'
      : role === 'parent'
        ? '/parent/courses/[id]'
        : '/student/courses/[id]';
  return { pathname, params: { id: classId, ...(childId ? { childId } : {}) } } as Href;
}

/** Ιστορικό παρουσιών ενός μαθητή σε ένα μάθημα (μαθητής/γονέας). */
export function attendanceHistoryHref(role: Role, classId: string, studentId: string): Href {
  const pathname =
    role === 'parent' ? '/parent/courses/[id]/attendance' : '/student/courses/[id]/attendance';
  return { pathname, params: { id: classId, studentId } } as Href;
}

/** Βαθμολογίες του μαθήματος: μαθητής/γονέας βλέπουν τους βαθμούς, ο καθηγητής τα τεστ του τμήματος. */
export function courseGradesHref(role: Role, classId: string, childId?: string): Href {
  if (role === 'teacher') {
    return { pathname: '/teacher/classes/grades', params: { classId } } as Href;
  }
  const pathname =
    role === 'parent' ? '/parent/courses/[id]/grades' : '/student/courses/[id]/grades';
  return { pathname, params: { id: classId, ...(childId ? { childId } : {}) } } as Href;
}

/** Ύλη ή Homework ενός μαθήματος, ανά ρόλο. */
export function courseSectionHref(
  role: Role,
  classId: string,
  section: 'syllabus' | 'homework' | 'assignments',
  childId?: string,
): Href {
  if (role === 'teacher') {
    return { pathname: `/teacher/classes/${section}`, params: { classId } } as Href;
  }
  const base = role === 'parent' ? '/parent/courses' : '/student/courses';
  return {
    pathname: `${base}/[id]/${section}`,
    params: { id: classId, ...(childId ? { childId } : {}) },
  } as Href;
}

export function homeworkDetailHref(
  role: Role,
  classId: string,
  homeworkId: string,
  childId?: string,
): Href {
  if (role === 'teacher') {
    return {
      pathname: '/teacher/classes/homework-detail',
      params: { classId, homeworkId },
    } as Href;
  }
  const base = role === 'parent' ? '/parent/courses' : '/student/courses';
  return {
    pathname: `${base}/[id]/homework/[homeworkId]`,
    params: { id: classId, homeworkId, ...(childId ? { childId } : {}) },
  } as Href;
}

export function assignmentDetailHref(
  role: Role,
  classId: string,
  assignmentId: string,
  childId?: string,
): Href {
  if (role === 'teacher') {
    return {
      pathname: '/teacher/classes/assignment-detail',
      params: { classId, assignmentId },
    } as Href;
  }
  const base = role === 'parent' ? '/parent/courses' : '/student/courses';
  return {
    pathname: `${base}/[id]/assignments/[assignmentId]`,
    params: { id: classId, assignmentId, ...(childId ? { childId } : {}) },
  } as Href;
}

export function messageThreadHref(role: Role, conversationId: string): Href {
  return { pathname: `/${role}/messages/[id]`, params: { id: conversationId } } as Href;
}

export function newMessageHref(role: Role): Href {
  return `/${role}/messages/new` as Href;
}

export function announcementsHref(role: Role): Href {
  return `/${role}/announcements` as Href;
}

export function announcementFormHref(role: Role, id?: string): Href {
  return { pathname: `/${role}/announcements/form`, params: id ? { id } : {} } as Href;
}
