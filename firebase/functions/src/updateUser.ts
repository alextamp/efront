import { FieldValue } from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/https';
import { z } from 'zod';

import { adminAuth, adminDb } from './admin';
import { generatePassword, parseInput, requireAdmin } from './common';
import { syncRosterParents } from './linkParentStudent';
import { tenant, type Tenant } from './tenant';

const updateSchema = z.object({
  uid: z.string().min(1),
  fullName: z.string().trim().min(2, 'Το ονοματεπώνυμο είναι υποχρεωτικό.').max(100).optional(),
  /** null = διαγραφή τηλεφώνου. */
  phone: z.string().trim().max(30).nullable().optional(),
  active: z.boolean().optional(),
});

/**
 * Ενημερώνει προφίλ χρήστη του σχολείου (όνομα, τηλέφωνο, ενεργός/ανενεργός).
 *  • Η απενεργοποίηση απενεργοποιεί και τον λογαριασμό στο Auth και ανακαλεί τα sessions του.
 *  • Η αλλαγή ονόματος διατηρεί συνεπή τα αντίγραφα στα roster των τμημάτων.
 * Ο χρήστης πρέπει να υπάρχει στο προφίλ του ΣΧΟΛΕΙΟΥ του admin· αλλιώς not-found.
 */
export const updateUser = onCall(async (request) => {
  const { uid: callerId, schoolId } = requireAdmin(request);
  const input = parseInput(updateSchema, request.data);
  const school = tenant(schoolId);

  const ref = school.doc(`users/${input.uid}`);
  const snapshot = await ref.get();
  if (!snapshot.exists) throw new HttpsError('not-found', 'Ο χρήστης δεν βρέθηκε.');
  if (input.uid === callerId && input.active === false) {
    throw new HttpsError('failed-precondition', 'Δεν μπορείς να απενεργοποιήσεις τον εαυτό σου.');
  }

  const updates: Record<string, unknown> = {};
  if (input.fullName !== undefined) updates['fullName'] = input.fullName;
  if (input.phone !== undefined) updates['phone'] = input.phone || null;
  if (input.active !== undefined) updates['active'] = input.active;
  if (Object.keys(updates).length === 0) return { ok: true };

  const authUpdates: { displayName?: string; disabled?: boolean } = {};
  if (input.fullName !== undefined) authUpdates.displayName = input.fullName;
  if (input.active !== undefined) authUpdates.disabled = !input.active;
  if (Object.keys(authUpdates).length > 0) await adminAuth.updateUser(input.uid, authUpdates);
  if (input.active === false) await adminAuth.revokeRefreshTokens(input.uid);

  await ref.update({ ...updates, updatedAt: FieldValue.serverTimestamp() });

  if (input.fullName !== undefined)
    await syncRostersAfterRename(school, input.uid, snapshot.get('role'));
  return { ok: true };
});

async function syncRostersAfterRename(school: Tenant, uid: string, role: string): Promise<void> {
  const fresh = await school.doc(`users/${uid}`).get();
  const name = fresh.get('fullName') as string;
  if (role === 'student') {
    const classes = await school
      .collection('classes')
      .where('studentIds', 'array-contains', uid)
      .get();
    const batch = adminDb.batch();
    for (const cls of classes.docs) {
      batch.set(cls.ref.collection('roster').doc(uid), { fullName: name }, { merge: true });
    }
    await batch.commit();
  } else if (role === 'parent') {
    const childIds = (fresh.get('childIds') as string[] | undefined) ?? [];
    await Promise.all(childIds.map((childId) => syncRosterParents(school, childId)));
  }
}

/** Νέος τυχαίος προσωρινός κωδικός· ο χρήστης αναγκάζεται να τον αλλάξει στην επόμενη σύνδεση. */
export const resetUserPassword = onCall(async (request) => {
  const { uid: callerId, schoolId } = requireAdmin(request);
  const { uid } = parseInput(z.object({ uid: z.string().min(1) }), request.data);
  if (uid === callerId) {
    throw new HttpsError('failed-precondition', 'Τον δικό σου κωδικό αλλάζεις από το προφίλ σου.');
  }
  const ref = tenant(schoolId).doc(`users/${uid}`);
  if (!(await ref.get()).exists) throw new HttpsError('not-found', 'Ο χρήστης δεν βρέθηκε.');

  const tempPassword = generatePassword();
  await adminAuth.updateUser(uid, { password: tempPassword });
  await adminAuth.revokeRefreshTokens(uid);
  await ref.update({ mustChangePassword: true, updatedAt: FieldValue.serverTimestamp() });
  return { tempPassword };
});
