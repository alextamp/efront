import { randomInt } from 'node:crypto';
import { HttpsError, type CallableRequest } from 'firebase-functions/https';
import { z } from 'zod';

export const roleSchema = z.enum(['admin', 'teacher', 'student', 'parent']);
export type Role = z.infer<typeof roleSchema>;

export interface Caller {
  uid: string;
  /** Το σχολείο του καλούντος — προέρχεται ΜΟΝΟ από το claim του token, ποτέ από την είσοδο. */
  schoolId: string;
}

/** Επιτρέπει την κλήση μόνο σε συνδεδεμένο χρήστη σχολείου με τον συγκεκριμένο ρόλο. */
export function requireRole(
  request: CallableRequest<unknown>,
  role: Role,
  message: string,
): Caller {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Απαιτείται σύνδεση.');
  const schoolId = request.auth.token['schoolId'];
  if (request.auth.token['role'] !== role || typeof schoolId !== 'string') {
    throw new HttpsError('permission-denied', message);
  }
  return { uid: request.auth.uid, schoolId };
}

export function requireAdmin(request: CallableRequest<unknown>): Caller {
  return requireRole(
    request,
    'admin',
    'Μόνο ο διαχειριστής μπορεί να εκτελέσει αυτή την ενέργεια.',
  );
}

/** Ο καλών πρέπει να είναι μέλος σχολείου (οποιοσδήποτε ρόλος). */
export function requireMember(request: CallableRequest<unknown>): Caller & { role: string } {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Απαιτείται σύνδεση.');
  const schoolId = request.auth.token['schoolId'];
  const role = request.auth.token['role'];
  if (typeof schoolId !== 'string' || typeof role !== 'string') {
    throw new HttpsError('permission-denied', 'Ο λογαριασμός δεν ανήκει σε σχολείο.');
  }
  return { uid: request.auth.uid, schoolId, role };
}

/** Ο ιδιοκτήτης της πλατφόρμας (δεν ανήκει σε σχολείο). */
export function requireSuperAdmin(request: CallableRequest<unknown>): string {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Απαιτείται σύνδεση.');
  if (request.auth.token['role'] !== 'super_admin') {
    throw new HttpsError('permission-denied', 'Μόνο ο διαχειριστής της πλατφόρμας.');
  }
  return request.auth.uid;
}

export function parseInput<S extends z.ZodType>(schema: S, data: unknown): z.output<S> {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw new HttpsError('invalid-argument', result.error.issues.map((i) => i.message).join('; '));
  }
  return result.data;
}

/** Τα custom claims που διαβάζουν τα Security Rules. Οι γονείς έχουν επιπλέον `children`. */
export function claimsFor(
  role: Role,
  schoolId: string,
  children: string[] = [],
): Record<string, unknown> {
  return role === 'parent' ? { role, schoolId, children } : { role, schoolId };
}

// Χωρίς αμφίσημους χαρακτήρες (0/O, 1/l/I) ώστε να υπαγορεύεται εύκολα.
const ALPHABET = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generatePassword(length = 10): string {
  return Array.from({ length }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
}
