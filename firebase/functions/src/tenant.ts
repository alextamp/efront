import type { CollectionReference, DocumentReference } from 'firebase-admin/firestore';

import { adminDb } from './admin';

/**
 * Πρόσβαση στα δεδομένα ΕΝΟΣ σχολείου. Όλες οι functions χρησιμοποιούν αυτό αντί για απευθείας
 * adminDb.doc(...)· έτσι κανένα path δεν μπορεί να βγει εκτός του schools/{schoolId}.
 */
export interface Tenant {
  readonly id: string;
  doc(path: string): DocumentReference;
  collection(path: string): CollectionReference;
}

export function tenant(schoolId: string): Tenant {
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(schoolId)) throw new Error(`Άκυρο schoolId: ${schoolId}`);
  const base = `schools/${schoolId}`;
  return {
    id: schoolId,
    doc: (path) => adminDb.doc(`${base}/${path}`),
    collection: (path) => adminDb.collection(`${base}/${path}`),
  };
}
