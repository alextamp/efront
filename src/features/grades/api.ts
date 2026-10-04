import { doc, getDocs, query, serverTimestamp, where, writeBatch } from 'firebase/firestore';

import { db } from '@/lib/firebase';
import { gradesCol, validDocs } from '@/lib/firestore';
import type { Grade } from '@/types/firestore';
import { tcollection } from '@/lib/tenant';

const newestFirst = (a: Grade, b: Grade) => b.date.localeCompare(a.date);

/** Όλοι οι βαθμοί ενός τμήματος (για τον καθηγητή). */
export async function fetchClassGrades(classId: string): Promise<Grade[]> {
  const snap = await getDocs(query(gradesCol(), where('classId', '==', classId)));
  return validDocs(snap).sort(newestFirst);
}

/** Όλοι οι βαθμοί ενός μαθητή (μαθητής/γονέας), νεότεροι πρώτα. */
export async function fetchStudentGrades(studentId: string): Promise<Grade[]> {
  const snap = await getDocs(query(gradesCol(), where('studentId', '==', studentId)));
  return validDocs(snap).sort(newestFirst);
}

export interface GradeEntry {
  studentId: string;
  score: number;
  comment: string;
  /** Ο καθηγητής που έβαλε τον βαθμό αρχικά (διατηρείται σε διόρθωση από άλλον). */
  teacherId?: string;
}

export interface SaveTestInput {
  classId: string;
  subjectId: string;
  testId: string;
  title: string;
  /** 'YYYY-MM-DD'. */
  date: string;
  teacherId: string;
  entries: GradeEntry[];
  /** Μαθητές που είχαν βαθμό και τώρα έμειναν κενοί → διαγράφεται ο βαθμός τους. */
  removeStudentIds: string[];
}

/**
 * Αποθηκεύει όλο το τεστ με ένα batch: ένα έγγραφο {testId}_{studentId} ανά μαθητή που έχει
 * βαθμό (δημιουργία ή διόρθωση), και διαγραφή όσων άδειασαν.
 */
export async function saveTest(input: SaveTestInput): Promise<void> {
  const batch = writeBatch(db);
  for (const entry of input.entries) {
    batch.set(doc(tcollection('grades'), `${input.testId}_${entry.studentId}`), {
      classId: input.classId,
      subjectId: input.subjectId,
      studentId: entry.studentId,
      testId: input.testId,
      title: input.title,
      score: entry.score,
      date: input.date,
      comment: entry.comment.trim() || null,
      teacherId: entry.teacherId ?? input.teacherId,
      createdAt: serverTimestamp(),
    });
  }
  for (const studentId of input.removeStudentIds) {
    batch.delete(doc(tcollection('grades'), `${input.testId}_${studentId}`));
  }
  await batch.commit();
}

export async function deleteTest(classId: string, testId: string): Promise<void> {
  const snap = await getDocs(
    query(tcollection('grades'), where('classId', '==', classId), where('testId', '==', testId)),
  );
  const batch = writeBatch(db);
  snap.forEach((d) => batch.delete(d.ref));
  await batch.commit();
}

/** Νέο μοναδικό id τεστ (ίδιος αλγόριθμος με τα ids του Firestore). */
export const newTestId = () => doc(tcollection('grades')).id;
