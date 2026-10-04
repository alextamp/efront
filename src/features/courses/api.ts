import { doc, getDoc, getDocs, orderBy, query, where } from 'firebase/firestore';

import { classesCol, subjectsCol, usersCol, validDocs } from '@/lib/firestore';
import type { SchoolClass, Subject } from '@/types/firestore';
import type { UserProfile } from '@/types/user';

const byName = (a: SchoolClass, b: SchoolClass) => a.name.localeCompare(b.name, 'el');

/** Τα μαθήματα στα οποία είναι εγγεγραμμένος ο μαθητής. */
export async function fetchStudentClasses(studentId: string): Promise<SchoolClass[]> {
  const snap = await getDocs(query(classesCol(), where('studentIds', 'array-contains', studentId)));
  return validDocs(snap).sort(byName);
}

/** Τα μαθήματα στα οποία είναι εγγεγραμμένο τουλάχιστον ένα από τα παιδιά του γονέα. */
export async function fetchChildrenClasses(childIds: readonly string[]): Promise<SchoolClass[]> {
  if (childIds.length === 0) return [];
  // Το array-contains-any δέχεται έως 30 τιμές — υπεραρκετό για τα παιδιά μιας οικογένειας.
  const snap = await getDocs(
    query(classesCol(), where('studentIds', 'array-contains-any', childIds.slice(0, 30))),
  );
  return validDocs(snap).sort(byName);
}

export async function fetchTeacherClasses(teacherId: string): Promise<SchoolClass[]> {
  const snap = await getDocs(query(classesCol(), where('teacherIds', 'array-contains', teacherId)));
  return validDocs(snap).sort(byName);
}

/** Κατάλογος μαθημάτων με ανοιχτή εγγραφή (ή με κωδικό) — βλ. Firestore Rules για classes. */
export async function fetchCatalog(): Promise<SchoolClass[]> {
  const snap = await getDocs(query(classesCol(), where('enrollmentMode', 'in', ['open', 'code'])));
  return validDocs(snap).sort(byName);
}

export async function fetchClass(classId: string): Promise<SchoolClass | null> {
  const snap = await getDoc(doc(classesCol(), classId));
  return snap.exists() ? snap.data() : null;
}

/** Κατάλογος καθηγητών (τα προφίλ τους είναι ορατά σε όλους τους συνδεδεμένους). */
export async function fetchTeacherDirectory(): Promise<UserProfile[]> {
  return validDocs(
    await getDocs(query(usersCol(), where('role', '==', 'teacher'), orderBy('fullName'))),
  );
}

export async function fetchSubjects(): Promise<Subject[]> {
  return validDocs(await getDocs(subjectsCol()));
}

export async function fetchProfiles(ids: readonly string[]): Promise<UserProfile[]> {
  const snaps = await Promise.all(ids.map((id) => getDoc(doc(usersCol(), id))));
  return snaps.flatMap((s) => (s.exists() ? [s.data()] : []));
}
