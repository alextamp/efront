import { FieldValue } from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/https';
import { z } from 'zod';

import { adminAuth, adminDb } from './admin';
import { claimsFor, parseInput, requireAdmin } from './common';
import { tenant, type Tenant } from './tenant';

const inputSchema = z.object({
  parentId: z.string().min(1),
  studentId: z.string().min(1),
  /** true = σύνδεση, false = αποσύνδεση. */
  link: z.boolean(),
});

/**
 * Συνδέει/αποσυνδέει γονέα και μαθητή του ΙΔΙΟΥ σχολείου. Ενημερώνει:
 *  • users/{parent}.childIds και users/{student}.parentIds (σε transaction),
 *  • το custom claim `children` του γονέα (το διαβάζουν τα Security Rules),
 *  • τα roster των τμημάτων του μαθητή (λίστα γονέων για μηνύματα/ειδοποιήσεις).
 * Χρήστες άλλου σχολείου δεν βρίσκονται στο scope του σχολείου, άρα απορρίπτονται.
 */
export const linkParentStudent = onCall(async (request) => {
  const { schoolId } = requireAdmin(request);
  const { parentId, studentId, link } = parseInput(inputSchema, request.data);
  const school = tenant(schoolId);

  const parentRef = school.doc(`users/${parentId}`);
  const studentRef = school.doc(`users/${studentId}`);

  const childIds = await adminDb.runTransaction(async (tx) => {
    const [parent, student] = await Promise.all([tx.get(parentRef), tx.get(studentRef)]);
    if (parent.get('role') !== 'parent') {
      throw new HttpsError('failed-precondition', 'Ο πρώτος χρήστης δεν είναι γονέας.');
    }
    if (student.get('role') !== 'student') {
      throw new HttpsError('failed-precondition', 'Ο δεύτερος χρήστης δεν είναι μαθητής.');
    }
    const op = link ? FieldValue.arrayUnion : FieldValue.arrayRemove;
    tx.update(parentRef, { childIds: op(studentId) });
    tx.update(studentRef, { parentIds: op(parentId) });

    const current = (parent.get('childIds') as string[] | undefined) ?? [];
    return link
      ? Array.from(new Set([...current, studentId]))
      : current.filter((id) => id !== studentId);
  });

  await adminAuth.setCustomUserClaims(parentId, claimsFor('parent', schoolId, childIds));
  await syncRosterParents(school, studentId);

  return { childIds };
});

/** Ξαναγράφει τη λίστα γονέων στα roster όλων των τμημάτων του μαθητή. */
export async function syncRosterParents(school: Tenant, studentId: string): Promise<void> {
  const student = await school.doc(`users/${studentId}`).get();
  const parentIds = (student.get('parentIds') as string[] | undefined) ?? [];
  const parentDocs = await Promise.all(parentIds.map((id) => school.doc(`users/${id}`).get()));
  const parents = parentDocs
    .filter((d) => d.exists)
    .map((d) => ({ id: d.id, fullName: d.get('fullName') as string }));

  const classes = await school
    .collection('classes')
    .where('studentIds', 'array-contains', studentId)
    .get();
  if (classes.empty) return;

  const batch = adminDb.batch();
  for (const cls of classes.docs) {
    batch.set(cls.ref.collection('roster').doc(studentId), { parents }, { merge: true });
  }
  await batch.commit();
}
