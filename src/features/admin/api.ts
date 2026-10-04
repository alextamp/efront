import {
  addDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  where,
  writeBatch,
} from 'firebase/firestore';

import { db } from '@/lib/firebase';
import { classesCol, subjectsCol, usersCol, validDocs } from '@/lib/firestore';
import type { EnrollmentMode, ScheduleSlot, SchoolClass, Subject } from '@/types/firestore';
import type { UserProfile } from '@/types/user';
import { buildRosterData, diffEnrollment } from './enrollment';
import { tcollection, tdoc } from '@/lib/tenant';

export async function fetchUsers(): Promise<UserProfile[]> {
  return validDocs(await getDocs(query(usersCol(), orderBy('fullName'))));
}

export async function fetchClasses(): Promise<SchoolClass[]> {
  return validDocs(await getDocs(query(classesCol(), orderBy('name'))));
}

export async function fetchSubjects(): Promise<Subject[]> {
  return validDocs(await getDocs(query(subjectsCol(), orderBy('name'))));
}

export async function createSubject(name: string): Promise<string> {
  const ref = await addDoc(tcollection('subjects'), { name: name.trim() });
  return ref.id;
}

export interface ClassInput {
  name: string;
  subjectId: string;
  schoolYear: string;
  room: string;
  teacherIds: string[];
  studentIds: string[];
  schedule: ScheduleSlot[];
  enrollmentMode: EnrollmentMode;
  /** Χρησιμοποιείται μόνο όταν enrollmentMode === 'code'. */
  enrollmentCode: string;
}

/**
 * Δημιουργεί/ενημερώνει τμήμα μαζί με τη λίστα μαθητών (roster) σε ένα atomic batch.
 * Το roster ξαναγράφεται για όλους τους τρέχοντες μαθητές (αυτοδιόρθωση παλιών αντιγράφων)
 * και διαγράφεται για όσους αφαιρέθηκαν.
 */
export async function saveClass(
  input: ClassInput,
  existing: SchoolClass | null,
  users: readonly UserProfile[],
): Promise<string> {
  const usersById = new Map(users.map((u) => [u.id, u]));
  const ref = existing ? tdoc('classes', existing.id) : doc(tcollection('classes'));
  const batch = writeBatch(db);

  batch.set(ref, {
    name: input.name.trim(),
    subjectId: input.subjectId,
    schoolYear: input.schoolYear.trim() || null,
    room: input.room.trim() || null,
    teacherIds: input.teacherIds,
    studentIds: input.studentIds,
    schedule: [...input.schedule].sort((a, b) => a.day - b.day || a.start.localeCompare(b.start)),
    enrollmentMode: input.enrollmentMode,
  });

  // Ο κωδικός εγγραφής μένει σε ξεχωριστό έγγραφο που δεν διαβάζουν οι μαθητές.
  const secretRef = tdoc('classSecrets', ref.id);
  if (input.enrollmentMode === 'code') {
    batch.set(secretRef, { enrollmentCode: input.enrollmentCode.trim() });
  } else {
    batch.delete(secretRef);
  }

  for (const studentId of input.studentIds) {
    const student = usersById.get(studentId);
    if (student?.role !== 'student') continue;
    batch.set(tdoc('classes', ref.id, 'roster', studentId), buildRosterData(student, usersById));
  }
  for (const studentId of diffEnrollment(existing?.studentIds ?? [], input.studentIds).removed) {
    batch.delete(tdoc('classes', ref.id, 'roster', studentId));
  }

  await batch.commit();
  return ref.id;
}

/** Διαγραφή επιτρέπεται μόνο αν το τμήμα δεν έχει δεδομένα που θα έμεναν ορφανά. */
export async function deleteClass(classId: string): Promise<void> {
  for (const name of ['sessions', 'grades', 'homework', 'assignments']) {
    const found = await getDocs(
      query(tcollection(name), where('classId', '==', classId), limit(1)),
    );
    if (!found.empty) throw new Error('class-has-data');
  }

  const batch = writeBatch(db);
  for (const sub of ['roster', 'syllabusItems']) {
    const docs = await getDocs(tcollection('classes', classId, sub));
    docs.forEach((d) => batch.delete(d.ref));
  }
  batch.delete(tdoc('classes', classId));
  batch.delete(tdoc('classSecrets', classId));
  await batch.commit();
}

export async function fetchClass(classId: string): Promise<SchoolClass | null> {
  const snap = await getDoc(doc(classesCol(), classId));
  return snap.exists() ? snap.data() : null;
}

/** Ο κωδικός εγγραφής ενός μαθήματος (μόνο για admin). */
export async function fetchEnrollmentCode(classId: string): Promise<string> {
  const snap = await getDoc(tdoc('classSecrets', classId));
  return (snap.get('enrollmentCode') as string | undefined) ?? '';
}
