import { FieldValue } from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/https';
import { z } from 'zod';

import { adminAuth } from './admin';
import { claimsFor, generatePassword, parseInput, requireAdmin, roleSchema } from './common';
import { tenant } from './tenant';

const inputSchema = z.object({
  email: z.string().trim().email('Μη έγκυρο email.'),
  fullName: z.string().trim().min(2, 'Το ονοματεπώνυμο είναι υποχρεωτικό.').max(100),
  role: roleSchema,
  phone: z.string().trim().max(30).optional(),
  /** Αν παραλειφθεί, δημιουργείται τυχαίος προσωρινός κωδικός. */
  tempPassword: z.string().min(8, 'Ο κωδικός πρέπει να έχει τουλάχιστον 8 χαρακτήρες.').optional(),
});

/**
 * Δημιουργεί λογαριασμό στο σχολείο του admin που καλεί (Auth + προφίλ + claims role/schoolId).
 * Ο χρήστης αναγκάζεται να αλλάξει τον προσωρινό κωδικό στην πρώτη σύνδεση. Επιστρέφει τον
 * προσωρινό κωδικό ΜΙΑ φορά, για να τον δώσει ο admin στον χρήστη.
 */
export const createUser = onCall(async (request) => {
  const { schoolId } = requireAdmin(request);
  const input = parseInput(inputSchema, request.data);
  const school = tenant(schoolId);
  const tempPassword = input.tempPassword ?? generatePassword();

  let uid: string;
  try {
    const record = await adminAuth.createUser({
      email: input.email,
      password: tempPassword,
      displayName: input.fullName,
    });
    uid = record.uid;
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code === 'auth/email-already-exists') {
      throw new HttpsError('already-exists', 'Υπάρχει ήδη λογαριασμός με αυτό το email.');
    }
    throw new HttpsError('internal', 'Αποτυχία δημιουργίας λογαριασμού.');
  }

  try {
    await adminAuth.setCustomUserClaims(uid, claimsFor(input.role, schoolId));
    await school.doc(`users/${uid}`).set({
      role: input.role,
      fullName: input.fullName,
      email: input.email,
      phone: input.phone ?? null,
      avatarUrl: null,
      childIds: [],
      parentIds: [],
      active: true,
      mustChangePassword: true,
      createdAt: FieldValue.serverTimestamp(),
    });
  } catch {
    // Ατομικότητα: αν αποτύχει το προφίλ, δεν αφήνουμε "ορφανό" λογαριασμό στο Auth.
    await adminAuth.deleteUser(uid).catch(() => undefined);
    throw new HttpsError('internal', 'Αποτυχία δημιουργίας προφίλ.');
  }

  return { uid, tempPassword };
});
