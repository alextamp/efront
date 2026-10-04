import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/https';
import { z } from 'zod';

import { adminDb } from './admin';
import { parseInput, requireRole } from './common';
import { tenant } from './tenant';

const MAX_FAILED_ATTEMPTS = 5;
const ATTEMPT_WINDOW_MS = 15 * 60 * 1000;

const studentOnly = 'Μόνο οι μαθητές μπορούν να εγγραφούν σε μάθημα.';

/**
 * Αυτο-εγγραφή μαθητή σε μάθημα του σχολείου του (eclass-style).
 *  • 'open'   → εγγραφή χωρίς κωδικό,
 *  • 'code'   → απαιτείται ο κωδικός εγγραφής (classSecrets/{classId}),
 *  • 'closed' → μόνο η γραμματεία εγγράφει.
 * Οι λανθασμένοι κωδικοί περιορίζονται (5 αποτυχίες / 15 λεπτά ανά μαθητή και μάθημα).
 * Γράφει studentIds και το roster (όνομα + γονείς) που βλέπουν οι καθηγητές.
 */
export const enrollInClass = onCall(async (request) => {
  const { uid, schoolId } = requireRole(request, 'student', studentOnly);
  const { classId, code } = parseInput(
    z.object({ classId: z.string().min(1), code: z.string().trim().max(40).optional() }),
    request.data,
  );
  const school = tenant(schoolId);

  const classRef = school.doc(`classes/${classId}`);
  const userRef = school.doc(`users/${uid}`);
  const attemptRef = school.doc(`enrollmentAttempts/${uid}_${classId}`);
  const [cls, student, attempt] = await Promise.all([
    classRef.get(),
    userRef.get(),
    attemptRef.get(),
  ]);

  if (!cls.exists) throw new HttpsError('not-found', 'Το μάθημα δεν βρέθηκε.');
  if (!student.exists || student.get('active') === false) {
    throw new HttpsError('permission-denied', 'Ο λογαριασμός δεν είναι ενεργός.');
  }
  const studentIds = (cls.get('studentIds') as string[] | undefined) ?? [];
  if (studentIds.includes(uid)) {
    throw new HttpsError('already-exists', 'Είσαι ήδη εγγεγραμμένος σε αυτό το μάθημα.');
  }

  const mode = (cls.get('enrollmentMode') as string | undefined) ?? 'closed';
  if (mode === 'closed') {
    throw new HttpsError(
      'failed-precondition',
      'Η εγγραφή σε αυτό το μάθημα γίνεται από τη γραμματεία.',
    );
  }

  if (mode === 'code') {
    const failures = recentFailures(attempt.exists ? attempt.data() : undefined);
    if (failures >= MAX_FAILED_ATTEMPTS) {
      throw new HttpsError(
        'resource-exhausted',
        'Πολλές αποτυχημένες προσπάθειες. Δοκίμασε ξανά σε 15 λεπτά.',
      );
    }
    const secret = await school.doc(`classSecrets/${classId}`).get();
    const expected = ((secret.get('enrollmentCode') as string | undefined) ?? '').trim();
    if (!expected || normalize(code ?? '') !== normalize(expected)) {
      await attemptRef.set({
        failures: failures + 1,
        firstFailureAt:
          failures > 0 && attempt.exists ? attempt.get('firstFailureAt') : Timestamp.now(),
      });
      throw new HttpsError('permission-denied', 'Λάθος κωδικός εγγραφής.');
    }
  }

  const parentIds = (student.get('parentIds') as string[] | undefined) ?? [];
  const parentDocs = await Promise.all(parentIds.map((id) => school.doc(`users/${id}`).get()));
  const parents = parentDocs
    .filter((d) => d.exists)
    .map((d) => ({ id: d.id, fullName: d.get('fullName') as string }));

  const batch = adminDb.batch();
  batch.update(classRef, { studentIds: FieldValue.arrayUnion(uid) });
  batch.set(classRef.collection('roster').doc(uid), {
    fullName: student.get('fullName'),
    avatarUrl: student.get('avatarUrl') ?? null,
    parents,
  });
  batch.delete(attemptRef);
  await batch.commit();

  return { classId };
});

/** Αποχώρηση μαθητή από μάθημα που επιτρέπει αυτο-εγγραφή. Το ιστορικό (παρουσίες, βαθμοί) διατηρείται. */
export const leaveClass = onCall(async (request) => {
  const { uid, schoolId } = requireRole(request, 'student', studentOnly);
  const { classId } = parseInput(z.object({ classId: z.string().min(1) }), request.data);
  const school = tenant(schoolId);

  const classRef = school.doc(`classes/${classId}`);
  const cls = await classRef.get();
  if (!cls.exists) throw new HttpsError('not-found', 'Το μάθημα δεν βρέθηκε.');
  if (!((cls.get('studentIds') as string[] | undefined) ?? []).includes(uid)) {
    throw new HttpsError('failed-precondition', 'Δεν είσαι εγγεγραμμένος σε αυτό το μάθημα.');
  }
  if (((cls.get('enrollmentMode') as string | undefined) ?? 'closed') === 'closed') {
    throw new HttpsError(
      'failed-precondition',
      'Η αποχώρηση από αυτό το μάθημα γίνεται από τη γραμματεία.',
    );
  }

  const batch = adminDb.batch();
  batch.update(classRef, { studentIds: FieldValue.arrayRemove(uid) });
  batch.delete(classRef.collection('roster').doc(uid));
  await batch.commit();
  return { classId };
});

const normalize = (value: string) => value.trim().toLocaleUpperCase('el-GR');

function recentFailures(data: FirebaseFirestore.DocumentData | undefined): number {
  if (!data) return 0;
  const first = (data['firstFailureAt'] as Timestamp | undefined)?.toMillis() ?? 0;
  return Date.now() - first < ATTEMPT_WINDOW_MS ? ((data['failures'] as number) ?? 0) : 0;
}
